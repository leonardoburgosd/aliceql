import type { DatabaseType } from '../types/database';

export interface ParsedConnectionString {
  db_type: DatabaseType;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
  trust_server_certificate: boolean;
}

export type ConnectionStringParseResult =
  | { ok: true; connection: ParsedConnectionString }
  | { ok: false; error: string };

export const DEFAULT_PORTS: Record<DatabaseType, number> = {
  postgres: 5432,
  sqlserver: 1433,
};

const URI_PATTERN = /^(postgres(?:ql)?|mssql|sqlserver):\/\//i;

const TRUTHY = new Set(['true', '1', 'yes', 'on', 'y', 't']);

function isTruthy(value: string | null | undefined): boolean {
  return value ? TRUTHY.has(value.trim().toLowerCase()) : false;
}

/** `require`, `verify-ca` y `verify-full` implican cifrado en PostgreSQL. */
function sslFromSslMode(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  const mode = value.trim().toLowerCase();
  return mode === 'require' || mode === 'verify-ca' || mode === 'verify-full';
}

function stripBrackets(host: string): string {
  return host.replace(/^\[|\]$/g, '');
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Normaliza `User Id`, `data_source` y `initialcatalog` a `userid`, `datasource`, `initialcatalog`. */
function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function parseKeyValues(input: string): Map<string, string> {
  const entries = new Map<string, string>();

  for (const part of input.split(';')) {
    const separator = part.indexOf('=');

    if (separator === -1) {
      continue;
    }

    const key = normalizeKey(part.slice(0, separator));
    const value = part.slice(separator + 1).trim();

    if (key) {
      entries.set(key, value);
    }
  }

  return entries;
}

function firstValue(entries: Map<string, string>, keys: string[]): string {
  for (const key of keys) {
    const value = entries.get(key);

    if (value !== undefined && value !== '') {
      return value;
    }
  }

  return '';
}

function splitHostPort(rawHost: string, defaultPort: number): { host: string; port: number } {
  let hostPart = rawHost.trim().replace(/^tcp:/i, '');
  let port = defaultPort;

  // IPv6 entre corchetes: `[::1]:5432`.
  const ipv6Match = /^\[([^\]]+)\](?::(\d+))?$/.exec(hostPart);

  if (ipv6Match) {
    return { host: ipv6Match[1], port: ipv6Match[2] ? Number(ipv6Match[2]) : defaultPort };
  }

  // SQL Server admite `servidor,puerto`.
  const commaIndex = hostPart.lastIndexOf(',');

  if (commaIndex > 0) {
    const maybePort = hostPart.slice(commaIndex + 1).trim();

    if (/^\d+$/.test(maybePort)) {
      port = Number(maybePort);
      hostPart = hostPart.slice(0, commaIndex);
    }
  }

  const match = /^([^:]+):(\d+)$/.exec(hostPart);

  if (match) {
    hostPart = match[1];
    port = Number(match[2]);
  }

  // En SQL Server el nombre de instancia (`host\SQLEXPRESS`) no forma parte del host.
  return { host: stripBrackets(hostPart.split('\\')[0]), port };
}

function detectEngine(entries: Map<string, string>): DatabaseType | null {
  const has = (key: string) => entries.has(key);

  if (
    has('initialcatalog') ||
    has('userid') ||
    has('uid') ||
    has('trustedconnection') ||
    has('integratedsecurity')
  ) {
    return 'sqlserver';
  }

  if (has('username') || has('dbname') || has('sslmode')) {
    return 'postgres';
  }

  if (has('datasource') || has('server')) {
    return 'sqlserver';
  }

  if (has('host')) {
    return 'postgres';
  }

  return null;
}

function fromKeyValues(entries: Map<string, string>, engine: DatabaseType): ConnectionStringParseResult {
  const defaultPort = DEFAULT_PORTS[engine];

  const rawHost = firstValue(entries, ['host', 'server', 'datasource', 'address', 'addr', 'networkaddress']);
  const rawDatabase = firstValue(entries, ['database', 'databasename', 'initialcatalog', 'dbname']);
  const user = firstValue(entries, ['user', 'username', 'userid', 'uid']);
  const password = firstValue(entries, ['password', 'pwd']);
  const rawPort = firstValue(entries, ['port']);

  const { host, port } = splitHostPort(rawHost, rawPort ? Number(rawPort) : defaultPort);

  if (!host) {
    return { ok: false, error: 'La cadena no indica el servidor (host).' };
  }

  if (!rawDatabase) {
    return { ok: false, error: 'La cadena no indica la base de datos.' };
  }

  const ssl =
    engine === 'postgres'
      ? sslFromSslMode(firstValue(entries, ['sslmode']))
      : isTruthy(firstValue(entries, ['encrypt']));

  const rawTrust = firstValue(entries, ['trustservercertificate']);
  const trustServerCertificate = rawTrust !== '' ? isTruthy(rawTrust) : true;

  return {
    ok: true,
    connection: {
      db_type: engine,
      host,
      port,
      database: rawDatabase,
      user,
      password,
      ssl,
      trust_server_certificate: trustServerCertificate,
    },
  };
}

function fromUri(input: string): ConnectionStringParseResult {
  const schemeMatch = URI_PATTERN.exec(input);
  const scheme = schemeMatch?.[1].toLowerCase() ?? 'postgresql';
  const engine: DatabaseType = scheme.startsWith('postgres') ? 'postgres' : 'sqlserver';
  const defaultPort = DEFAULT_PORTS[engine];

  let url: URL;

  try {
    url = new URL(input.replace(URI_PATTERN, 'http://'));
  } catch {
    return { ok: false, error: 'La cadena de conexión no tiene un formato válido.' };
  }

  const host = stripBrackets(url.hostname);
  const database = safeDecode(url.pathname.replace(/^\/+/, ''));

  if (!host) {
    return { ok: false, error: 'La cadena no indica el servidor (host).' };
  }

  if (!database) {
    return { ok: false, error: 'La cadena no indica la base de datos.' };
  }

  const params = url.searchParams;
  // Los nombres de los parámetros no distinguen mayúsculas (`trustServerCertificate`).
  const getParam = (name: string): string | null => {
    for (const [key, value] of params.entries()) {
      if (key.toLowerCase() === name) {
        return value;
      }
    }

    return null;
  };

  const ssl =
    engine === 'postgres' ? sslFromSslMode(getParam('sslmode')) : isTruthy(getParam('encrypt'));

  const trustParam = getParam('trustservercertificate');
  const trustServerCertificate =
    engine === 'sqlserver' ? (trustParam === null ? true : isTruthy(trustParam)) : true;

  return {
    ok: true,
    connection: {
      db_type: engine,
      host,
      port: url.port ? Number(url.port) : defaultPort,
      database,
      user: safeDecode(url.username),
      password: safeDecode(url.password),
      ssl,
      trust_server_certificate: trustServerCertificate,
    },
  };
}

/**
 * Reconoce e interpreta cadenas de conexión de PostgreSQL y SQL Server.
 *
 * Formatos admitidos:
 * - URI: `postgresql://user:pass@host:5432/db`, `postgres://…`, `mssql://…`, `sqlserver://…`
 * - JDBC: `jdbc:postgresql://…`, `jdbc:sqlserver://host:1433;databaseName=db;user=…`
 * - Pares clave-valor: `Server=host;Database=db;User Id=sa;Password=…;Encrypt=True`
 *   y el equivalente de Npgsql `Host=…;Port=…;Database=…;Username=…`
 */
export function parseConnectionString(input: string): ConnectionStringParseResult {
  const trimmed = input.trim();

  if (!trimmed) {
    return { ok: false, error: 'Escribe una cadena de conexión.' };
  }

  const withoutJdbc = trimmed.replace(/^jdbc:/i, '');

  // `jdbc:sqlserver://host;databaseName=…` combina una URI con pares clave-valor.
  if (/^sqlserver:\/\/[^;]+;/i.test(withoutJdbc)) {
    const [hostPart, ...rest] = withoutJdbc.replace(/^sqlserver:\/\//i, '').split(';');
    const entries = parseKeyValues(rest.join(';'));

    if (!entries.has('datasource') && !entries.has('server') && !entries.has('address')) {
      entries.set('server', hostPart);
    }

    return fromKeyValues(entries, 'sqlserver');
  }

  if (URI_PATTERN.test(withoutJdbc)) {
    return fromUri(withoutJdbc);
  }

  if (withoutJdbc.includes('=')) {
    const entries = parseKeyValues(withoutJdbc);
    const engine = detectEngine(entries);

    if (!engine) {
      return {
        ok: false,
        error:
          'No se reconoce el motor de la cadena. Usa una URI (postgresql://… o sqlserver://…) o incluye Server/Host y Database.',
      };
    }

    return fromKeyValues(entries, engine);
  }

  return {
    ok: false,
    error:
      'Formato no reconocido. Ejemplos: postgresql://usuario:clave@host:5432/basedatos o Server=host;Database=db;User Id=sa;Password=clave;',
  };
}

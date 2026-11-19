import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle,
  Database,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Server,
  X,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import {
  parseConnectionString,
  type ParsedConnectionString,
} from '../../../utils/connectionString';
import { databaseService } from '../../../services/platform/databaseService';
import type { ConnectionConfig, DatabaseType } from '../../../types/database';

type TestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

interface NewConnectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (connection: ConnectionConfig) => void;
  /** Conexión existente que se va a editar. Si es null, el formulario crea una nueva. */
  connection?: ConnectionConfig | null;
}

const INPUT_BASE =
  'w-full h-10 px-4 rounded-hub-xl bg-surface-container-lowest text-on-surface placeholder:text-outline outline-none border border-transparent focus:bg-surface-container focus:border-outline-variant/40 transition-colors';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function NewConnectionDialog({
  isOpen,
  onClose,
  onSave,
  connection = null,
}: NewConnectionDialogProps) {
  const isEditing = connection !== null;
  const [engine, setEngine] = useState<DatabaseType>(connection?.db_type ?? 'postgres');
  const [name, setName] = useState(connection?.name ?? '');
  const [host, setHost] = useState(connection?.host ?? 'localhost');
  const [port, setPort] = useState(String(connection?.port ?? 5432));
  const [database, setDatabase] = useState(connection?.database ?? '');
  const [user, setUser] = useState(connection?.user ?? '');
  const [password, setPassword] = useState(connection?.password ?? '');
  const [ssl, setSsl] = useState(connection?.ssl ?? false);
  const [trustServerCertificate, setTrustServerCertificate] = useState(
    connection?.trust_server_certificate ?? true
  );
  const [testState, setTestState] = useState<TestState>({ status: 'idle' });
  const [inputMode, setInputMode] = useState<'form' | 'string'>('form');
  const [connectionString, setConnectionString] = useState('');
  const [stringError, setStringError] = useState<string | null>(null);
  const [detected, setDetected] = useState<ParsedConnectionString | null>(null);

  if (!isOpen) {
    return null;
  }

  const buildConfig = (): ConnectionConfig => ({
    id: connection?.id ?? `conn-${slugify(name) || 'conexion'}-${Date.now()}`,
    name: name.trim(),
    db_type: engine,
    host: host.trim(),
    port: Number(port),
    user: user.trim(),
    password,
    database: database.trim(),
    ssl,
    trust_server_certificate: trustServerCertificate,
  });

  const handleConnectionStringChange = (value: string) => {
    setConnectionString(value);

    if (!value.trim()) {
      setDetected(null);
      setStringError(null);
      return;
    }

    const parsed = parseConnectionString(value);

    if (parsed.ok) {
      setDetected(parsed.connection);
      setStringError(null);
    } else {
      setDetected(null);
      setStringError(parsed.error);
    }
  };

  const applyParsedConnection = () => {
    if (!detected) {
      return;
    }

    setEngine(detected.db_type);
    setPort(String(detected.port));
    setHost(detected.host);
    setDatabase(detected.database);
    setUser(detected.user);
    setPassword(detected.password);
    setSsl(detected.ssl);
    setTrustServerCertificate(detected.trust_server_certificate);

    if (!name.trim()) {
      setName(detected.database);
    }

    setTestState({ status: 'idle' });
    setInputMode('form');
  };

  const selectEngine = (nextEngine: DatabaseType) => {
    setEngine(nextEngine);
    setPort(nextEngine === 'postgres' ? '5432' : '1433');
    setTestState({ status: 'idle' });
  };

  const resetForm = () => {
    setName('');
    setHost('localhost');
    setDatabase('');
    setUser('');
    setPassword('');
    setSsl(false);
    setTrustServerCertificate(true);
    setTestState({ status: 'idle' });
  };

  const handleClose = () => {
    setTestState({ status: 'idle' });
    onClose();
  };

  const handleTest = async () => {
    if (!host.trim() || !database.trim() || !user.trim()) {
      setTestState({
        status: 'error',
        message: 'Completa host, base de datos y usuario para probar la conexión.',
      });
      return;
    }

    setTestState({ status: 'testing' });
    try {
      const message = await databaseService.testConnection(buildConfig());
      setTestState({ status: 'success', message: message || 'Conexión establecida correctamente.' });
    } catch (err: unknown) {
      setTestState({
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isEditing) {
      onSave(buildConfig());
      return;
    }

    onSave({ ...buildConfig(), id: `conn-${slugify(name)}-${Date.now()}` });
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="new-connection-modal"
    >
      <div className="w-full max-w-lg bg-surface-container-low rounded-hub-xl p-6 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3">
          <h2 className="font-display text-headline-lg font-semibold text-on-surface tracking-tight">
            {isEditing ? 'Editar Conexión' : 'Nueva Conexión'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="w-7 h-7 rounded-hub flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          {!isEditing && (
            <div className="grid grid-cols-2 gap-2" id="connection-input-mode">
              <button
                type="button"
                onClick={() => setInputMode('form')}
                className={cn(
                  'px-3 py-2 rounded-hub-xl font-display text-label-md transition-colors',
                  inputMode === 'form'
                    ? 'bg-surface-container text-on-surface font-medium'
                    : 'bg-surface-container-lowest text-outline'
                )}
                id="btn-input-mode-form"
              >
                Formulario
              </button>
              <button
                type="button"
                onClick={() => setInputMode('string')}
                className={cn(
                  'px-3 py-2 rounded-hub-xl font-display text-label-md transition-colors flex items-center justify-center gap-1.5',
                  inputMode === 'string'
                    ? 'bg-surface-container text-on-surface font-medium'
                    : 'bg-surface-container-lowest text-outline'
                )}
                id="btn-input-mode-string"
              >
                <Link2 className="w-[16px] h-[16px]" strokeWidth={1.75} />
                <span>Cadena de conexión</span>
              </button>
            </div>
          )}

          {inputMode === 'string' && !isEditing && (
            <div className="flex flex-col gap-3" id="connection-string-panel">
              <textarea
                value={connectionString}
                onChange={(event) => handleConnectionStringChange(event.target.value)}
                rows={4}
                placeholder="postgresql://usuario:clave@localhost:5432/basedatos"
                className="w-full px-4 py-3 rounded-hub-xl bg-surface-container-lowest text-on-surface placeholder:text-outline outline-none border border-transparent focus:bg-surface-container focus:border-outline-variant/40 transition-colors font-mono text-code-sm resize-y"
                id="connection-string-input"
              />

              {detected ? (
                <div
                  className="flex flex-col gap-1.5 px-3 py-2 rounded-hub-lg bg-surface-container font-mono text-code-sm"
                  id="connection-string-result"
                >
                  <div className="flex items-center gap-2 text-primary">
                    <CheckCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>
                      Detectado: {detected.db_type === 'postgres' ? 'PostgreSQL' : 'SQL Server'}
                    </span>
                  </div>
                  <span className="text-on-surface-variant break-all">
                    {detected.user ? `${detected.user}@` : ''}
                    {detected.host}:{detected.port}/{detected.database}
                  </span>
                </div>
              ) : stringError ? (
                <div
                  className="flex items-start gap-2 px-3 py-2 rounded-hub-lg bg-surface-container text-error font-mono text-code-sm"
                  id="connection-string-error"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
                  <span className="break-words">{stringError}</span>
                </div>
              ) : (
                <p className="text-code-sm text-outline font-mono">
                  Acepta URI (postgresql://…, sqlserver://…), JDBC y pares clave=valor
                  (Server=host;Database=db;User Id=sa;Password=clave).
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={applyParsedConnection}
                  disabled={!detected}
                  className="h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  id="btn-use-connection-string"
                >
                  <Link2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  <span>Usar esta conexión</span>
                </button>
              </div>
            </div>
          )}

          <div className={cn('flex flex-col gap-4', inputMode === 'string' && 'hidden')}>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => selectEngine('postgres')}
              className={cn(
                'px-3 py-2 rounded-hub-xl font-display text-label-md flex items-center justify-center gap-2 transition-colors',
                engine === 'postgres'
                  ? 'bg-surface-container text-primary font-medium'
                  : 'bg-surface-container-lowest text-outline'
              )}
            >
              <Database className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span>PostgreSQL</span>
            </button>
            <button
              type="button"
              onClick={() => selectEngine('sqlserver')}
              className={cn(
                'px-3 py-2 rounded-hub-xl font-display text-label-md flex items-center justify-center gap-2 transition-colors',
                engine === 'sqlserver'
                  ? 'bg-surface-container text-secondary font-medium'
                  : 'bg-surface-container-lowest text-outline'
              )}
            >
              <Server className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span>SQL Server</span>
            </button>
          </div>

          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nombre de la conexión"
            required
            autoFocus
            className={cn(INPUT_BASE, 'text-body-sm')}
          />

          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-8">
              <input
                type="text"
                value={host}
                onChange={(event) => setHost(event.target.value)}
                placeholder="Host o IP (ej. localhost)"
                required
                className={cn(INPUT_BASE, 'font-mono text-code-sm')}
              />
            </div>
            <div className="col-span-4">
              <input
                type="number"
                value={port}
                onChange={(event) => setPort(event.target.value)}
                placeholder="Puerto"
                required
                className={cn(INPUT_BASE, 'font-mono text-code-sm')}
              />
            </div>
          </div>

          <input
            type="text"
            value={database}
            onChange={(event) => setDatabase(event.target.value)}
            placeholder="Base de datos (ej. postgres)"
            required
            className={cn(INPUT_BASE, 'font-mono text-code-sm')}
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={user}
              onChange={(event) => setUser(event.target.value)}
              placeholder="Usuario (ej. postgres)"
              required
              className={cn(INPUT_BASE, 'font-mono text-code-sm')}
            />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Contraseña"
              className={cn(INPUT_BASE, 'font-mono text-code-sm')}
            />
          </div>

          <div className="flex flex-col gap-2 text-code-sm font-mono text-on-surface-variant">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ssl}
                onChange={(event) => setSsl(event.target.checked)}
                className="accent-primary"
              />
              <span>Usar SSL</span>
            </label>
            {engine === 'sqlserver' && (
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={trustServerCertificate}
                  onChange={(event) => setTrustServerCertificate(event.target.checked)}
                  className="accent-primary"
                />
                <span>Confiar en el certificado del servidor</span>
              </label>
            )}
          </div>

          {testState.status !== 'idle' && (
            <div
              className={cn(
                'px-3 py-2 rounded-hub-lg font-mono text-code-sm flex items-start gap-2',
                testState.status === 'error' ? 'bg-surface-container text-error' : 'bg-surface-container text-primary'
              )}
              id="test-feedback"
            >
              {testState.status === 'testing' && (
                <Loader2 className="w-4 h-4 mt-0.5 shrink-0 animate-spin" strokeWidth={1.75} />
              )}
              {testState.status === 'success' && (
                <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
              )}
              {testState.status === 'error' && (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
              )}
              <span className="break-words">
                {testState.status === 'testing' ? 'Conectando con el servidor…' : testState.message}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 mt-1 border-t border-card-border/40 gap-3">
            <button
              type="button"
              onClick={handleTest}
              disabled={testState.status === 'testing'}
              className="h-9 px-3 rounded-hub-xl bg-surface-container text-on-surface font-display text-label-md uppercase tracking-wider hover:bg-surface-container-high transition-colors flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-wait"
            >
              <RefreshCw
                className={cn(
                  'w-4 h-4 text-outline',
                  testState.status === 'testing' && 'animate-spin'
                )}
                strokeWidth={1.75}
              />
              <span>Probar Conexión</span>
            </button>

            <button
              type="submit"
              className="h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 font-medium shadow-sm"
            >
              <Save className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span>{isEditing ? 'Guardar cambios' : 'Guardar'}</span>
            </button>
          </div>
          </div>
        </form>
      </div>
    </div>
  );
}

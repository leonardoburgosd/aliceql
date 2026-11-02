import { useState, useEffect } from 'react';
import {
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Database,
  Server,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useConnectionStore } from '../stores/useConnectionStore';
import { useAppStore } from '../../../stores/useAppStore';
import { ConnectionConfig, DatabaseType } from '../../../types/database';
import { databaseService } from '../../../services/platform/databaseService';

type TestState = 'idle' | 'testing' | 'success' | 'error';

const DEFAULTS: Record<DatabaseType, Partial<ConnectionConfig>> = {
  postgres: { port: 5432, ssl: false, trust_server_certificate: false },
  sqlserver: { port: 1433, ssl: false, trust_server_certificate: true },
};

function generateId(): string {
  return `conn_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide">
        {label}
      </label>
      {children}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  className = '',
}: {
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full px-3 py-2 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#0f141d] text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 focus:border-[#7c3aed] transition-all ${className}`}
    />
  );
}

function PasswordInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 pr-9 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#0f141d] text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 focus:border-[#7c3aed] transition-all"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#64748b] cursor-pointer"
      >
        {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

function CheckboxRow({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none group">
      <div
        onClick={() => onChange(!checked)}
        className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
          checked
            ? 'bg-[#7c3aed] border-[#7c3aed]'
            : 'bg-white dark:bg-[#0f141d] border-[#cbd5e1] dark:border-[#2b364c] group-hover:border-[#7c3aed]/60'
        }`}
      >
        {checked && (
          <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10" fill="none">
            <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <span className="text-xs text-[#334155] dark:text-slate-300">{label}</span>
    </label>
  );
}

export function ConnectionFormView() {
  const saveConnection = useConnectionStore((s) => s.saveConnection);

  const connectionMode = useAppStore((s) => s.connectionMode);
  const editingConnection = useAppStore((s) => s.editingConnection);
  const goToListConnections = useAppStore((s) => s.goToListConnections);

  const isEdit = connectionMode === 'edit' && editingConnection !== null;

  // Form state
  const [dbType, setDbType] = useState<DatabaseType>(editingConnection?.db_type ?? 'postgres');
  const [name, setName] = useState(editingConnection?.name ?? '');
  const [host, setHost] = useState(editingConnection?.host ?? 'localhost');
  const [port, setPort] = useState<number>(editingConnection?.port ?? 5432);
  const [user, setUser] = useState(editingConnection?.user ?? '');
  const [password, setPassword] = useState(editingConnection?.password ?? '');
  const [database, setDatabase] = useState(editingConnection?.database ?? '');
  const [ssl, setSsl] = useState(editingConnection?.ssl ?? false);
  const [trustCert, setTrustCert] = useState(
    editingConnection?.trust_server_certificate ?? false,
  );

  // DB picker
  const [availableDbs, setAvailableDbs] = useState<string[]>([]);
  const [isLoadingDbs, setIsLoadingDbs] = useState(false);

  // Test
  const [testState, setTestState] = useState<TestState>('idle');
  const [testMsg, setTestMsg] = useState('');

  // When db_type changes, apply defaults for port
  useEffect(() => {
    if (!isEdit) {
      setPort(DEFAULTS[dbType].port ?? (dbType === 'postgres' ? 5432 : 1433));
      setTrustCert(DEFAULTS[dbType].trust_server_certificate ?? false);
      setSsl(DEFAULTS[dbType].ssl ?? false);
    }
  }, [dbType, isEdit]);

  const buildConfig = (): ConnectionConfig => ({
    id: isEdit ? editingConnection!.id : generateId(),
    name: name.trim() || `${host}/${database}`,
    db_type: dbType,
    host: host.trim(),
    port,
    user: user.trim(),
    password,
    database: database.trim(),
    ssl,
    trust_server_certificate: trustCert,
  });

  const handleTest = async () => {
    setTestState('testing');
    setTestMsg('');
    try {
      const msg = await databaseService.testConnection(buildConfig());
      setTestState('success');
      setTestMsg(msg || '¡Conexión establecida correctamente!');
    } catch (err: unknown) {
      setTestState('error');
      setTestMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handlePickDb = async () => {
    setIsLoadingDbs(true);
    try {
      const dbs = await databaseService.listDatabases(buildConfig());
      setAvailableDbs(dbs);
    } catch {
      setAvailableDbs([]);
    } finally {
      setIsLoadingDbs(false);
    }
  };

  const handleSave = () => {
    const config = buildConfig();
    saveConnection(config);
    goToListConnections();
  };

  const isSqlServer = dbType === 'sqlserver';

  return (
    <div className="flex-1 h-full canvas-dot-grid overflow-y-auto bg-[#fafbfc] dark:bg-[#0a0f1a]">
      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Back */}
        <button
          onClick={goToListConnections}
          className="flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#94a3b8] hover:text-[#7c3aed] dark:hover:text-[#a78bfa] mb-6 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Volver a conexiones</span>
        </button>

        {/* Card */}
        <div className="bg-white dark:bg-[#181f2c] rounded-2xl border border-[#e2e8f0] dark:border-[#2b364c] shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-5 border-b border-[#f1f5f9] dark:border-[#2b364c]">
            <h1 className="text-base font-bold text-[#0f172a] dark:text-white">
              {isEdit ? 'Editar Conexión' : 'Nueva Conexión'}
            </h1>
            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {isEdit
                ? 'Modifica los parámetros de la conexión existente.'
                : 'Configura una nueva conexión a tu servidor de base de datos.'}
            </p>
          </div>

          <div className="p-6 space-y-6">
            {/* Engine Selector */}
            <div>
              <p className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide mb-2">
                Motor de Base de Datos
              </p>
              <div className="grid grid-cols-2 gap-3">
                {/* PostgreSQL */}
                <button
                  onClick={() => setDbType('postgres')}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                    dbType === 'postgres'
                      ? 'border-[#0d9488] bg-teal-50/60 dark:bg-teal-950/30'
                      : 'border-[#e2e8f0] dark:border-[#2b364c] hover:border-[#0d9488]/50 bg-[#f8fafc] dark:bg-[#0f141d]'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg ${
                      dbType === 'postgres' ? 'bg-teal-100 dark:bg-teal-900/50' : 'bg-white dark:bg-[#181f2c]'
                    }`}
                  >
                    <Database
                      className={`w-4 h-4 ${dbType === 'postgres' ? 'text-[#0d9488]' : 'text-[#94a3b8]'}`}
                    />
                  </div>
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        dbType === 'postgres' ? 'text-[#0d9488]' : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      PostgreSQL
                    </p>
                    <p className="text-[10px] text-[#94a3b8]">Puerto 5432</p>
                  </div>
                  {dbType === 'postgres' && (
                    <CheckCircle2 className="w-4 h-4 text-[#0d9488] ml-auto" />
                  )}
                </button>

                {/* SQL Server */}
                <button
                  onClick={() => setDbType('sqlserver')}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                    dbType === 'sqlserver'
                      ? 'border-[#7c3aed] bg-violet-50/60 dark:bg-violet-950/30'
                      : 'border-[#e2e8f0] dark:border-[#2b364c] hover:border-[#7c3aed]/50 bg-[#f8fafc] dark:bg-[#0f141d]'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg ${
                      dbType === 'sqlserver' ? 'bg-violet-100 dark:bg-violet-900/50' : 'bg-white dark:bg-[#181f2c]'
                    }`}
                  >
                    <Server
                      className={`w-4 h-4 ${dbType === 'sqlserver' ? 'text-[#7c3aed]' : 'text-[#94a3b8]'}`}
                    />
                  </div>
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        dbType === 'sqlserver'
                          ? 'text-[#7c3aed]'
                          : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      SQL Server
                    </p>
                    <p className="text-[10px] text-[#94a3b8]">Puerto 1433</p>
                  </div>
                  {dbType === 'sqlserver' && (
                    <CheckCircle2 className="w-4 h-4 text-[#7c3aed] ml-auto" />
                  )}
                </button>
              </div>
            </div>

            {/* Separator */}
            <div className="h-px bg-[#f1f5f9] dark:bg-[#2b364c]" />

            {/* Connection Name */}
            <FieldRow label="Nombre de la Conexión">
              <TextInput
                value={name}
                onChange={setName}
                placeholder="Ej: Producción PostgreSQL"
              />
            </FieldRow>

            {/* Host + Port */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <FieldRow label="Host / Servidor">
                  <TextInput value={host} onChange={setHost} placeholder="localhost" />
                </FieldRow>
              </div>
              <FieldRow label="Puerto">
                <TextInput
                  value={port}
                  onChange={(v) => setPort(Number(v) || port)}
                  placeholder="5432"
                  type="number"
                />
              </FieldRow>
            </div>

            {/* User + Password */}
            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Usuario">
                <TextInput value={user} onChange={setUser} placeholder="postgres" />
              </FieldRow>
              <FieldRow label="Contraseña">
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="••••••••"
                />
              </FieldRow>
            </div>

            {/* Database */}
            <FieldRow label="Base de Datos">
              <div className="flex gap-2">
                <TextInput
                  value={database}
                  onChange={setDatabase}
                  placeholder={isSqlServer ? 'master' : 'postgres'}
                  className="flex-1"
                />
                <button
                  onClick={handlePickDb}
                  disabled={isLoadingDbs}
                  title="Buscar bases de datos disponibles en el servidor"
                  className="px-3 py-2 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2b364c] bg-[#f8fafc] dark:bg-[#0f141d] text-[#64748b] dark:text-[#94a3b8] hover:border-[#7c3aed] hover:text-[#7c3aed] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isLoadingDbs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    'Buscar'
                  )}
                </button>
              </div>

              {/* Available DBs dropdown */}
              {availableDbs.length > 0 && (
                <div className="mt-1.5 max-h-36 overflow-y-auto rounded-lg border border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#0f141d] shadow-lg">
                  {availableDbs.map((db) => (
                    <button
                      key={db}
                      onClick={() => {
                        setDatabase(db);
                        setAvailableDbs([]);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-[#f8fafc] dark:hover:bg-[#181f2c] transition-colors cursor-pointer ${
                        database === db
                          ? 'text-[#7c3aed] font-semibold'
                          : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      {db}
                    </button>
                  ))}
                </div>
              )}
            </FieldRow>

            {/* Separator */}
            <div className="h-px bg-[#f1f5f9] dark:bg-[#2b364c]" />

            {/* SSL / TrustCert */}
            <div className="space-y-3">
              <p className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide">
                Seguridad
              </p>
              <CheckboxRow
                checked={ssl}
                onChange={setSsl}
                label="Usar SSL / TLS para la conexión"
              />
              {isSqlServer && (
                <CheckboxRow
                  checked={trustCert}
                  onChange={setTrustCert}
                  label="Confiar en el certificado del servidor (Trust Server Certificate)"
                />
              )}
            </div>

            {/* Test Result */}
            {testState !== 'idle' && (
              <div
                className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl text-xs ${
                  testState === 'testing'
                    ? 'bg-[#f8fafc] dark:bg-[#0f141d] text-[#64748b]'
                    : testState === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                }`}
              >
                {testState === 'testing' && (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-px" />
                )}
                {testState === 'success' && (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" />
                )}
                {testState === 'error' && (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                )}
                <span className="leading-relaxed">
                  {testState === 'testing' ? 'Probando conexión...' : testMsg}
                </span>
              </div>
            )}
          </div>

          {/* Card Footer Actions */}
          <div className="px-6 py-4 bg-[#f8fafc] dark:bg-[#0f141d] border-t border-[#f1f5f9] dark:border-[#2b364c] flex items-center justify-between gap-3">
            <button
              onClick={handleTest}
              disabled={testState === 'testing'}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#181f2c] text-[#334155] dark:text-slate-300 hover:border-[#7c3aed] hover:text-[#7c3aed] dark:hover:text-[#a78bfa] transition-colors cursor-pointer disabled:opacity-50"
            >
              {testState === 'testing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Probar Conexión</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={goToListConnections}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#181f2c] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-semibold transition-colors shadow-sm hover:shadow-md cursor-pointer"
              >
                {isEdit ? 'Guardar Cambios' : 'Crear Conexión'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


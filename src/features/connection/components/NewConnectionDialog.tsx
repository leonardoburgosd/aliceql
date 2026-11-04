import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle, Database, Loader2, RefreshCw, Save, Server, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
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
}

const INPUT_BASE =
  'w-full h-10 px-4 rounded-hub-xl bg-surface-container-lowest text-on-surface placeholder:text-outline outline-none border border-transparent focus:bg-surface-container focus:border-outline-variant/40 transition-colors';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function NewConnectionDialog({ isOpen, onClose, onSave }: NewConnectionDialogProps) {
  const [engine, setEngine] = useState<DatabaseType>('postgres');
  const [name, setName] = useState('');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('5432');
  const [database, setDatabase] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [ssl, setSsl] = useState(false);
  const [trustServerCertificate, setTrustServerCertificate] = useState(true);
  const [testState, setTestState] = useState<TestState>({ status: 'idle' });

  if (!isOpen) {
    return null;
  }

  const buildConfig = (): ConnectionConfig => ({
    id: `conn-${slugify(name) || 'conexion'}-${Date.now()}`,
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
    onSave({ ...buildConfig(), id: `conn-${slugify(name)}-${Date.now()}` });
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="new-connection-modal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="w-full max-w-lg bg-surface-container-low rounded-hub-xl p-6 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3">
          <h2 className="font-display text-headline-lg font-semibold text-on-surface tracking-tight">
            Nueva Conexión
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
              <span>Guardar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

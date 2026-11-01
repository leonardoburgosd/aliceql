import React, { useState } from 'react';
import { Database, Server, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { ConnectionConfig, DatabaseType } from '../../../types/database';
import { useConnectionStore } from '../stores/useConnectionStore';
import { databaseService } from '../../../services/platform/databaseService';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';

interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialConfig?: ConnectionConfig | null;
}

export function ConnectionModal({
  isOpen,
  onClose,
  initialConfig,
}: ConnectionModalProps) {
  const saveConnection = useConnectionStore((s) => s.saveConnection);
  const testConnection = useConnectionStore((s) => s.testConnection);
  const isTesting = useConnectionStore((s) => s.isTesting);
  const testResult = useConnectionStore((s) => s.testResult);
  const clearTestResult = useConnectionStore((s) => s.clearTestResult);

  const [dbType, setDbType] = useState<DatabaseType>(initialConfig?.db_type || 'postgres');
  const [name, setName] = useState(initialConfig?.name || 'Mi Base de Datos');
  const [host, setHost] = useState(initialConfig?.host || 'localhost');
  const [port, setPort] = useState<number>(initialConfig?.port || (dbType === 'postgres' ? 5432 : 1433));
  const [user, setUser] = useState(initialConfig?.user || (dbType === 'postgres' ? 'postgres' : 'sa'));
  const [password, setPassword] = useState(initialConfig?.password || '');
  const [database, setDatabase] = useState(initialConfig?.database || (dbType === 'postgres' ? 'postgres' : 'master'));
  const [ssl, setSsl] = useState(initialConfig?.ssl || false);
  const [trustCert, setTrustCert] = useState(initialConfig?.trust_server_certificate ?? true);

  const [isLoadingDbs, setIsLoadingDbs] = useState(false);
  const [availableDbs, setAvailableDbs] = useState<string[]>([]);

  const handleDbTypeChange = (type: DatabaseType) => {
    setDbType(type);
    if (type === 'postgres') {
      setPort(5432);
      if (user === 'sa') setUser('postgres');
      if (database === 'master') setDatabase('postgres');
    } else {
      setPort(1433);
      if (user === 'postgres') setUser('sa');
      if (database === 'postgres') setDatabase('master');
    }
    clearTestResult();
    setAvailableDbs([]);
  };

  const buildCurrentConfig = (): ConnectionConfig => ({
    id: initialConfig?.id || `conn_${Date.now()}`,
    name: name.trim() || `${dbType.toUpperCase()} - ${host}`,
    db_type: dbType,
    host: host.trim(),
    port: Number(port),
    user: user.trim(),
    password,
    database: database.trim(),
    ssl,
    trust_server_certificate: trustCert,
  });

  const handleTest = async () => {
    const cfg = buildCurrentConfig();
    await testConnection(cfg);
  };

  const handleFetchDatabases = async () => {
    setIsLoadingDbs(true);
    try {
      const cfg = buildCurrentConfig();
      const dbs = await databaseService.listDatabases(cfg);
      setAvailableDbs(dbs);
      if (dbs.length > 0 && !dbs.includes(database)) {
        setDatabase(dbs[0]);
      }
    } catch (err: unknown) {
      console.error('Error al listar bases de datos:', err);
    } finally {
      setIsLoadingDbs(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveConnection(buildCurrentConfig());
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialConfig ? 'Editar Conexión' : 'Nueva Conexión de Base de Datos'}
      icon={<Server className="w-5 h-5 text-[#4dc0b5]" />}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" variant="primary" onClick={handleSubmit}>
            Guardar Conexión
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Engine Selection */}
        <div>
          <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-2">
            Motor de Base de Datos
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleDbTypeChange('postgres')}
              className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                dbType === 'postgres'
                  ? 'border-[#4dc0b5] bg-[#4dc0b5]/10 text-white'
                  : 'border-[#2b364c] bg-[#0f141d]/60 text-[#94a3b8] hover:border-slate-500'
              }`}
            >
              <div
                className={`p-2 rounded-md ${
                  dbType === 'postgres'
                    ? 'bg-[#4dc0b5]/20 text-[#4dc0b5]'
                    : 'bg-[#222b3d] text-slate-400'
                }`}
              >
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">PostgreSQL</div>
                <div className="text-[11px] opacity-75">Puerto 5432</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDbTypeChange('sqlserver')}
              className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                dbType === 'sqlserver'
                  ? 'border-[#4dc0b5] bg-[#4dc0b5]/10 text-white'
                  : 'border-[#2b364c] bg-[#0f141d]/60 text-[#94a3b8] hover:border-slate-500'
              }`}
            >
              <div
                className={`p-2 rounded-md ${
                  dbType === 'sqlserver'
                    ? 'bg-[#4dc0b5]/20 text-[#4dc0b5]'
                    : 'bg-[#222b3d] text-slate-400'
                }`}
              >
                <Server className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">SQL Server</div>
                <div className="text-[11px] opacity-75">Puerto 1433 (MSSQL)</div>
              </div>
            </button>
          </div>
        </div>

        {/* Connection Name */}
        <div>
          <label className="block text-slate-300 font-medium mb-1">Nombre Descriptivo</label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Producción, Localhost Dev, etc."
            required
          />
        </div>

        {/* Host & Port */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-slate-300 font-medium mb-1">Host / Servidor</label>
            <Input
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="localhost o 127.0.0.1"
              required
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Puerto</label>
            <Input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              required
            />
          </div>
        </div>

        {/* User & Password */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Usuario</label>
            <Input
              type="text"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Contraseña</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
        </div>

        {/* Database */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-slate-300 font-medium">Base de Datos</label>
            <button
              type="button"
              onClick={handleFetchDatabases}
              disabled={isLoadingDbs}
              className="text-[11px] text-[#4dc0b5] hover:underline cursor-pointer"
            >
              {isLoadingDbs ? 'Buscando...' : 'Buscar en servidor'}
            </button>
          </div>
          {availableDbs.length > 0 ? (
            <select
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              className="w-full bg-[#0f141d] border border-[#2b364c] rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#4dc0b5]"
            >
              {availableDbs.map((db) => (
                <option key={db} value={db}>
                  {db}
                </option>
              ))}
            </select>
          ) : (
            <Input
              type="text"
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              placeholder={dbType === 'postgres' ? 'postgres' : 'master'}
              required
            />
          )}
        </div>

        {/* Advanced / SSL Flags */}
        <div className="pt-2 border-t border-[#2b364c]/60 space-y-2">
          <label className="flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={ssl}
              onChange={(e) => setSsl(e.target.checked)}
              className="rounded border-[#2b364c] text-[#4dc0b5] bg-[#0f141d]"
            />
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>Habilitar conexión segura (SSL / TLS)</span>
          </label>

          {dbType === 'sqlserver' && (
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={trustCert}
                onChange={(e) => setTrustCert(e.target.checked)}
                className="rounded border-[#2b364c] text-[#4dc0b5] bg-[#0f141d]"
              />
              <span>Confiar en el certificado del servidor (Trust Server Certificate)</span>
            </label>
          )}
        </div>

        {/* Test Result Feedback */}
        {testResult && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
              testResult.success
                ? 'bg-emerald-950/40 border-emerald-600/50 text-emerald-300'
                : 'bg-rose-950/40 border-rose-600/50 text-rose-300'
            }`}
          >
            {testResult.success ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            )}
            <div className="leading-relaxed break-words">{testResult.message}</div>
          </div>
        )}

        {/* Test Connection Button */}
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleTest}
            isLoading={isTesting}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#4dc0b5]" />
            <span>Probar Conexión</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}


import { HelpCircle, AlertTriangle, ShieldCheck, Cpu } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/button';

interface TroubleshootingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TroubleshootingModal({
  isOpen,
  onClose,
}: TroubleshootingModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Guía de Solución de Problemas (Troubleshooting)"
      icon={<HelpCircle className="w-5 h-5 text-[#4dc0b5]" />}
      maxWidth="2xl"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Entendido
        </Button>
      }
    >
      <div className="space-y-5 text-xs text-slate-300 leading-relaxed">
        {/* SQL Server Section */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#4dc0b5] border-b border-[#2b364c] pb-1">
            <Cpu className="w-4 h-4" />
            <span>Microsoft SQL Server (MSSQL - Puerto 1433)</span>
          </div>

          <div className="space-y-1.5 bg-[#0f141d] p-3 rounded-lg border border-[#2b364c]">
            <div className="font-semibold text-white">Error: "Login failed for user"</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>Verifica que la autenticación de modo mixto (SQL Server and Windows Authentication) esté habilitada.</li>
              <li>Comprueba que el usuario (ej. <code>sa</code>) no esté bloqueado y tenga una contraseña válida.</li>
              <li>Si usas certificado autofirmado local, marca la casilla <strong>"Confiar en el certificado del servidor"</strong>.</li>
            </ul>
          </div>

          <div className="space-y-1.5 bg-[#0f141d] p-3 rounded-lg border border-[#2b364c]">
            <div className="font-semibold text-white">Error: "Server is not found or not accessible"</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>Abre <em>SQL Server Configuration Manager</em> y asegúrate de que el protocolo <strong>TCP/IP</strong> esté en <strong>Enabled</strong>.</li>
              <li>Verifica en propiedades de TCP/IP que el puerto IPAll sea <strong>1433</strong>.</li>
              <li>Comprueba que el servicio <em>SQL Server (MSSQLSERVER o SQLEXPRESS)</em> esté en ejecución.</li>
            </ul>
          </div>
        </section>

        {/* PostgreSQL Section */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-sky-400 border-b border-[#2b364c] pb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>PostgreSQL (Puerto 5432)</span>
          </div>

          <div className="space-y-1.5 bg-[#0f141d] p-3 rounded-lg border border-[#2b364c]">
            <div className="font-semibold text-white">Error: "Connection refused"</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>Verifica que el servicio de PostgreSQL esté iniciado en tu máquina local o contenedor.</li>
              <li>Revisa en <code>postgresql.conf</code> que <code>listen_addresses = '*'</code> o <code>'localhost'</code>.</li>
              <li>Confirma que el puerto configurado sea el <strong>5432</strong>.</li>
            </ul>
          </div>

          <div className="space-y-1.5 bg-[#0f141d] p-3 rounded-lg border border-[#2b364c]">
            <div className="font-semibold text-white">Error: "Authentication failed"</div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>Verifica usuario (generalmente <code>postgres</code>) y contraseña.</li>
              <li>Revisa <code>pg_hba.conf</code> para asegurarte de que el método de autenticación permita <code>scram-sha-256</code> o <code>md5</code>.</li>
            </ul>
          </div>
        </section>

        {/* Diagnostic Hint */}
        <div className="p-3 bg-[#4dc0b5]/10 border border-[#4dc0b5]/30 rounded-lg flex items-start gap-2 text-[#4dc0b5]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Puedes usar el botón <em>"Probar Conexión"</em> en la ventana de conexión para diagnosticar inmediatamente cualquier error antes de guardar.
          </span>
        </div>
      </div>
    </Modal>
  );
}


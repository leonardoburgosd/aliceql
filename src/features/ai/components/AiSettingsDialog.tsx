import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle, Loader2, Save, Sliders, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import {
  AI_PROVIDERS,
  AI_PROVIDER_LIST,
  type AiProvider,
  type AiSettings,
} from '../../../types/ai';
import { testAiConnection } from '../services/aiService';
import { useAiSettingsStore } from '../stores/useAiSettingsStore';

type TestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

interface AiSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const INPUT_BASE =
  'w-full h-10 px-4 rounded-hub-xl bg-surface-container-lowest text-on-surface placeholder:text-outline outline-none border border-transparent focus:bg-surface-container focus:border-outline-variant/40 transition-colors';

const LABEL = 'text-label-md font-display text-on-surface-variant uppercase tracking-wider';

export function AiSettingsDialog({ isOpen, onClose }: AiSettingsDialogProps) {
  const settings = useAiSettingsStore((state) => state.settings);
  const saveSettings = useAiSettingsStore((state) => state.saveSettings);
  const [form, setForm] = useState<AiSettings>(settings);
  const [testState, setTestState] = useState<TestState>({ status: 'idle' });

  useEffect(() => {
    if (isOpen) {
      setForm(settings);
      setTestState({ status: 'idle' });
    }
  }, [isOpen, settings]);

  if (!isOpen) {
    return null;
  }

  const selectProvider = (provider: AiProvider) => {
    const info = AI_PROVIDERS[provider];
    setForm((current) => ({ ...current, provider, baseUrl: info.defaultBaseUrl, model: info.defaultModel }));
    setTestState({ status: 'idle' });
  };

  const handleTest = async () => {
    if (!form.apiKey.trim()) {
      setTestState({ status: 'error', message: 'Escribe la API key del proveedor.' });
      return;
    }

    setTestState({ status: 'testing' });
    try {
      const reply = await testAiConnection(form);
      setTestState({ status: 'success', message: `Respuesta del modelo: ${reply}` });
    } catch (err: unknown) {
      setTestState({
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveSettings(form);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="ai-settings-modal"
    >
      <div className="w-full max-w-lg bg-surface-container-low rounded-hub-xl p-6 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-[18px] h-[18px] text-primary" strokeWidth={1.75} />
            <h2 className="font-display text-headline-lg font-semibold text-on-surface tracking-tight">
              Ajustes de IA
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-hub flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        <p className="text-body-sm text-on-surface-variant -mt-2">
          Configura un proveedor para generar consultas SQL con lenguaje natural desde el editor.
        </p>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-3 gap-2">
            {AI_PROVIDER_LIST.map((provider) => (
              <button
                key={provider.id}
                type="button"
                onClick={() => selectProvider(provider.id)}
                className={cn(
                  'px-2 py-2 rounded-hub-xl font-display text-label-md transition-colors',
                  form.provider === provider.id
                    ? 'bg-surface-container text-primary font-medium'
                    : 'bg-surface-container-lowest text-outline hover:text-on-surface'
                )}
                title={provider.description}
              >
                {provider.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={LABEL} htmlFor="ai-api-key">
              API key
            </label>
            <input
              id="ai-api-key"
              type="password"
              value={form.apiKey}
              onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))}
              placeholder="sk-..."
              autoComplete="off"
              className={cn(INPUT_BASE, 'font-mono text-code-sm')}
            />
            <span className="text-code-sm font-mono text-outline">
              {AI_PROVIDERS[form.provider].description}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={LABEL} htmlFor="ai-model">
              Modelo
            </label>
            <input
              id="ai-model"
              type="text"
              value={form.model}
              onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))}
              placeholder={AI_PROVIDERS[form.provider].defaultModel}
              className={cn(INPUT_BASE, 'font-mono text-code-sm')}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={LABEL} htmlFor="ai-base-url">
              Base URL
            </label>
            <input
              id="ai-base-url"
              type="text"
              value={form.baseUrl}
              onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))}
              placeholder={AI_PROVIDERS[form.provider].defaultBaseUrl}
              className={cn(INPUT_BASE, 'font-mono text-code-sm')}
            />
          </div>

          {testState.status !== 'idle' && (
            <div
              className={cn(
                'px-3 py-2 rounded-hub-lg font-mono text-code-sm flex items-start gap-2',
                testState.status === 'error'
                  ? 'bg-surface-container text-error'
                  : 'bg-surface-container text-primary'
              )}
              id="ai-test-feedback"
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
                {testState.status === 'testing'
                  ? 'Consultando al proveedor…'
                  : testState.message}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 mt-1 border-t border-card-border/40 gap-3">
            <button
              type="button"
              onClick={() => void handleTest()}
              disabled={testState.status === 'testing'}
              className="h-9 px-3 rounded-hub-xl bg-surface-container text-on-surface font-display text-label-md uppercase tracking-wider hover:bg-surface-container-high transition-colors flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-wait"
            >
              <CheckCircle className="w-4 h-4 text-outline" strokeWidth={1.75} />
              <span>Probar</span>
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

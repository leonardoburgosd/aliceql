/**
 * Ollama Onboarding Component
 * Provides an onboarding experience for new users of the Ollama integration
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { AnimatedContainer } from '@/components/ui/animated-container';
import { ChevronLeft, ChevronRight, Check, X } from 'lucide-react';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  content: React.ReactNode;
}

export function OllamaOnboarding() {
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [showOnStartup, setShowOnStartup] = useState(true);

  // Check if this is the first time the user is seeing the onboarding
  useEffect(() => {
    const hasSeenOnboarding = localStorage.getItem('ollama-onboarding-completed');
    if (!hasSeenOnboarding) {
      setOpen(true);
    }
  }, []);

  // Handle onboarding completion
  const completeOnboarding = () => {
    localStorage.setItem('ollama-onboarding-completed', 'true');
    if (!showOnStartup) {
      localStorage.setItem('ollama-onboarding-show-on-startup', 'false');
    }
    setOpen(false);
  };

  // Handle onboarding dismissal
  const dismissOnboarding = () => {
    localStorage.setItem('ollama-onboarding-completed', 'true');
    localStorage.setItem('ollama-onboarding-dismissed', 'true');
    setOpen(false);
  };

  // Define onboarding steps
  const steps: OnboardingStep[] = [
    {
      id: 'welcome',
      title: 'Bienvenido a Ollama',
      description: 'Genera consultas SQL usando lenguaje natural',
      content: (
        <div className="flex flex-col items-center text-center p-6">
          <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mb-4">
            <span className="text-2xl">🚀</span>
          </div>
          <h3 className="text-xl font-semibold mb-2">Potencia tus consultas con IA</h3>
          <p className="text-muted-foreground mb-4">
            Ollama te permite generar consultas SQL complejas simplemente describiendo lo que necesitas en lenguaje natural.
          </p>
          <div className="grid grid-cols-2 gap-4 w-full max-w-md">
            <div className="bg-muted p-3 rounded-lg">
              <h4 className="font-medium">Rápido</h4>
              <p className="text-sm text-muted-foreground">Genera SQL en segundos</p>
            </div>
            <div className="bg-muted p-3 rounded-lg">
              <h4 className="font-medium">Local</h4>
              <p className="text-sm text-muted-foreground">Tus datos nunca salen de tu equipo</p>
            </div>
            <div className="bg-muted p-3 rounded-lg">
              <h4 className="font-medium">Preciso</h4>
              <p className="text-sm text-muted-foreground">Consultas adaptadas a tu esquema</p>
            </div>
            <div className="bg-muted p-3 rounded-lg">
              <h4 className="font-medium">Personalizable</h4>
              <p className="text-sm text-muted-foreground">Configura según tus necesidades</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'installation',
      title: 'Instalación',
      description: 'Configura Ollama en tu sistema',
      content: (
        <div className="space-y-4 p-6">
          <h3 className="text-xl font-semibold">Instala Ollama en tu sistema</h3>
          <p className="text-muted-foreground">
            Para utilizar esta funcionalidad, necesitas tener Ollama instalado y ejecutándose en tu sistema.
          </p>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">1. Descarga Ollama</h4>
            <p className="text-sm">
              Visita <a href="https://ollama.ai" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">ollama.ai</a> y descarga la versión para tu sistema operativo.
            </p>
          </div>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">2. Instala un modelo</h4>
            <p className="text-sm">
              Abre una terminal y ejecuta:
            </p>
            <pre className="bg-background p-2 rounded text-sm overflow-x-auto">
              ollama pull llama3
            </pre>
          </div>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">3. Verifica la instalación</h4>
            <p className="text-sm">
              Asegúrate de que Ollama esté ejecutándose en segundo plano.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'usage',
      title: 'Uso Básico',
      description: 'Aprende a generar consultas SQL',
      content: (
        <div className="space-y-4 p-6">
          <h3 className="text-xl font-semibold">Generando tu primera consulta</h3>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">1. Conecta a Ollama</h4>
            <p className="text-sm">
              Haz clic en el botón "Conectar a Ollama" en la barra de herramientas.
            </p>
          </div>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">2. Escribe tu consulta en lenguaje natural</h4>
            <p className="text-sm">
              Por ejemplo: "Muestra los 10 clientes que más han comprado en el último mes"
            </p>
          </div>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">3. Genera y revisa el SQL</h4>
            <p className="text-sm">
              Haz clic en "Generar SQL" y revisa la consulta generada.
            </p>
          </div>
          
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium">4. Ejecuta o modifica</h4>
            <p className="text-sm">
              Puedes ejecutar la consulta directamente o modificarla según tus necesidades.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'tips',
      title: 'Consejos y Trucos',
      description: 'Optimiza tu experiencia con Ollama',
      content: (
        <div className="space-y-4 p-6">
          <h3 className="text-xl font-semibold">Consejos para mejores resultados</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <h4 className="font-medium">Sé específico</h4>
              <p className="text-sm">
                Cuanto más detallada sea tu consulta en lenguaje natural, mejores resultados obtendrás.
              </p>
            </div>
            
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <h4 className="font-medium">Usa atajos de teclado</h4>
              <p className="text-sm">
                Presiona Alt+G para generar SQL rápidamente.
              </p>
            </div>
            
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <h4 className="font-medium">Aprende del historial</h4>
              <p className="text-sm">
                El sistema aprende de tus modificaciones para mejorar futuras consultas.
              </p>
            </div>
            
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <h4 className="font-medium">Prueba diferentes modelos</h4>
              <p className="text-sm">
                Algunos modelos pueden funcionar mejor para ciertos tipos de consultas.
              </p>
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
            <h4 className="font-medium text-blue-700 dark:text-blue-300">¿Necesitas más ayuda?</h4>
            <p className="text-sm text-blue-600 dark:text-blue-400">
              Consulta la documentación completa en el menú de ayuda o presiona F1 para acceder a la guía de referencia.
            </p>
          </div>
        </div>
      ),
    },
  ];

  // Navigation functions
  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden">
        <div className="flex h-full">
          {/* Sidebar */}
          <div className="w-64 bg-muted p-6 hidden md:block">
            <h3 className="font-semibold mb-4">Pasos</h3>
            <ul className="space-y-2">
              {steps.map((step, index) => (
                <li key={step.id}>
                  <button
                    className={`flex items-center w-full p-2 rounded-md text-left ${
                      index === currentStep
                        ? 'bg-primary/10 text-primary'
                        : 'hover:bg-muted-foreground/10'
                    }`}
                    onClick={() => setCurrentStep(index)}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center mr-2 ${
                        index === currentStep
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted-foreground/20 text-muted-foreground'
                      }`}
                    >
                      {index + 1}
                    </div>
                    <span>{step.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Main content */}
          <div className="flex-1 flex flex-col">
            <DialogHeader className="p-6 pb-0">
              <DialogTitle>{steps[currentStep].title}</DialogTitle>
              <DialogDescription>{steps[currentStep].description}</DialogDescription>
            </DialogHeader>

            <div className="flex-1 overflow-auto">
              <AnimatedContainer
                key={steps[currentStep].id}
                animationType="fade"
                duration={0.3}
              >
                {steps[currentStep].content}
              </AnimatedContainer>
            </div>

            <DialogFooter className="p-6 pt-4 border-t flex items-center justify-between">
              <div className="flex items-center">
                <Checkbox
                  id="show-on-startup"
                  checked={showOnStartup}
                  onCheckedChange={(checked) => setShowOnStartup(!!checked)}
                />
                <Label htmlFor="show-on-startup" className="ml-2">
                  Mostrar al iniciar
                </Label>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={dismissOnboarding}
                  className="gap-1"
                >
                  <X className="w-4 h-4" />
                  <span>Omitir</span>
                </Button>
                
                {currentStep > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={prevStep}
                    className="gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Anterior</span>
                  </Button>
                )}
                
                {currentStep < steps.length - 1 ? (
                  <Button size="sm" onClick={nextStep} className="gap-1">
                    <span>Siguiente</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={completeOnboarding} className="gap-1">
                    <Check className="w-4 h-4" />
                    <span>Finalizar</span>
                  </Button>
                )}
              </div>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
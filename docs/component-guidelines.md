# Guía de Creación y Reutilización de Componentes

## 1. Clasificación de Componentes

Para garantizar la máxima reutilización y evitar dependencias cruzadas, los componentes de **Data Weaver** se clasifican estrictamente en cinco categorías:

```text
src/components/
├── ui/         # Primitivos atómicos completamente agnósticos
├── layout/     # Estructuras de disposición espacial
├── feedback/   # Estados de carga, error, vacío y notificaciones
└── common/     # Componentes compuestos con lógica compartida agnóstica

src/features/[feature-name]/components/
└── ...         # Componentes especializados vinculados al dominio de negocio
```

### 1.1. Componentes UI (`src/components/ui/`)
* **Propósito:** Bloques fundamentales de construcción visual (botones, inputs, selects, badges, tooltips, modales genéricos).
* **Reglas:**
  - Cero conocimiento sobre bases de datos, esquemas o conexiones.
  - Reciben todas sus propiedades y callbacks a través de `props`.
  - Deben permitir la inyección de `className` externo combinándolo mediante la utilidad `cn()`.
  - Deben admitir todas las propiedades HTML nativas relevantes mediante extensión de interfaces (ej. `React.ButtonHTMLAttributes<HTMLButtonElement>`).

### 1.2. Componentes de Layout (`src/components/layout/`)
* **Propósito:** Estructuración del espacio visual de la aplicación.
* **Ejemplos:**
  - `TitleBar`: Barra de título personalizada para la ventana de escritorio.
  - `ActivityBar`: Barra lateral de navegación con iconos verticales.
  - `SplitPane`: Divisor redimensionable horizontal o vertical para paneles.
  - `TabsBar`: Contenedor genérico para pestañas de trabajo.

### 1.3. Componentes de Feedback (`src/components/feedback/`)
* **Propósito:** Comunicar estados de operación al usuario de forma comprensible.
* **Ejemplos:**
  - `LoadingSpinner`: Indicador visual de operación en curso.
  - `EmptyState`: Mensaje visual e iconográfico cuando no existen elementos para mostrar.
  - `ErrorBanner`: Presentación limpia de mensajes de fallo con sugerencias de acción.
  - `ConfirmDialog`: Modal de confirmación para acciones destructivas (ej. eliminar conexión).

### 1.4. Componentes de Feature (`src/features/[feature]/components/`)
* **Propósito:** Resolver una necesidad concreta de la funcionalidad.
* **Ejemplos:**
  - `ConnectionModal`: Formulario de configuración de bases de datos.
  - `SchemaTree`: Árbol interactivo del catálogo de tablas y columnas.
  - `DataGrid`: Grilla tabular de resultados con renderizado especializado para celdas SQL.

---

## 2. Patrón de Combinación de Clases (`cn()`)

Para evitar colisiones de estilos y permitir personalización sin romper variantes, todo componente UI debe utilizar la función `cn` ubicada en `src/utils/cn.ts`:

```tsx
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

### Ejemplo de Implementación de Componente UI Atómico:

```tsx
import React from 'react';
import { cn } from '@/utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'outline';
  size?: 'sm' | 'md';
}

export function Badge({
  variant = 'default',
  size = 'md',
  className,
  children,
  ...props
}: BadgeProps) {
  const variantStyles = {
    default: 'bg-slate-800 text-slate-300 border-slate-700',
    success: 'bg-emerald-950/70 text-emerald-400 border-emerald-800/60',
    warning: 'bg-amber-950/70 text-amber-300 border-amber-800/60',
    error: 'bg-rose-950/70 text-rose-300 border-rose-800/60',
    outline: 'bg-transparent text-slate-400 border-slate-700/80',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-1.5 py-0.5 rounded',
    md: 'text-xs px-2 py-0.5 rounded-md',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-mono font-medium border leading-none transition-colors select-none',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
```

---

## 3. Guía de Accesibilidad y Control por Teclado en Escritorio

En una aplicación de escritorio profesional de datos, los atajos de teclado son fundamentales:
1. **Navegación por Tab:** Todo input, botón o elemento interactivo debe tener un orden de foco lógico y un indicador de foco visible (con el color de acento teal).
2. **Atajos Globales:** Registrar combinaciones estándar (`Ctrl+Enter` para ejecutar consulta, `Ctrl+N` para nueva pestaña, `Escape` para cerrar diálogos).
3. **Manejo de Diálogos:** Al abrir un diálogo modal, atrapar el foco en su interior y cerrarlo con la tecla `Escape`.


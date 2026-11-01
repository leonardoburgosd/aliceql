# Guía de Estilos y Convenciones de Tailwind CSS

## 1. Integración con Tailwind CSS v4

**Data Weaver** utiliza la versión 4 de Tailwind CSS, la cual se compila a través de `@tailwindcss/vite` directamente en el pipeline de Vite.

* Los estilos base y tokens de color se declaran mediante variables CSS nativas y reglas de `@theme` o clases utilitarias en `src/assets/styles/App.css`.
* Se evita la creación de archivos de configuración innecesarios (`tailwind.config.js` y `postcss.config.js` obsoletos en v4).

---

## 2. Reglas Obligatorias de Estilos

### 2.1. Uso Exclusivo de Utilidades Semánticas
* No uses estilos inline (`style={{ color: '#fff' }}`) salvo para dimensiones calculadas dinámicamente con el mouse (por ejemplo, el ancho en píxeles del divisor redimensionable).
* Utiliza las clases utilitarias de Tailwind o variables CSS tokenizadas.

### 2.2. Evitar Cadenas de Clases Repetitivas
* Si una combinación de clases se repite en más de dos lugares (por ejemplo, estilos de un botón primario o un input de texto), **debe encapsularse en un componente UI reutilizable** (`components/ui/Button.tsx`, `components/ui/Input.tsx`).
* **NO** inventes clases CSS auxiliares tipo `.btn-primary` en CSS global cuando un componente de React con props proporciona mejor seguridad de tipos y completado.

### 2.3. Función `cn()` para Clases Condicionales
* Utiliza siempre `cn(...)` para aplicar estilos condicionales en lugar de interpolaciones de cadenas frágiles con template literals (`className={\`...\`}`).

---

## 3. Tipografía y Jerarquía Visual

Para una aplicación de desarrollo de datos, la legibilidad tipográfica es crítica:

1. **Tipografía de Interfaz (UI):**
   - Familia: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", sans-serif`.
   - Tamaño base: `text-xs` (`12px`) a `text-sm` (`14px`) para maximizar la densidad de información en pantalla sin fatiga visual.
2. **Tipografía de Código y Datos (Editor, Tablas, Grilla):**
   - Familia: `'JetBrains Mono', 'Source Code Pro', 'Fira Code', Consolas, monospace`.
   - Tamaño: `text-[11px]` a `text-[13px]`.
   - Propiedad `font-mono` obligatoria para números, tiempos de ejecución, tipos de datos y consultas SQL.

---

## 4. Personalización del Editor Monaco

El editor Monaco debe sincronizarse visualmente con los tokens de Tailwind definidos en la aplicación.

Se define el tema `dataweaver-dark` con los siguientes valores semánticos:
* Fondo del editor: `var(--bg-primary)` (`#0f141d`).
* Cursor y acento: `var(--accent-teal)` (`#4dc0b5`).
* Resaltado de línea activa: `#18202d`.
* Selección de texto: `#22384e`.
* Palabras clave SQL: `#4dc0b5` con `fontStyle: 'bold'`.
* Cadenas de texto: `#93c5fd` (azul suave).
* Números: `#fcd34d` (dorado tenue).
* Comentarios: `#64748b` (slate itálico).


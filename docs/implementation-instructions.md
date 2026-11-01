# Manual de Instrucciones de Implementación

> **IMPORTANTE Y OBLIGATORIO:**  
> Este documento es el manual estricto que **todo desarrollador o agente de IA debe consultar obligatoriamente ANTES de implementar cualquier nueva funcionalidad, refactorización o cambio en el proyecto Data Weaver**.

---

## 1. Procedimiento de Trabajo Paso a Paso

Cualquier tarea de desarrollo en este proyecto debe seguir secuencialmente las siguientes seis etapas:

```text
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│ 1. Análisis     │ ──> │ 2. Reutilización │ ──> │ 3. Planificación│
│    Previo       │     │    Exhaustiva    │     │    por Etapas   │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │
         ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│ 4. Implementa-  │ ──> │ 5. Validación    │ ──> │ 6. Documenta-   │
│    ción Limpia  │     │    Automática    │     │    ción         │
└─────────────────┘     └──────────────────┘     └─────────────────┘
```

---

### Etapa 1: Análisis Previo
Antes de tocar una sola línea de código:
1. Revisa los documentos de arquitectura relevantes:
   - `docs/architecture.md` (Principios y flujo de datos).
   - `docs/project-structure.md` (Ubicación de carpetas y responsabilidades).
   - `docs/coding-standards.md` (Reglas de TypeScript y React).
   - `docs/component-guidelines.md` (Pautas de componentes UI).
   - `docs/state-management.md` (Zustand y jerarquía de estados).
   - `docs/styling-guidelines.md` (Tailwind CSS v4).
   - `docs/design-system.md` (Colores, espaciados, tipografía, dark/light mode).
   - `docs/tauri-integration.md` (Si la tarea interactúa con el sistema o Rust).
   - `docs/testing-guidelines.md` (Estrategia de verificación).
2. Identifica con exactitud en qué capa arquitectónica y feature debe residir la funcionalidad.

---

### Etapa 2: Análisis de Reutilización
Antes de crear cualquier archivo nuevo:
* **¿Existe ya un componente UI que resuelva esto?** Busca en `src/components/ui/` (`Button`, `Input`, `Dialog`, `Badge`, `Tooltip`, etc.).
* **¿Existe un hook similar?** Revisa `src/hooks/` y los hooks de las features existentes.
* **¿Existen tipos y contratos?** Revisa `src/types/` y los tipos de cada feature antes de duplicar interfaces.
* **¿Existe un servicio aplicable?** Revisa `src/services/platform/` y `src/services/storage/`.
* **Regla:** Si una implementación similar ya existe, evalúa si puede extenderse mediante composición o parámetros opcionales. **Está prohibido duplicar componentes.**

---

### Etapa 3: Planificación por Etapas
Define y escribe mentalmente o en tu respuesta:
1. **Objetivo:** Qué problema de usuario resuelve.
2. **Capas y Archivos involucrados:**
   - Componentes nuevos o modificados.
   - Servicios de plataforma o almacenamiento requeridos.
   - Hooks o stores necesarios (justificar si se requiere Zustand o basta estado local).
   - Tipos TypeScript y contratos.
3. **Manejo de Estados:** Definir explícitamente cómo se representarán:
   - Estado de Carga (*Loading State* con spinner o skeleton).
   - Estado de Error (*Error State* con mensaje accionable).
   - Estado Vacío (*Empty State* cuando no existan datos).
4. **Pruebas necesarias.**

---

### Etapa 4: Implementación
Durante el desarrollo del código:
* **Feature-Based:** Coloca los componentes específicos dentro de su feature (`src/features/[feature-name]/`).
* **Desacoplamiento:** La lógica de negocio pesada va en hooks o stores, jamás embebida dentro del JSX de componentes visuales.
* **Cero `any`:** Todos los tipos deben ser explícitos y seguros.
* **Fidelidad al Sistema de Diseño:** Emplea los tokens semánticos definidos en `docs/design-system.md` y Tailwind CSS v4. Nunca inventes colores hexadecimales arbitrarios.
* **Abstracción de Plataforma:** Nunca importes `@tauri-apps/api` directamente en un componente; utiliza `services/platform/`.

---

### Etapa 5: Validación Automática
Al finalizar la implementación, ejecuta obligatoriamente:
1. **Compilación de TypeScript y Frontend:**
   ```bash
   npm run build
   ```
   Debe completar con éxito (`exited with code 0`) y cero advertencias.
2. **Verificación del Backend en Rust (si se modificó `src-tauri`):**
   ```bash
   cargo check --manifest-path src-tauri/Cargo.toml
   ```
3. **Comprobación Visual:** Verifica que los estados de carga, error y vacío funcionen correctamente y no rompan el layout de escritorio.

---

### Etapa 6: Documentación
Si la funcionalidad introduce un nuevo patrón arquitectónico, una nueva integración de plataforma o modifica el sistema de diseño:
* Actualiza el documento correspondiente en `docs/`.
* Si se tomó una decisión estructural significativa, documéntala en `docs/decisions/`.

---

## 2. Las 10 Reglas Innegociables

Todo código que viole cualquiera de estas 10 reglas será rechazado:

1. **NUNCA** implementar una funcionalidad sin consultar previamente este manual y los documentos de arquitectura relevantes.
2. **NUNCA** ignorar la arquitectura Feature-Based ni romper el aislamiento entre funcionalidades.
3. **NUNCA** duplicar componentes, hooks o utilidades existentes.
4. **NUNCA** introducir una librería o paquete npm adicional si el problema ya puede resolverse con las dependencias existentes.
5. **NUNCA** colocar lógica de negocio compleja directamente en componentes de presentación.
6. **NUNCA** utilizar Zustand para estados locales o efímeros que pertenecen a un solo componente.
7. **NUNCA** acceder directamente a las APIs nativas de Tauri (`invoke`, `event`) desde componentes visuales de React.
8. **NUNCA** utilizar estilos improvisados, fuentes ajenas o colores arbitrarios que contradigan el Sistema de Diseño oficial.
9. **NUNCA** dejar código temporal, comentarios TODO sin resolver o mocks incompletos en producción.
10. **NUNCA** considerar terminada una funcionalidad sin haber ejecutado y validado exitosamente el proceso de build (`npm run build` y `cargo check`).


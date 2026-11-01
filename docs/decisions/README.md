# Registro de Decisiones de Arquitectura (Architecture Decision Records - ADRs)

Este directorio documenta las decisiones arquitectónicas fundamentales tomadas durante el ciclo de vida del proyecto **Data Weaver**, siguiendo el formato estándar de ADR (Contexto, Decisión, Consecuencias).

---

## Índice de Decisiones

* [ADR-001: Adopción de Tauri 2 + Rust como Plataforma de Escritorio](#adr-001-adopción-de-tauri-2--rust-como-plataforma-de-escritorio)
* [ADR-002: Arquitectura Orientada a Funcionalidades (Feature-Based)](#adr-002-arquitectura-orientada-a-funcionalidades-feature-based)
* [ADR-003: Zustand para la Gestión de Estado Global Desacoplado](#adr-003-zustand-para-la-gestión-de-estado-global-desacoplado)
* [ADR-004: Capa de Abstracción Obligatoria para Servicios de Plataforma (Tauri IPC)](#adr-004-capa-de-abstracción-obligatoria-para-servicios-de-plataforma-tauri-ipc)
* [ADR-005: Sistema de Diseño Tokenizado con Tailwind CSS v4](#adr-005-sistema-de-diseño-tokenizado-con-tailwind-css-v4)

---

### ADR-001: Adopción de Tauri 2 + Rust como Plataforma de Escritorio

* **Estado:** Aceptado.
* **Contexto:**
  La aplicación requiere conectarse a motores de bases de datos relacionales empresariales (PostgreSQL, SQL Server), manejar resultados de consultas con miles de registros de forma fluida, y mantener un consumo de memoria mínimo en la máquina del usuario, superando las limitaciones de rendimiento y peso de Electron.
* **Decisión:**
  Utilizar **Tauri 2** con backend en **Rust** usando crates nativos asíncronos (`sqlx`, `tiberius`, `tokio`).
* **Consecuencias:**
  - *Positivas:* Consumo de memoria RAM drásticamente inferior (<80 MB en reposo), binarios compactos, seguridad de memoria nativa y ejecución en hilos asíncronos sin bloquear el hilo principal de la UI.
  - *Mitigaciones:* Requiere mantener el backend en Rust sincronizado en tipos con el frontend TypeScript mediante contratos serializables (`serde` ➔ interfaces TS).

---

### ADR-002: Arquitectura Orientada a Funcionalidades (Feature-Based)

* **Estado:** Aceptado.
* **Contexto:**
  Las arquitecturas técnicas tradicionales (carpetas separadas como `components/`, `hooks/`, `services/` que mezclan todo) provocan dispersión del código a medida que la aplicación escala con módulos complejos como gestión de esquemas, editor SQL, diagramas ERD y visualización tabular de datos.
* **Decisión:**
  Organizar el código en carpetas por funcionalidad (`src/features/[feature-name]/`) conteniendo sus propios componentes, hooks, tipos y stores, exponiendo una API pública mediante un archivo de barril (`index.ts`).
* **Consecuencias:**
  - *Positivas:* Alta cohesión, bajo acoplamiento, facilidad de navegación y capacidad de refactorizar o eliminar una funcionalidad completa sin efectos secundarios en otras áreas.

---

### ADR-003: Zustand para la Gestión de Estado Global Desacoplado

* **Estado:** Aceptado.
* **Contexto:**
  Se requiere comunicar paneles independientes (árbol de esquemas, pestañas del editor de consultas, barra de conexiones) sin incurrir en el boilerplate pesado de Redux ni los re-renderizados globales de React Context.
* **Decisión:**
  Adoptar **Zustand** para los estados compartidos y globales, manteniendo stores modulares y pequeños por feature.
* **Consecuencias:**
  - *Positivas:* API basada en hooks nativos, cero dependencias de providers en el árbol de componentes, soporte para selectores atómicos de alto rendimiento y fácil integración con middlewares de persistencia.

---

### ADR-004: Capa de Abstracción Obligatoria para Servicios de Plataforma (Tauri IPC)

* **Estado:** Aceptado.
* **Contexto:**
  El acoplamiento directo de llamadas `invoke()` de Tauri dentro de los componentes visuales dificulta las pruebas automatizadas con Vitest y genera vulnerabilidades y dispersión de nombres de comandos.
* **Decisión:**
  Prohibir llamadas directas a `@tauri-apps/api/core` desde componentes y concentrar la integración en `src/services/platform/databaseService.ts`.
* **Consecuencias:**
  - *Positivas:* Permite mockear fácilmente toda la comunicación con Rust durante pruebas unitarias, centraliza el manejo de errores de conexión y facilita refactorizaciones de comandos.

---

### ADR-005: Sistema de Diseño Tokenizado con Tailwind CSS v4

* **Estado:** Aceptado.
* **Contexto:**
  La aplicación debe contar con un estilo visual profesional, homogéneo y estéticamente inspirado en las referencias de diseño provistas (`DesignInspiration.png`, `DesignInspiration2.png`, `DesignInspiration3-tabs.png`, `DesignInspiration4-schema.png`), soportando modo oscuro y claro.
* **Decisión:**
  Implementar un sistema de tokens semánticos integrados con Tailwind CSS v4 y la función utilitaria `cn()` (`clsx` + `tailwind-merge`), encapsulando los primitivos visuales en `src/components/ui/`.
* **Consecuencias:**
  - *Positivas:* Consistencia visual estricta, fácil mantenimiento del tema y cero duplicación de clases CSS arbitrarias.


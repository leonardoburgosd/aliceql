# Plan NNN: <nombre del cambio>

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Una o dos frases. Explica cómo se implementa la spec.

## Impacto por capa

Marca solo las capas que cambian. Borra las demás.

### Rust (`src-tauri/`)

- Modelos: `<archivo>` — <cambio>
- Comandos: `<archivo>` — <cambio>
- Servicios: `<archivo>` — <cambio>
- Errores: `<archivo>` — <cambio>

### Frontend: servicios y tipos

- Tipos: `src/types/` o `src/features/<feature>/types/` — <cambio>
- Plataforma: `src/services/platform/databaseService.ts` — <cambio>

### Frontend: funcionalidad

- Feature: `src/features/<feature>/`
- Store u hook: <archivo> — <cambio>
- Componentes: <archivo> — <cambio>

## Reutilización

- Componente o hook existente que se reutiliza: <nombre y ruta>
- Nada nuevo que duplique lo que ya existe.

## Compatibilidad

- Datos guardados: <impacto o "sin impacto">
- Versiones anteriores: <impacto o "sin impacto">

# SDD en AliceQL: especificaciones antes que código

SDD significa Desarrollo Guiado por Especificación.
Primero escribes qué debe hacer la función.
Después escribes el plan técnico.
Después partes el trabajo en tareas pequeñas.
Al final implementas una tarea por vez y verificas cada tarea.

## Dónde va cada cambio

Crea una carpeta por cambio:

```text
docs/specs/
  NNN-nombre-corto/
    spec.md
    plan.md
    tasks.md
```

- `NNN`: número correlativo, por ejemplo `001`.
- `nombre-corto`: nombre breve en minúsculas y con guiones.

## Flujo de trabajo

1. Escribe `spec.md`. Describe el problema y el comportamiento esperado.
2. Revisa la spec. Resuelve las preguntas abiertas.
3. Escribe `plan.md`. Describe el cambio por capa.
4. Escribe `tasks.md`. Parte el trabajo en tareas verificables.
5. Implementa una tarea por vez. Sigue `docs/implementation-instructions.md`.
6. Ejecuta la verificación de cada tarea.
7. Marca las tareas como terminadas al cerrar el cambio.

## Reglas

- No escribas código si no hay una spec aprobada.
- La spec define los criterios de aceptación. Un criterio cumplido es una tarea terminada.
- Si cambia el comportamiento esperado, actualiza primero la spec.
- Si una decisión cambia la arquitectura, agrega un ADR en `docs/decisions/`.
- No agregues funciones que no estén en la spec. Anótalas como idea futura.

## Archivos de partida

- `000-template/`: plantilla vacía. Cópiala para cada cambio nuevo.
- `001-ejemplo-exportar-csv/`: ejemplo completo y reducido. Sirve de guía.

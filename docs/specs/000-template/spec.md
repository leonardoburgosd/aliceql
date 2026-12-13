# Spec NNN: <nombre del cambio>

## Objetivo

¿Qué problema del usuario resuelve este cambio?
Escríbelo en una o dos frases.

## Alcance

### Incluye

- <comportamiento 1>
- <comportamiento 2>

### No incluye

- <qué queda fuera de este cambio>

## Comportamiento

Describe el flujo principal paso a paso.

1. El usuario hace <acción>.
2. El sistema muestra <resultado>.

Casos importantes:

- Sin datos: <qué muestra la pantalla>
- Error: <qué mensaje ve el usuario>
- Carga en curso: <qué indicador se muestra>

## Contrato

Si el cambio toca Rust y TypeScript, completa esta sección.

- Comando Tauri: `<nombre_del_comando>`
- Entrada: <campos y tipos>
- Salida: <campos y tipos>
- Error: <cómo se reporta el error>

Si el cambio no toca esa frontera, escribe: No aplica.

## Criterios de aceptación

Cada criterio debe ser comprobable.

- [ ] Dado <contexto>, cuando <acción>, entonces <resultado esperado>.
- [ ] Dado <contexto>, cuando <acción>, entonces <resultado esperado>.

## Riesgos y preguntas abiertas

- <riesgo o pregunta>

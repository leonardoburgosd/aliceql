# Spec 001: exportar resultados a CSV

> Ejemplo ilustrativo. Muestra el formato de una spec.

## Objetivo

Permitir al usuario guardar los resultados de una consulta en un archivo CSV.

## Alcance

### Incluye

- Un botón "Exportar CSV" en el visor de datos.
- El archivo se guarda en la ruta que el usuario elige.
- Se exportan las filas visibles en la grilla.

### No incluye

- Exportar a otros formatos.
- Exportar más de una consulta a la vez.

## Comportamiento

1. El usuario ejecuta una consulta.
2. El visor de datos muestra las filas.
3. El usuario pulsa "Exportar CSV".
4. Se abre el diálogo de guardar archivo.
5. El sistema escribe el CSV con encabezados y filas.
6. El sistema muestra una confirmación.

Casos importantes:

- Sin datos: el botón está deshabilitado.
- Error al guardar: se muestra un mensaje con la causa.
- Carga en curso: el botón muestra un spinner y no se puede pulsar dos veces.

## Contrato

- Comando Tauri: `export_query_result_csv`
- Entrada: `rows: unknown[][]`, `columns: string[]`, `path: string`
- Salida: `void`
- Error: cadena con la causa del fallo.

## Criterios de aceptación

- [ ] Dado un resultado con filas, cuando el usuario pulsa "Exportar CSV" y elige una ruta, entonces el archivo se crea con encabezados y filas.
- [ ] Dado un resultado sin filas, cuando se muestra el visor, entonces el botón está deshabilitado.
- [ ] Dado un error al escribir el archivo, cuando ocurre el error, entonces se muestra un mensaje accionable.

## Riesgos y preguntas abiertas

- ¿Qué encoding usar para caracteres no ASCII?

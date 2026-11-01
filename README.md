# Data Weaver (AliceQL)

Estudio de bases de datos de escritorio rápido, moderno y ligero construido con **Rust**, **Tauri 2**, **React 19**, **TypeScript** y **Tailwind CSS**.

Inspirado en la interfaz y experiencia de VS Code según las especificaciones de diseño en [`docs/blueprint.md`](docs/blueprint.md) y [`docs/troubleshooting.md`](docs/troubleshooting.md).

---

## 🚀 Características Implementadas

1. **Soporte Nativo Multi-Motor**:
   - **PostgreSQL**: Conectividad asíncrona de alto rendimiento con `sqlx` (soporte de schemas, tipos json, uuids, timestamps, etc.).
   - **Microsoft SQL Server (MSSQL)**: Implementación de protocolo TDS nativo mediante `tiberius` (soporte de schemas `dbo`, autenticación mixta, trust server certificate, etc.).

2. **Gestión de Conexiones (Connection Management)**:
   - Registrar, editar, eliminar y almacenar múltiples conexiones localmente.
   - Botón **"Probar Conexión"** con diagnósticos y tips automáticos ante fallas comunes.
   - Detección y listado automático de bases de datos disponibles en el servidor remoto o local.

3. **Explorador de Esquemas (Schema Explorer)**:
   - Árbol jerárquico colapsable: **Bases de datos ➔ Esquemas ➔ Tablas / Vistas ➔ Columnas (con tipos de datos, Llaves Primarias 🔑 y Nullability) ➔ Procedimientos Almacenados / Rutinas**.
   - Acciones rápidas contextuales por tabla:
     - *Ver primeras 100 filas* (`SELECT TOP 100` / `LIMIT 100`)
     - *Generar consulta SELECT completa*
     - *Copiar nombre de tabla o columna*
     - Buscador / filtro en tiempo real.

4. **Editor SQL con IntelliSense Profesional**:
   - Integración con **Monaco Editor** (el mismo núcleo de editor de VS Code).
   - **IntelliSense Contextual**: Autocompletado inteligente de palabras clave SQL, nombres de esquemas, tablas, vistas, columnas con su tipo de dato y descripción, y stored procedures de la base de datos conectada.
   - Atajos de teclado: `Ctrl + Enter` / `Cmd + Enter` o `F5` para ejecutar la consulta completa o únicamente la selección actual.
   - Pestañas múltiples de consulta independientes.

5. **Visualizador de Datos (Data Viewer & Grid)**:
   - Grilla tabular de resultados con filas numeradas, soporte de ordenamiento y visualización especial para valores `NULL` y booleanos.
   - Métricas de ejecución: tiempo de respuesta en milisegundos (`ms`), filas afectadas/devueltas.
   - Filtro rápido de resultados sobre las filas retornadas.
   - Exportación de resultados a formatos **CSV** y **JSON**.
   - Panel inferior colapsable, redimensionable y maximizable.

6. **Guía de Solución de Problemas (Troubleshooting Integrado)**:
   - Modal de ayuda con soluciones detalladas a problemas frecuentes (puertos 1433/5432, TCP/IP en SQL Server Configuration Manager, certificados, firewall y permisos).

---

## 🛠️ Comandos de Desarrollo

```bash
# Instalar dependencias de frontend
npm install

# Iniciar en modo desarrollo (Tauri + React + Vite)
npm run tauri dev

# Compilar solo el frontend
npm run build

# Compilar la aplicación de escritorio final (Windows .exe / .msi)
npm run tauri build
```

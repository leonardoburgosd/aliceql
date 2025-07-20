# Guía de Solución de Problemas - Data Weaver

## Problemas Comunes de Conexión

### SQL Server

#### Error: "Login failed for user"

- **Causa**: Credenciales incorrectas o usuario sin permisos
- **Solución**:
  - Verificar usuario y contraseña
  - Asegurar que el usuario tenga permisos de conexión
  - Verificar que la autenticación SQL Server esté habilitada

#### Error: "Server is not found or not accessible"

- **Causa**: Problemas de conectividad de red o configuración del servidor
- **Solución**:
  - Verificar que el servidor esté ejecutándose
  - Comprobar el puerto (por defecto 1433)
  - Verificar configuración de firewall
  - Habilitar TCP/IP en SQL Server Configuration Manager

#### Error: "Connection timeout"

- **Causa**: El servidor no responde en el tiempo esperado
- **Solución**:
  - Verificar conectividad de red
  - Aumentar el timeout de conexión
  - Comprobar carga del servidor

### PostgreSQL

#### Error: "Connection refused"

- **Causa**: El servidor no está escuchando en el puerto especificado
- **Solución**:
  - Verificar que PostgreSQL esté ejecutándose
  - Comprobar el puerto (por defecto 5432)
  - Verificar configuración en postgresql.conf

#### Error: "Authentication failed"

- **Causa**: Credenciales incorrectas o configuración de autenticación
- **Solución**:
  - Verificar usuario y contraseña
  - Revisar configuración en pg_hba.conf
  - Asegurar que el método de autenticación sea correcto

#### Error: "Database does not exist"

- **Causa**: La base de datos especificada no existe
- **Solución**:
  - Verificar el nombre de la base de datos
  - Crear la base de datos si es necesario
  - Verificar permisos de acceso

## Configuraciones Recomendadas

### SQL Server

```
Host: localhost (o IP del servidor)
Port: 1433 (puerto por defecto)
User: sa (o usuario específico)
Database: nombre_de_tu_base_de_datos
```

### PostgreSQL

```
Host: localhost (o IP del servidor)
Port: 5432 (puerto por defecto)
User: postgres (o usuario específico)
Database: nombre_de_tu_base_de_datos
```

## Herramientas de Diagnóstico

### Usar el Botón "Probar Conexión"

1. En la página principal, cada conexión tiene un botón "Probar Conexión"
2. Este botón verifica la conectividad antes de intentar obtener el esquema
3. Proporciona información detallada sobre errores de conexión

### Revisar la Consola del Navegador

1. Abrir las herramientas de desarrollador (F12)
2. Ir a la pestaña "Console"
3. Buscar mensajes de error detallados

### Verificar Logs del Servidor

- **SQL Server**: Revisar SQL Server Error Log
- **PostgreSQL**: Revisar postgresql.log

## Configuración de Seguridad

### SQL Server

- Habilitar autenticación de modo mixto
- Configurar firewall para permitir conexiones en el puerto 1433
- Habilitar protocolo TCP/IP

### PostgreSQL

- Configurar pg_hba.conf para permitir conexiones
- Configurar postgresql.conf para escuchar en las interfaces correctas
- Configurar firewall para permitir conexiones en el puerto 5432

## Contacto y Soporte

Si continúas experimentando problemas:

1. Usa el botón "Probar Conexión" para obtener información detallada del error
2. Revisa los logs del servidor de base de datos
3. Verifica la configuración de red y firewall
4. Consulta la documentación específica de tu sistema de base de datos

use serde_json::{json, Value};

use super::config::McpState;
use super::server::AuthContext;
use crate::models::{ConnectionConfig, DatabaseType};
use crate::services::{postgres, sqlserver};

const DEFAULT_ROW_LIMIT: usize = 100;
const MAX_ROW_LIMIT: usize = 1000;

pub fn definitions() -> Vec<Value> {
    vec![
        json!({
            "name": "list_connections",
            "description": "Lista las conexiones de base de datos configuradas en AliceQL a las que este token tiene acceso. Usa el id devuelto en las demás herramientas.",
            "inputSchema": {
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }
        }),
        json!({
            "name": "list_databases",
            "description": "Lista las bases de datos disponibles en una conexión.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión obtenido con list_connections." }
                },
                "required": ["connectionId"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "get_schema",
            "description": "Devuelve el esquema completo de una conexión: esquemas, tablas, columnas, claves y rutinas.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión." }
                },
                "required": ["connectionId"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "list_tables",
            "description": "Lista las tablas y vistas de una conexión con su esquema y número de columnas.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión." }
                },
                "required": ["connectionId"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "describe_table",
            "description": "Describe las columnas y claves foráneas de una tabla o vista concreta.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión." },
                    "schema": { "type": "string", "description": "Nombre del esquema." },
                    "table": { "type": "string", "description": "Nombre de la tabla o vista." }
                },
                "required": ["connectionId", "schema", "table"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "execute_query",
            "description": "Ejecuta una consulta SQL. Si el token es de solo lectura únicamente se permiten consultas de lectura (SELECT, WITH, SHOW, EXPLAIN...).",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión." },
                    "sql": { "type": "string", "description": "Sentencia SQL a ejecutar." },
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": MAX_ROW_LIMIT,
                        "description": "Número máximo de filas a devolver (por defecto 100)."
                    }
                },
                "required": ["connectionId", "sql"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "get_routine_definition",
            "description": "Obtiene la definición SQL de un procedimiento almacenado o función.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "connectionId": { "type": "string", "description": "Id de la conexión." },
                    "schema": { "type": "string", "description": "Nombre del esquema." },
                    "name": { "type": "string", "description": "Nombre de la rutina." }
                },
                "required": ["connectionId", "schema", "name"],
                "additionalProperties": false
            }
        }),
    ]
}

pub async fn call(
    state: &McpState,
    auth: &AuthContext,
    name: &str,
    args: Value,
) -> Result<Value, String> {
    match name {
        "list_connections" => list_connections(state, auth).await,
        "list_databases" => {
            let connection = connection_for(state, auth, &args).await?;
            let databases = match connection.db_type {
                DatabaseType::Postgres => postgres::list_databases(&connection).await?,
                DatabaseType::SqlServer => sqlserver::list_databases(&connection).await?,
            };
            Ok(json!({
                "connectionId": connection.id,
                "databases": databases
            }))
        }
        "get_schema" => {
            let connection = connection_for(state, auth, &args).await?;
            let schemas = match connection.db_type {
                DatabaseType::Postgres => postgres::get_schema(&connection).await?,
                DatabaseType::SqlServer => sqlserver::get_schema(&connection).await?,
            };
            Ok(json!({
                "connectionId": connection.id,
                "schemas": schemas
            }))
        }
        "list_tables" => {
            let connection = connection_for(state, auth, &args).await?;
            let schemas = match connection.db_type {
                DatabaseType::Postgres => postgres::get_schema(&connection).await?,
                DatabaseType::SqlServer => sqlserver::get_schema(&connection).await?,
            };
            let tables: Vec<Value> = schemas
                .iter()
                .flat_map(|schema| {
                    schema.tables.iter().map(move |table| {
                        json!({
                            "schema": schema.name,
                            "name": table.name,
                            "isView": table.is_view,
                            "columnCount": table.columns.len()
                        })
                    })
                })
                .collect();
            Ok(json!({
                "connectionId": connection.id,
                "tables": tables,
                "count": tables.len()
            }))
        }
        "describe_table" => {
            let connection = connection_for(state, auth, &args).await?;
            let schema_name = required_str(&args, "schema")?;
            let table_name = required_str(&args, "table")?;
            let schemas = match connection.db_type {
                DatabaseType::Postgres => postgres::get_schema(&connection).await?,
                DatabaseType::SqlServer => sqlserver::get_schema(&connection).await?,
            };
            let table = schemas
                .iter()
                .find(|schema| schema.name == schema_name)
                .and_then(|schema| schema.tables.iter().find(|table| table.name == table_name))
                .ok_or_else(|| {
                    format!("No se encontró la tabla '{schema_name}.{table_name}' en la conexión.")
                })?;
            Ok(json!({
                "connectionId": connection.id,
                "schema": schema_name,
                "table": table
            }))
        }
        "execute_query" => {
            let connection = connection_for(state, auth, &args).await?;
            let sql = required_str(&args, "sql")?;
            if sql.trim().is_empty() {
                return Err("La consulta SQL no puede estar vacía.".to_string());
            }
            if !auth.allow_write && !is_read_only_sql(&sql) {
                return Err(
                    "Este token es de solo lectura. La consulta contiene operaciones de escritura."
                        .to_string(),
                );
            }
            let limit = args
                .get("limit")
                .and_then(|value| value.as_u64())
                .map(|value| value as usize)
                .unwrap_or(DEFAULT_ROW_LIMIT)
                .clamp(1, MAX_ROW_LIMIT);

            let result = match connection.db_type {
                DatabaseType::Postgres => postgres::execute_query(&connection, &sql).await?,
                DatabaseType::SqlServer => sqlserver::execute_query(&connection, &sql).await?,
            };

            let total_rows = result.rows.len();
            let rows: Vec<Value> = result
                .rows
                .iter()
                .take(limit)
                .map(|row| {
                    let mut object = serde_json::Map::new();
                    for (index, column) in result.columns.iter().enumerate() {
                        object.insert(
                            column.clone(),
                            row.get(index).cloned().unwrap_or(Value::Null),
                        );
                    }
                    Value::Object(object)
                })
                .collect();

            Ok(json!({
                "connectionId": connection.id,
                "columns": result.columns,
                "rows": rows,
                "rowCount": total_rows,
                "returnedRows": rows.len(),
                "truncated": total_rows > limit,
                "rowsAffected": result.rows_affected,
                "executionTimeMs": result.execution_time_ms
            }))
        }
        "get_routine_definition" => {
            let connection = connection_for(state, auth, &args).await?;
            let schema_name = required_str(&args, "schema")?;
            let routine_name = required_str(&args, "name")?;
            let definition = match connection.db_type {
                DatabaseType::Postgres => {
                    postgres::get_routine_definition(&connection, &schema_name, &routine_name).await?
                }
                DatabaseType::SqlServer => {
                    sqlserver::get_routine_definition(&connection, &schema_name, &routine_name).await?
                }
            };
            Ok(json!({
                "connectionId": connection.id,
                "schema": schema_name,
                "name": routine_name,
                "definition": definition
            }))
        }
        other => Err(format!("Herramienta desconocida: {other}")),
    }
}

async fn list_connections(state: &McpState, auth: &AuthContext) -> Result<Value, String> {
    let connections = state.connections.read().await;
    let items: Vec<Value> = connections
        .iter()
        .filter(|connection| {
            auth.connection_ids.is_empty() || auth.connection_ids.iter().any(|id| id == &connection.id)
        })
        .map(|connection| {
            json!({
                "id": connection.id,
                "name": connection.name,
                "engine": match connection.db_type {
                    DatabaseType::Postgres => "postgres",
                    DatabaseType::SqlServer => "sqlserver",
                },
                "host": connection.host,
                "port": connection.port,
                "database": connection.database
            })
        })
        .collect();

    Ok(json!({
        "connections": items,
        "count": items.len()
    }))
}

async fn connection_for(
    state: &McpState,
    auth: &AuthContext,
    args: &Value,
) -> Result<ConnectionConfig, String> {
    let id = required_str(args, "connectionId")?;
    if !auth.connection_ids.is_empty() && !auth.connection_ids.iter().any(|allowed| allowed == &id) {
        return Err(format!("Este token no tiene acceso a la conexión '{id}'."));
    }

    let connections = state.connections.read().await;
    connections
        .iter()
        .find(|connection| connection.id == id)
        .cloned()
        .ok_or_else(|| format!("No existe la conexión '{id}' en AliceQL."))
}

fn required_str(args: &Value, key: &str) -> Result<String, String> {
    args.get(key)
        .and_then(|value| value.as_str())
        .map(|value| value.to_string())
        .ok_or_else(|| format!("Falta el parámetro obligatorio '{key}'."))
}

/// Clasifica una sentencia como de solo lectura de forma conservadora.
pub fn is_read_only_sql(sql: &str) -> bool {
    let cleaned = strip_sql_noise(sql);
    let upper = cleaned.to_uppercase();
    let first = upper.split_whitespace().next().unwrap_or("");

    if !matches!(
        first,
        "SELECT" | "WITH" | "SHOW" | "EXPLAIN" | "DESCRIBE" | "DESC" | "PRAGMA" | "VALUES" | "TABLE"
    ) {
        return false;
    }

    const FORBIDDEN: &[&str] = &[
        "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "CREATE", "TRUNCATE", "GRANT", "REVOKE",
        "MERGE", "CALL", "EXEC", "EXECUTE", "COPY", "VACUUM", "REINDEX", "COMMENT", "SECURITY",
        "ATTACH", "DETACH", "INTO",
    ];

    !FORBIDDEN
        .iter()
        .any(|keyword| contains_keyword(&upper, keyword))
}

/// Elimina comentarios y literales para evitar falsos positivos al analizar el SQL.
fn strip_sql_noise(sql: &str) -> String {
    let chars: Vec<char> = sql.chars().collect();
    let mut output = String::with_capacity(sql.len());
    let mut index = 0;

    while index < chars.len() {
        let current = chars[index];
        let next = chars.get(index + 1).copied();

        // Comentario de línea.
        if current == '-' && next == Some('-') {
            index += 2;
            while index < chars.len() && chars[index] != '\n' {
                index += 1;
            }
            output.push(' ');
            continue;
        }

        // Comentario de bloque.
        if current == '/' && next == Some('*') {
            index += 2;
            while index + 1 < chars.len() && !(chars[index] == '*' && chars[index + 1] == '/') {
                index += 1;
            }
            index = (index + 2).min(chars.len());
            output.push(' ');
            continue;
        }

        // Literal de cadena.
        if current == '\'' {
            index += 1;
            while index < chars.len() {
                if chars[index] == '\'' {
                    if chars.get(index + 1) == Some(&'\'') {
                        index += 2;
                        continue;
                    }
                    index += 1;
                    break;
                }
                index += 1;
            }
            output.push_str("''");
            continue;
        }

        // Identificador entre comillas dobles.
        if current == '"' {
            index += 1;
            while index < chars.len() && chars[index] != '"' {
                index += 1;
            }
            index = (index + 1).min(chars.len());
            output.push(' ');
            continue;
        }

        output.push(current);
        index += 1;
    }

    output
}

fn contains_keyword(haystack: &str, keyword: &str) -> bool {
    let bytes = haystack.as_bytes();
    let keyword_bytes = keyword.as_bytes();
    let mut start = 0;

    while let Some(position) = haystack[start..].find(keyword) {
        let absolute = start + position;
        let before_ok = absolute == 0 || !is_word_byte(bytes[absolute - 1]);
        let after_index = absolute + keyword_bytes.len();
        let after_ok = after_index >= bytes.len() || !is_word_byte(bytes[after_index]);

        if before_ok && after_ok {
            return true;
        }

        start = absolute + 1;
    }

    false
}

fn is_word_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || byte == b'_'
}

#[cfg(test)]
mod tests {
    use super::is_read_only_sql;

    #[test]
    fn allows_read_only_queries() {
        assert!(is_read_only_sql("SELECT * FROM users"));
        assert!(is_read_only_sql("  -- comentario\n SELECT 1"));
        assert!(is_read_only_sql("WITH x AS (SELECT 1) SELECT * FROM x"));
        assert!(is_read_only_sql("EXPLAIN SELECT * FROM users"));
        assert!(is_read_only_sql("SELECT 'DELETE FROM users' AS texto"));
    }

    #[test]
    fn blocks_write_queries() {
        assert!(!is_read_only_sql("DELETE FROM users"));
        assert!(!is_read_only_sql("UPDATE users SET name = 'x'"));
        assert!(!is_read_only_sql("SELECT * INTO copia FROM users"));
        assert!(!is_read_only_sql("WITH x AS (SELECT 1) DELETE FROM users"));
        assert!(!is_read_only_sql("SELECT 1; DROP TABLE users"));
    }
}


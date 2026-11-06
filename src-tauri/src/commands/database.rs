use crate::models::{ConnectionConfig, DatabaseType, QueryResult, SchemaInfo};
use crate::services::{postgres, sqlserver};

#[tauri::command]
pub async fn test_connection(config: ConnectionConfig) -> Result<String, String> {
    match config.db_type {
        DatabaseType::Postgres => postgres::test_connection(&config).await?,
        DatabaseType::SqlServer => sqlserver::test_connection(&config).await?,
    }
    Ok("Conexión exitosa".to_string())
}

#[tauri::command]
pub async fn list_databases(config: ConnectionConfig) -> Result<Vec<String>, String> {
    match config.db_type {
        DatabaseType::Postgres => postgres::list_databases(&config).await,
        DatabaseType::SqlServer => sqlserver::list_databases(&config).await,
    }
}

#[tauri::command]
pub async fn get_schema(config: ConnectionConfig) -> Result<Vec<SchemaInfo>, String> {
    match config.db_type {
        DatabaseType::Postgres => postgres::get_schema(&config).await,
        DatabaseType::SqlServer => sqlserver::get_schema(&config).await,
    }
}

#[tauri::command]
pub async fn execute_query(config: ConnectionConfig, sql: String) -> Result<QueryResult, String> {
    if sql.trim().is_empty() {
        return Err("La consulta no puede estar vacía".to_string());
    }

    match config.db_type {
        DatabaseType::Postgres => postgres::execute_query(&config, &sql).await,
        DatabaseType::SqlServer => sqlserver::execute_query(&config, &sql).await,
    }
}

#[tauri::command]
pub async fn get_routine_definition(
    config: ConnectionConfig,
    schema: String,
    name: String,
) -> Result<Option<String>, String> {
    match config.db_type {
        DatabaseType::Postgres => postgres::get_routine_definition(&config, &schema, &name).await,
        DatabaseType::SqlServer => {
            sqlserver::get_routine_definition(&config, &schema, &name).await
        }
    }
}


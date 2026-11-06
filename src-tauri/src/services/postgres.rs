use std::collections::HashMap;
use std::time::Instant;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions, PgSslMode};
use sqlx::{Column, Row, TypeInfo};
use serde_json::Value;

use crate::models::{ColumnInfo, ConnectionConfig, ForeignKeyInfo, QueryResult, RoutineInfo, SchemaInfo, TableInfo};

fn get_connect_options(config: &ConnectionConfig) -> PgConnectOptions {
    let mut options = PgConnectOptions::new()
        .host(&config.host)
        .port(config.port)
        .username(&config.user)
        .password(&config.password);

    if !config.database.trim().is_empty() {
        options = options.database(&config.database);
    }

    if config.ssl {
        options = options.ssl_mode(PgSslMode::Require);
    } else {
        options = options.ssl_mode(PgSslMode::Prefer);
    }

    options
}

async fn get_pool(config: &ConnectionConfig) -> Result<sqlx::PgPool, String> {
    let options = get_connect_options(config);
    PgPoolOptions::new()
        .max_connections(3)
        .acquire_timeout(std::time::Duration::from_secs(10))
        .connect_with(options)
        .await
        .map_err(|e| format!("Error conectando a PostgreSQL ({}:{}): {}", config.host, config.port, e))
}

pub async fn test_connection(config: &ConnectionConfig) -> Result<(), String> {
    let pool = get_pool(config).await?;
    let _ = sqlx::query("SELECT 1")
        .fetch_one(&pool)
        .await
        .map_err(|e| format!("Error en prueba de consulta PostgreSQL: {}", e))?;
    Ok(())
}

pub async fn list_databases(config: &ConnectionConfig) -> Result<Vec<String>, String> {
    let pool = get_pool(config).await?;
    let rows = sqlx::query(
        "SELECT datname FROM pg_database WHERE datistemplate = false AND has_database_privilege(datname, 'CONNECT') ORDER BY datname"
    )
    .fetch_all(&pool)
    .await
    .map_err(|e| format!("Error listando bases de datos: {}", e))?;

    let mut dbs = Vec::new();
    for row in rows {
        if let Ok(name) = row.try_get::<String, _>(0) {
            dbs.push(name);
        }
    }
    Ok(dbs)
}

pub async fn execute_query(config: &ConnectionConfig, sql: &str) -> Result<QueryResult, String> {
    let start_time = Instant::now();
    let pool = get_pool(config).await?;

    let rows_res = sqlx::query(sql)
        .fetch_all(&pool)
        .await;

    let elapsed = start_time.elapsed().as_millis() as u64;

    match rows_res {
        Ok(db_rows) => {
            let mut columns: Vec<String> = Vec::new();
            let mut result_rows: Vec<Vec<Value>> = Vec::new();
            let mut count = 0;

            for row in &db_rows {
                if columns.is_empty() {
                    columns = row.columns().iter().map(|c| c.name().to_string()).collect();
                }

                let mut row_values = Vec::with_capacity(columns.len());
                for (idx, col) in row.columns().iter().enumerate() {
                    let type_name = col.type_info().name();
                    let val = extract_pg_value(row, idx, type_name);
                    row_values.push(val);
                }
                result_rows.push(row_values);
                count += 1;
            }

            Ok(QueryResult {
                columns,
                rows: result_rows,
                rows_affected: count,
                execution_time_ms: elapsed,
            })
        }
        Err(e) => {
            let execute_res = sqlx::query(sql).execute(&pool).await;
            match execute_res {
                Ok(res) => Ok(QueryResult {
                    columns: Vec::new(),
                    rows: Vec::new(),
                    rows_affected: res.rows_affected(),
                    execution_time_ms: elapsed,
                }),
                Err(_) => Err(format!("Error en consulta PostgreSQL: {}", e)),
            }
        }
    }
}

fn hex_encode(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

fn extract_pg_value(row: &sqlx::postgres::PgRow, idx: usize, type_name: &str) -> Value {
    match type_name {
        "BOOL" => row
            .try_get::<Option<bool>, _>(idx)
            .ok()
            .flatten()
            .map(Value::Bool)
            .unwrap_or(Value::Null),
        "INT2" => row
            .try_get::<Option<i16>, _>(idx)
            .ok()
            .flatten()
            .map(|v| Value::from(v as i64))
            .unwrap_or(Value::Null),
        "INT4" => row
            .try_get::<Option<i32>, _>(idx)
            .ok()
            .flatten()
            .map(|v| Value::from(v as i64))
            .unwrap_or(Value::Null),
        "INT8" => row
            .try_get::<Option<i64>, _>(idx)
            .ok()
            .flatten()
            .map(Value::from)
            .unwrap_or(Value::Null),
        "FLOAT4" => row
            .try_get::<Option<f32>, _>(idx)
            .ok()
            .flatten()
            .and_then(|v| serde_json::Number::from_f64(v as f64))
            .map(Value::Number)
            .unwrap_or(Value::Null),
        "FLOAT8" => row
            .try_get::<Option<f64>, _>(idx)
            .ok()
            .flatten()
            .and_then(serde_json::Number::from_f64)
            .map(Value::Number)
            .unwrap_or(Value::Null),
        "JSON" | "JSONB" => row
            .try_get::<Option<Value>, _>(idx)
            .ok()
            .flatten()
            .unwrap_or(Value::Null),
        "UUID" => row
            .try_get::<Option<uuid::Uuid>, _>(idx)
            .ok()
            .flatten()
            .map(|u| Value::String(u.to_string()))
            .unwrap_or(Value::Null),
        "TIMESTAMP" => row
            .try_get::<Option<chrono::NaiveDateTime>, _>(idx)
            .ok()
            .flatten()
            .map(|d| Value::String(d.to_string()))
            .unwrap_or(Value::Null),
        "TIMESTAMPTZ" => row
            .try_get::<Option<chrono::DateTime<chrono::Utc>>, _>(idx)
            .ok()
            .flatten()
            .map(|d| Value::String(d.to_rfc3339()))
            .unwrap_or(Value::Null),
        "DATE" => row
            .try_get::<Option<chrono::NaiveDate>, _>(idx)
            .ok()
            .flatten()
            .map(|d| Value::String(d.to_string()))
            .unwrap_or(Value::Null),
        "TIME" => row
            .try_get::<Option<chrono::NaiveTime>, _>(idx)
            .ok()
            .flatten()
            .map(|d| Value::String(d.to_string()))
            .unwrap_or(Value::Null),
        "BYTEA" => row
            .try_get::<Option<Vec<u8>>, _>(idx)
            .ok()
            .flatten()
            .map(|bytes| Value::String(format!("0x{}", hex_encode(&bytes))))
            .unwrap_or(Value::Null),
        _ => {
            if let Ok(Some(s)) = row.try_get::<Option<String>, _>(idx) {
                Value::String(s)
            } else if let Ok(Some(v)) = row.try_get::<Option<i64>, _>(idx) {
                Value::from(v)
            } else if let Ok(Some(f)) = row.try_get::<Option<f64>, _>(idx) {
                serde_json::Number::from_f64(f).map(Value::Number).unwrap_or(Value::Null)
            } else {
                Value::Null
            }
        }
    }
}

pub async fn get_routine_definition(
    config: &ConnectionConfig,
    schema: &str,
    name: &str,
) -> Result<Option<String>, String> {
    let pool = get_pool(config).await?;

    // pg_get_functiondef reconstruye el CREATE OR REPLACE de la función o
    // procedimiento. Se consulta bajo demanda para no cargar todas las
    // definiciones al construir el árbol de esquemas.
    let sql = r#"
        SELECT pg_get_functiondef(p.oid)
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = $1 AND p.proname = $2
        LIMIT 1;
    "#;

    let row = sqlx::query(sql)
        .bind(schema)
        .bind(name)
        .fetch_optional(&pool)
        .await
        .map_err(|e| format!("Error consultando la definición de la rutina Postgres: {}", e))?;

    Ok(row.and_then(|row| row.try_get::<Option<String>, _>(0).ok().flatten()))
}

pub async fn get_schema(config: &ConnectionConfig) -> Result<Vec<SchemaInfo>, String> {
    let pool = get_pool(config).await?;

    let tables_sql = r#"
        SELECT 
            table_schema, 
            table_name, 
            (table_type = 'VIEW') AS is_view
        FROM information_schema.tables
        WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY table_schema, table_name;
    "#;

    let table_rows = sqlx::query(tables_sql)
        .fetch_all(&pool)
        .await
        .map_err(|e| format!("Error consultando tablas Postgres: {}", e))?;

    let columns_sql = r#"
        SELECT 
            c.table_schema, 
            c.table_name, 
            c.column_name, 
            c.data_type, 
            (c.is_nullable = 'YES') AS is_nullable,
            c.column_default,
            COALESCE(pk.is_pk, false) AS is_primary_key,
            (c.is_identity = 'YES') AS is_identity,
            (c.is_generated <> 'NEVER') AS is_computed
        FROM information_schema.columns c
        LEFT JOIN (
            SELECT 
                kcu.table_schema, 
                kcu.table_name, 
                kcu.column_name, 
                true AS is_pk
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu 
              ON tc.constraint_name = kcu.constraint_name
              AND tc.table_schema = kcu.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY'
        ) pk ON c.table_schema = pk.table_schema 
            AND c.table_name = pk.table_name 
            AND c.column_name = pk.column_name
        WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY c.table_schema, c.table_name, c.ordinal_position;
    "#;

    let column_rows = sqlx::query(columns_sql)
        .fetch_all(&pool)
        .await
        .map_err(|e| format!("Error consultando columnas Postgres: {}", e))?;

    let routines_sql = r#"
        SELECT 
            routine_schema, 
            routine_name, 
            routine_type
        FROM information_schema.routines
        WHERE routine_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY routine_schema, routine_name;
    "#;

    let routine_rows = sqlx::query(routines_sql)
        .fetch_all(&pool)
        .await
        .map_err(|e| format!("Error consultando rutinas Postgres: {}", e))?;

    // Consulta para obtener foreign keys
    let fk_sql = r#"
        SELECT 
            kcu.table_schema,
            kcu.table_name,
            kcu.column_name,
            ccu.table_schema AS referenced_table_schema,
            ccu.table_name AS referenced_table_name,
            ccu.column_name AS referenced_column_name
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY kcu.table_schema, kcu.table_name, kcu.column_name;
    "#;

    let fk_rows = sqlx::query(fk_sql)
        .fetch_all(&pool)
        .await
        .map_err(|e| format!("Error consultando foreign keys Postgres: {}", e))?;

    let mut columns_map: HashMap<(String, String), Vec<ColumnInfo>> = HashMap::new();
    for row in column_rows {
        let schema_name: String = row.try_get(0).unwrap_or_default();
        let table_name: String = row.try_get(1).unwrap_or_default();
        let col_name: String = row.try_get(2).unwrap_or_default();
        let data_type: String = row.try_get(3).unwrap_or_default();
        let is_nullable: bool = row.try_get(4).unwrap_or(true);
        let default_val: Option<String> = row.try_get(5).ok().flatten();
        let is_pk: bool = row.try_get(6).unwrap_or(false);
        let is_identity: bool = row.try_get(7).unwrap_or(false);
        let is_computed: bool = row.try_get(8).unwrap_or(false);

        columns_map
            .entry((schema_name, table_name))
            .or_default()
            .push(ColumnInfo {
                name: col_name,
                data_type,
                is_nullable,
                is_primary_key: is_pk,
                is_identity,
                is_computed,
                default_value: default_val,
            });
    }

    // Procesar foreign keys
    let mut fk_map: HashMap<(String, String), Vec<ForeignKeyInfo>> = HashMap::new();
    for row in fk_rows {
        let schema_name: String = row.try_get(0).unwrap_or_default();
        let table_name: String = row.try_get(1).unwrap_or_default();
        let col_name: String = row.try_get(2).unwrap_or_default();
        let ref_schema: String = row.try_get(3).unwrap_or_default();
        let ref_table: String = row.try_get(4).unwrap_or_default();
        let ref_col: String = row.try_get(5).unwrap_or_default();

        fk_map
            .entry((schema_name, table_name))
            .or_default()
            .push(ForeignKeyInfo {
                column_name: col_name,
                referenced_table_schema: ref_schema,
                referenced_table_name: ref_table,
                referenced_column_name: ref_col,
            });
    }

    let mut schema_map: HashMap<String, SchemaInfo> = HashMap::new();

    for row in table_rows {
        let schema_name: String = row.try_get(0).unwrap_or_default();
        let table_name: String = row.try_get(1).unwrap_or_default();
        let is_view: bool = row.try_get(2).unwrap_or(false);

        let cols = columns_map
            .remove(&(schema_name.clone(), table_name.clone()))
            .unwrap_or_default();

        let fks = fk_map
            .remove(&(schema_name.clone(), table_name.clone()))
            .unwrap_or_default();

        let schema_entry = schema_map
            .entry(schema_name.clone())
            .or_insert_with(|| SchemaInfo {
                name: schema_name,
                tables: Vec::new(),
                routines: Vec::new(),
            });

        schema_entry.tables.push(TableInfo {
            schema: schema_entry.name.clone(),
            name: table_name,
            is_view,
            columns: cols,
            foreign_keys: fks,
        });
    }

    for row in routine_rows {
        let schema_name: String = row.try_get(0).unwrap_or_default();
        let routine_name: String = row.try_get(1).unwrap_or_default();
        let routine_type: String = row.try_get(2).unwrap_or_default();

        let schema_entry = schema_map
            .entry(schema_name.clone())
            .or_insert_with(|| SchemaInfo {
                name: schema_name,
                tables: Vec::new(),
                routines: Vec::new(),
            });

        schema_entry.routines.push(RoutineInfo {
            schema: schema_entry.name.clone(),
            name: routine_name,
            routine_type,
            definition: None,
        });
    }

    let mut result: Vec<SchemaInfo> = schema_map.into_values().collect();
    result.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(result)
}


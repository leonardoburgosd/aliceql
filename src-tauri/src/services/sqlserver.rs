use std::collections::HashMap;
use std::time::Instant;
use tiberius::{AuthMethod, Client, ColumnData, Config, FromSql};
use tokio::net::TcpStream;
use tokio_util::compat::{Compat, TokioAsyncWriteCompatExt};
use serde_json::Value;

use crate::models::{ColumnInfo, ConnectionConfig, ForeignKeyInfo, QueryResult, RoutineInfo, SchemaInfo, TableInfo};

async fn create_client(config: &ConnectionConfig) -> Result<Client<Compat<TcpStream>>, String> {
    let mut tiberius_cfg = Config::new();
    tiberius_cfg.host(&config.host);
    tiberius_cfg.port(config.port);
    tiberius_cfg.authentication(AuthMethod::sql_server(&config.user, &config.password));
    if !config.database.trim().is_empty() {
        tiberius_cfg.database(&config.database);
    }
    if config.trust_server_certificate {
        tiberius_cfg.trust_cert();
    }

    let addr = tiberius_cfg.get_addr();
    let tcp = TcpStream::connect(addr)
        .await
        .map_err(|e| format!("Error conectando a {}:{}: {}", config.host, config.port, e))?;

    let _ = tcp.set_nodelay(true);
    let client = Client::connect(tiberius_cfg, tcp.compat_write())
        .await
        .map_err(|e| format!("Fallo de autenticación o conexión a SQL Server: {}", e))?;

    Ok(client)
}

pub async fn test_connection(config: &ConnectionConfig) -> Result<(), String> {
    let mut client = create_client(config).await?;
    let _ = client
        .simple_query("SELECT 1")
        .await
        .map_err(|e| format!("Error al ejecutar prueba de conexión: {}", e))?;
    Ok(())
}

pub async fn list_databases(config: &ConnectionConfig) -> Result<Vec<String>, String> {
    let mut client = create_client(config).await?;
    let stream = client
        .simple_query("SELECT name FROM sys.databases WHERE state = 0 ORDER BY name")
        .await
        .map_err(|e| format!("Error obteniendo lista de bases de datos: {}", e))?;

    let rows = stream.into_first_result().await.map_err(|e| e.to_string())?;
    let mut dbs = Vec::new();
    for row in rows {
        if let Some(name) = row.get::<&str, _>(0) {
            dbs.push(name.to_string());
        }
    }
    Ok(dbs)
}

fn column_data_to_json(col: &ColumnData) -> Value {
    match col {
        ColumnData::U8(val) => val.map(|v| Value::from(v as u64)).unwrap_or(Value::Null),
        ColumnData::I16(val) => val.map(|v| Value::from(v as i64)).unwrap_or(Value::Null),
        ColumnData::I32(val) => val.map(|v| Value::from(v as i64)).unwrap_or(Value::Null),
        ColumnData::I64(val) => val.map(Value::from).unwrap_or(Value::Null),
        ColumnData::F32(val) => val
            .and_then(|v| serde_json::Number::from_f64(v as f64))
            .map(Value::Number)
            .unwrap_or(Value::Null),
        ColumnData::F64(val) => val
            .and_then(serde_json::Number::from_f64)
            .map(Value::Number)
            .unwrap_or(Value::Null),
        ColumnData::Bit(val) => val.map(Value::Bool).unwrap_or(Value::Null),
        ColumnData::String(val) => val
            .as_ref()
            .map(|s| Value::String(s.to_string()))
            .unwrap_or(Value::Null),
        ColumnData::Guid(val) => val
            .map(|g| Value::String(g.to_string()))
            .unwrap_or(Value::Null),
        ColumnData::Binary(val) => val
            .as_ref()
            .map(|b| Value::String(format!("0x{}", hex_encode(b))))
            .unwrap_or(Value::Null),
        ColumnData::Numeric(val) => val
            .map(|n| Value::String(n.to_string()))
            .unwrap_or(Value::Null),
        ColumnData::DateTime(val) => val
            .and_then(|d| {
                chrono::NaiveDateTime::from_sql(&ColumnData::DateTime(Some(d)))
                    .ok()
                    .flatten()
            })
            .map(|d| Value::String(d.format("%Y-%m-%dT%H:%M:%S%.f").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::SmallDateTime(val) => val
            .and_then(|d| {
                chrono::NaiveDateTime::from_sql(&ColumnData::SmallDateTime(Some(d)))
                    .ok()
                    .flatten()
            })
            .map(|d| Value::String(d.format("%Y-%m-%dT%H:%M:%S%.f").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::Time(val) => val
            .and_then(|t| {
                chrono::NaiveTime::from_sql(&ColumnData::Time(Some(t)))
                    .ok()
                    .flatten()
            })
            .map(|t| Value::String(t.format("%H:%M:%S%.f").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::Date(val) => val
            .and_then(|d| {
                chrono::NaiveDate::from_sql(&ColumnData::Date(Some(d)))
                    .ok()
                    .flatten()
            })
            .map(|d| Value::String(d.format("%Y-%m-%d").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::DateTime2(val) => val
            .and_then(|d| {
                chrono::NaiveDateTime::from_sql(&ColumnData::DateTime2(Some(d)))
                    .ok()
                    .flatten()
            })
            .map(|d| Value::String(d.format("%Y-%m-%dT%H:%M:%S%.f").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::DateTimeOffset(val) => val
            .and_then(|d| {
                chrono::DateTime::<chrono::FixedOffset>::from_sql(&ColumnData::DateTimeOffset(
                    Some(d),
                ))
                .ok()
                .flatten()
            })
            .map(|d| Value::String(d.format("%Y-%m-%dT%H:%M:%S%.f%:z").to_string()))
            .unwrap_or(Value::Null),
        ColumnData::Xml(val) => val
            .as_ref()
            .map(|x| Value::String(x.to_string()))
            .unwrap_or(Value::Null),
    }
}

fn hex_encode(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

pub async fn execute_query(config: &ConnectionConfig, sql: &str) -> Result<QueryResult, String> {
    let start_time = Instant::now();
    let mut client = create_client(config).await?;

    let stream = client
        .simple_query(sql)
        .await
        .map_err(|e| format!("Error en la consulta SQL Server: {}", e))?;

    let mut columns: Vec<String> = Vec::new();
    let mut rows: Vec<Vec<Value>> = Vec::new();
    let mut rows_affected: u64 = 0;

    let items = stream.into_results().await.map_err(|e| format!("Error procesando resultados: {}", e))?;

    if let Some(first_set) = items.into_iter().next() {
        for row in first_set {
            if columns.is_empty() {
                columns = row.columns().iter().map(|c| c.name().to_string()).collect();
            }
            let mut row_values = Vec::new();
            for col_data in row.into_iter() {
                row_values.push(column_data_to_json(&col_data));
            }
            rows.push(row_values);
            rows_affected += 1;
        }
    }

    let elapsed = start_time.elapsed().as_millis() as u64;

    Ok(QueryResult {
        columns,
        rows,
        rows_affected,
        execution_time_ms: elapsed,
    })
}

pub async fn get_routine_definition(
    config: &ConnectionConfig,
    schema: &str,
    name: &str,
) -> Result<Option<String>, String> {
    let mut client = create_client(config).await?;

    // Se consulta bajo demanda para no cargar definiciones (posiblemente
    // grandes) al construir el árbol de esquemas.
    let sql = r#"
        SELECT m.definition
        FROM sys.objects o
        JOIN sys.schemas s ON o.schema_id = s.schema_id
        JOIN sys.sql_modules m ON m.object_id = o.object_id
        WHERE s.name = @P1 AND o.name = @P2;
    "#;

    let rows = client
        .query(sql, &[&schema, &name])
        .await
        .map_err(|e| format!("Error consultando la definición de la rutina: {}", e))?
        .into_first_result()
        .await
        .map_err(|e| format!("Error procesando la definición de la rutina: {}", e))?;

    Ok(rows.into_iter().next().and_then(|row| {
        row.get::<&str, _>(0)
            .map(|definition| definition.to_string())
    }))
}

pub async fn get_schema(config: &ConnectionConfig) -> Result<Vec<SchemaInfo>, String> {
    let mut client = create_client(config).await?;

    let tables_sql = r#"
        SELECT 
            s.name AS schema_name,
            t.name AS table_name,
            CASE WHEN t.type = 'V' THEN 1 ELSE 0 END AS is_view
        FROM sys.objects t
        JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE t.type IN ('U', 'V') AND t.is_ms_shipped = 0
        ORDER BY s.name, t.name;
    "#;

    let table_rows = client
        .simple_query(tables_sql)
        .await
        .map_err(|e| format!("Error consultando tablas: {}", e))?
        .into_first_result()
        .await
        .map_err(|e| e.to_string())?;

    let columns_sql = r#"
        SELECT 
            s.name AS schema_name,
            t.name AS table_name,
            c.name AS column_name,
            tp.name AS data_type,
            c.is_nullable,
            ISNULL(pk.is_primary_key, 0) AS is_primary_key,
            object_definition(c.default_object_id) AS default_value,
            c.is_identity,
            c.is_computed
        FROM sys.columns c
        JOIN sys.objects t ON c.object_id = t.object_id
        JOIN sys.schemas s ON t.schema_id = s.schema_id
        JOIN sys.types tp ON c.user_type_id = tp.user_type_id
        LEFT JOIN (
            SELECT ic.object_id, ic.column_id, 1 AS is_primary_key
            FROM sys.index_columns ic
            JOIN sys.indexes i ON ic.object_id = i.object_id AND ic.index_id = i.index_id
            WHERE i.is_primary_key = 1
        ) pk ON c.object_id = pk.object_id AND c.column_id = pk.column_id
        WHERE t.type IN ('U', 'V') AND t.is_ms_shipped = 0
        ORDER BY s.name, t.name, c.column_id;
    "#;

    let column_rows = client
        .simple_query(columns_sql)
        .await
        .map_err(|e| format!("Error consultando columnas: {}", e))?
        .into_first_result()
        .await
        .map_err(|e| e.to_string())?;

    let routines_sql = r#"
        SELECT 
            s.name AS schema_name,
            o.name AS routine_name,
            o.type_desc AS routine_type
        FROM sys.objects o
        JOIN sys.schemas s ON o.schema_id = s.schema_id
        WHERE o.type IN ('P', 'FN', 'IF', 'TF') AND o.is_ms_shipped = 0
        ORDER BY s.name, o.name;
    "#;

    let routine_rows = client
        .simple_query(routines_sql)
        .await
        .map_err(|e| format!("Error consultando rutinas: {}", e))?
        .into_first_result()
        .await
        .map_err(|e| e.to_string())?;

    // Consulta para obtener foreign keys
    let fk_sql = r#"
        SELECT 
            s.name AS schema_name,
            t.name AS table_name,
            c.name AS column_name,
            rs.name AS referenced_schema_name,
            rt.name AS referenced_table_name,
            rc.name AS referenced_column_name
        FROM sys.foreign_key_columns fkc
        JOIN sys.objects fk ON fkc.constraint_object_id = fk.object_id
        JOIN sys.tables t ON fkc.parent_object_id = t.object_id
        JOIN sys.schemas s ON t.schema_id = s.schema_id
        JOIN sys.columns c ON fkc.parent_object_id = c.object_id AND fkc.parent_column_id = c.column_id
        JOIN sys.tables rt ON fkc.referenced_object_id = rt.object_id
        JOIN sys.schemas rs ON rt.schema_id = rs.schema_id
        JOIN sys.columns rc ON fkc.referenced_object_id = rc.object_id AND fkc.referenced_column_id = rc.column_id
        WHERE t.is_ms_shipped = 0
        ORDER BY s.name, t.name, c.name;
    "#;

    let fk_rows = client
        .simple_query(fk_sql)
        .await
        .map_err(|e| format!("Error consultando foreign keys: {}", e))?
        .into_first_result()
        .await
        .map_err(|e| e.to_string())?;

    let mut columns_map: HashMap<(String, String), Vec<ColumnInfo>> = HashMap::new();
    for row in column_rows {
        let schema_name = row.get::<&str, _>(0).unwrap_or("").to_string();
        let table_name = row.get::<&str, _>(1).unwrap_or("").to_string();
        let col_name = row.get::<&str, _>(2).unwrap_or("").to_string();
        let data_type = row.get::<&str, _>(3).unwrap_or("").to_string();
        let is_nullable = row.get::<bool, _>(4).unwrap_or(true);
        let is_pk = row.get::<i32, _>(5).unwrap_or(0) == 1;
        let def_val = row.get::<&str, _>(6).map(|s| s.to_string());
        let is_identity = row.get::<bool, _>(7).unwrap_or(false);
        let is_computed = row.get::<bool, _>(8).unwrap_or(false);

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
                default_value: def_val,
            });
    }

    // Procesar foreign keys
    let mut fk_map: HashMap<(String, String), Vec<ForeignKeyInfo>> = HashMap::new();
    for row in fk_rows {
        let schema_name = row.get::<&str, _>(0).unwrap_or("").to_string();
        let table_name = row.get::<&str, _>(1).unwrap_or("").to_string();
        let col_name = row.get::<&str, _>(2).unwrap_or("").to_string();
        let ref_schema = row.get::<&str, _>(3).unwrap_or("").to_string();
        let ref_table = row.get::<&str, _>(4).unwrap_or("").to_string();
        let ref_col = row.get::<&str, _>(5).unwrap_or("").to_string();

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
        let schema_name = row.get::<&str, _>(0).unwrap_or("").to_string();
        let table_name = row.get::<&str, _>(1).unwrap_or("").to_string();
        let is_view = row.get::<i32, _>(2).unwrap_or(0) == 1;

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
        let schema_name = row.get::<&str, _>(0).unwrap_or("").to_string();
        let routine_name = row.get::<&str, _>(1).unwrap_or("").to_string();
        let routine_type = row.get::<&str, _>(2).unwrap_or("").to_string();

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


pub mod models;
pub mod services;
pub mod commands;
pub mod errors;
pub mod mcp;

use std::sync::Arc;

use commands::{
    execute_query, get_routine_definition, get_schema, list_databases, mcp_audit_log, mcp_bootstrap,
    mcp_clear_audit, mcp_create_token, mcp_delete_token, mcp_get_settings, mcp_save_settings,
    mcp_start, mcp_status, mcp_stop, mcp_sync_connections, mcp_update_token, read_sql_file,
    test_connection, write_sql_file,
};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let state = Arc::new(mcp::McpState::load(app.handle()));
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            test_connection,
            list_databases,
            get_schema,
            execute_query,
            get_routine_definition,
            read_sql_file,
            write_sql_file,
            mcp_status,
            mcp_get_settings,
            mcp_bootstrap,
            mcp_sync_connections,
            mcp_start,
            mcp_stop,
            mcp_save_settings,
            mcp_create_token,
            mcp_update_token,
            mcp_delete_token,
            mcp_audit_log,
            mcp_clear_audit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

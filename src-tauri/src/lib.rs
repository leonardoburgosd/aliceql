pub mod models;
pub mod services;
pub mod commands;
pub mod errors;

use commands::{
    execute_query, get_routine_definition, get_schema, list_databases, read_sql_file,
    test_connection, write_sql_file,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            test_connection,
            list_databases,
            get_schema,
            execute_query,
            get_routine_definition,
            read_sql_file,
            write_sql_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

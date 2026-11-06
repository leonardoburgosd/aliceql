use std::path::{Path, PathBuf};

use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct SqlFilePayload {
    pub path: String,
    pub name: String,
    pub content: String,
}

fn has_sql_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| extension.eq_ignore_ascii_case("sql"))
        .unwrap_or(false)
}

fn with_sql_extension(path: PathBuf) -> PathBuf {
    if has_sql_extension(&path) {
        path
    } else {
        path.with_extension("sql")
    }
}

#[tauri::command]
pub fn read_sql_file(path: String) -> Result<SqlFilePayload, String> {
    let path = PathBuf::from(path);

    if !has_sql_extension(&path) {
        return Err("Solo se permiten archivos con extensión .sql.".to_string());
    }

    let content =
        std::fs::read_to_string(&path).map_err(|err| format!("No se pudo leer el archivo: {err}"))?;
    let content = content
        .strip_prefix('\u{feff}')
        .map(str::to_string)
        .unwrap_or(content);

    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("consulta.sql")
        .to_string();

    Ok(SqlFilePayload {
        path: path.to_string_lossy().into_owned(),
        name,
        content,
    })
}

#[tauri::command]
pub fn write_sql_file(path: String, content: String) -> Result<String, String> {
    let path = with_sql_extension(PathBuf::from(path));

    std::fs::write(&path, content.as_bytes())
        .map_err(|err| format!("No se pudo guardar el archivo: {err}"))?;

    Ok(path.to_string_lossy().into_owned())
}

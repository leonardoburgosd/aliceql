use std::sync::Arc;

use tauri::State;
use uuid::Uuid;

use crate::mcp::{
    config::{
        hash_token, now_secs, McpAuditEntry, McpCreatedToken, McpSettingsInput, McpSettingsView,
        McpState, McpStatus, McpToken, McpTokenView,
    },
    server,
};
use crate::models::ConnectionConfig;

#[tauri::command]
pub async fn mcp_status(state: State<'_, Arc<McpState>>) -> Result<McpStatus, String> {
    Ok(state.status().await)
}

#[tauri::command]
pub async fn mcp_get_settings(
    state: State<'_, Arc<McpState>>,
) -> Result<McpSettingsView, String> {
    let config = state.config.read().await;
    Ok(McpSettingsView::from(&*config))
}

/// Sincroniza las conexiones de la app con el servidor MCP.
#[tauri::command]
pub async fn mcp_sync_connections(
    state: State<'_, Arc<McpState>>,
    connections: Vec<ConnectionConfig>,
) -> Result<McpStatus, String> {
    *state.connections.write().await = connections;
    Ok(state.status().await)
}

/// Arranca el servidor si la configuración lo indica. Se llama al iniciar la app.
#[tauri::command]
pub async fn mcp_bootstrap(
    state: State<'_, Arc<McpState>>,
    connections: Vec<ConnectionConfig>,
) -> Result<McpStatus, String> {
    *state.connections.write().await = connections;

    let (enabled, host, port) = {
        let config = state.config.read().await;
        (config.enabled, config.host.clone(), config.port)
    };

    if enabled && state.runtime.lock().await.started_at.is_none() {
        if let Err(error) = server::spawn(state.inner().clone(), host, port).await {
            let mut runtime = state.runtime.lock().await;
            runtime.last_error = Some(error);
        }
    }

    Ok(state.status().await)
}

#[tauri::command]
pub async fn mcp_start(
    state: State<'_, Arc<McpState>>,
    connections: Vec<ConnectionConfig>,
) -> Result<McpStatus, String> {
    *state.connections.write().await = connections;

    let (host, port) = {
        let mut config = state.config.write().await;
        config.enabled = true;
        (config.host.clone(), config.port)
    };
    state.persist().await?;

    if state.runtime.lock().await.started_at.is_none() {
        server::spawn(state.inner().clone(), host, port).await?;
    }

    Ok(state.status().await)
}

#[tauri::command]
pub async fn mcp_stop(state: State<'_, Arc<McpState>>) -> Result<McpStatus, String> {
    server::stop(&state).await;
    {
        let mut config = state.config.write().await;
        config.enabled = false;
    }
    state.persist().await?;
    Ok(state.status().await)
}

#[tauri::command]
pub async fn mcp_save_settings(
    state: State<'_, Arc<McpState>>,
    settings: McpSettingsInput,
    connections: Vec<ConnectionConfig>,
) -> Result<McpStatus, String> {
    let host = settings.host.trim().to_string();

    if host.is_empty() {
        return Err("El host del servidor MCP no puede estar vacío.".to_string());
    }

    if settings.port == 0 {
        return Err("El puerto del servidor MCP debe ser mayor que 0.".to_string());
    }

    let (previous_host, previous_port) = {
        let config = state.config.read().await;
        (config.host.clone(), config.port)
    };
    let was_running = state.runtime.lock().await.started_at.is_some();

    {
        let mut config = state.config.write().await;
        config.enabled = settings.enabled;
        config.host = host.clone();
        config.port = settings.port;
        config.require_auth = settings.require_auth;
    }
    *state.connections.write().await = connections;
    state.persist().await?;

    let address_changed = previous_host != host || previous_port != settings.port;

    if was_running && (!settings.enabled || address_changed) {
        server::stop(&state).await;
        if settings.enabled && address_changed {
            tokio::time::sleep(std::time::Duration::from_millis(150)).await;
        }
    }

    let is_running = state.runtime.lock().await.started_at.is_some();

    if settings.enabled && !is_running {
        if let Err(error) = server::spawn(state.inner().clone(), host, settings.port).await {
            // Se conserva la configuración para que el usuario pueda corregir el puerto.
            state.runtime.lock().await.last_error = Some(error);
        }
    }

    Ok(state.status().await)
}

#[tauri::command]
pub async fn mcp_create_token(
    state: State<'_, Arc<McpState>>,
    name: String,
    allow_write: bool,
    connection_ids: Vec<String>,
) -> Result<McpCreatedToken, String> {
    let name = name.trim().to_string();

    if name.is_empty() {
        return Err("El nombre del token no puede estar vacío.".to_string());
    }

    // 256 bits de entropía; se muestra una única vez al usuario.
    let raw_token = format!(
        "aliceql_{}{}",
        Uuid::new_v4().simple(),
        Uuid::new_v4().simple()
    );

    let token = McpToken {
        id: Uuid::new_v4().to_string(),
        name,
        token_hash: hash_token(&raw_token),
        enabled: true,
        allow_write,
        connection_ids,
        created_at: now_secs(),
        last_used_at: None,
        request_count: 0,
    };
    let view = McpTokenView::from(&token);

    state.config.write().await.tokens.push(token);
    state.persist().await?;

    Ok(McpCreatedToken {
        token: raw_token,
        view,
    })
}

#[tauri::command]
pub async fn mcp_update_token(
    state: State<'_, Arc<McpState>>,
    id: String,
    name: Option<String>,
    enabled: Option<bool>,
    allow_write: Option<bool>,
    connection_ids: Option<Vec<String>>,
) -> Result<McpTokenView, String> {
    let view = {
        let mut config = state.config.write().await;
        let token = config
            .tokens
            .iter_mut()
            .find(|token| token.id == id)
            .ok_or_else(|| "No existe el token indicado.".to_string())?;

        if let Some(name) = name {
            let name = name.trim().to_string();
            if name.is_empty() {
                return Err("El nombre del token no puede estar vacío.".to_string());
            }
            token.name = name;
        }
        if let Some(enabled) = enabled {
            token.enabled = enabled;
        }
        if let Some(allow_write) = allow_write {
            token.allow_write = allow_write;
        }
        if let Some(connection_ids) = connection_ids {
            token.connection_ids = connection_ids;
        }

        McpTokenView::from(&*token)
    };

    state.persist().await?;
    Ok(view)
}

#[tauri::command]
pub async fn mcp_delete_token(
    state: State<'_, Arc<McpState>>,
    id: String,
) -> Result<(), String> {
    {
        let mut config = state.config.write().await;
        let before = config.tokens.len();
        config.tokens.retain(|token| token.id != id);
        if config.tokens.len() == before {
            return Err("No existe el token indicado.".to_string());
        }
    }
    state.persist().await
}

#[tauri::command]
pub async fn mcp_audit_log(
    state: State<'_, Arc<McpState>>,
    limit: Option<usize>,
) -> Result<Vec<McpAuditEntry>, String> {
    let limit = limit.unwrap_or(50).clamp(1, 250);
    let audit = state.audit.read().await;
    Ok(audit.iter().rev().take(limit).cloned().collect())
}

#[tauri::command]
pub async fn mcp_clear_audit(state: State<'_, Arc<McpState>>) -> Result<(), String> {
    state.audit.write().await.clear();
    Ok(())
}

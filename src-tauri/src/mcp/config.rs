use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;
use tokio::sync::{oneshot, Mutex, RwLock};

use crate::models::ConnectionConfig;

const DEFAULT_HOST: &str = "127.0.0.1";
const DEFAULT_PORT: u16 = 8765;
const MAX_AUDIT_ENTRIES: usize = 250;

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or_default()
}

pub fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    hex::encode(hasher.finalize())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpToken {
    pub id: String,
    pub name: String,
    pub token_hash: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub allow_write: bool,
    /// Lista vacía = acceso a todas las conexiones.
    #[serde(default)]
    pub connection_ids: Vec<String>,
    #[serde(default)]
    pub created_at: u64,
    #[serde(default)]
    pub last_used_at: Option<u64>,
    #[serde(default)]
    pub request_count: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpTokenView {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    pub allow_write: bool,
    pub connection_ids: Vec<String>,
    pub created_at: u64,
    pub last_used_at: Option<u64>,
    pub request_count: u64,
}

impl From<&McpToken> for McpTokenView {
    fn from(token: &McpToken) -> Self {
        Self {
            id: token.id.clone(),
            name: token.name.clone(),
            enabled: token.enabled,
            allow_write: token.allow_write,
            connection_ids: token.connection_ids.clone(),
            created_at: token.created_at,
            last_used_at: token.last_used_at,
            request_count: token.request_count,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpCreatedToken {
    pub token: String,
    pub view: McpTokenView,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default = "default_host")]
    pub host: String,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(default = "default_true")]
    pub require_auth: bool,
    #[serde(default)]
    pub tokens: Vec<McpToken>,
}

impl Default for McpConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            host: default_host(),
            port: default_port(),
            require_auth: true,
            tokens: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpSettingsInput {
    pub enabled: bool,
    pub host: String,
    pub port: u16,
    pub require_auth: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpSettingsView {
    pub enabled: bool,
    pub host: String,
    pub port: u16,
    pub require_auth: bool,
    pub tokens: Vec<McpTokenView>,
}

impl From<&McpConfig> for McpSettingsView {
    fn from(config: &McpConfig) -> Self {
        Self {
            enabled: config.enabled,
            host: config.host.clone(),
            port: config.port,
            require_auth: config.require_auth,
            tokens: config.tokens.iter().map(McpTokenView::from).collect(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStatus {
    pub running: bool,
    pub endpoint: String,
    pub host: String,
    pub port: u16,
    pub started_at: Option<u64>,
    pub request_count: u64,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpAuditEntry {
    pub at: u64,
    pub token_name: String,
    pub tool: String,
    pub connection_id: Option<String>,
    pub success: bool,
    pub duration_ms: u64,
    pub error: Option<String>,
}

#[derive(Default)]
pub struct Runtime {
    pub shutdown: Option<oneshot::Sender<()>>,
    pub host: String,
    pub port: u16,
    pub started_at: Option<u64>,
    pub request_count: u64,
    pub last_error: Option<String>,
}

pub struct McpState {
    pub config: RwLock<McpConfig>,
    pub connections: RwLock<Vec<ConnectionConfig>>,
    pub runtime: Mutex<Runtime>,
    pub audit: RwLock<VecDeque<McpAuditEntry>>,
    config_path: PathBuf,
}

impl McpState {
    pub fn load(app: &tauri::AppHandle) -> Self {
        let dir = app
            .path()
            .app_config_dir()
            .unwrap_or_else(|_| std::env::temp_dir());
        let _ = std::fs::create_dir_all(&dir);
        let config_path = dir.join("mcp-server.json");

        let config = std::fs::read_to_string(&config_path)
            .ok()
            .and_then(|raw| {
                serde_json::from_str::<McpConfig>(raw.trim_start_matches('\u{feff}')).ok()
            })
            .unwrap_or_default();

        Self {
            config: RwLock::new(config),
            connections: RwLock::new(Vec::new()),
            runtime: Mutex::new(Runtime::default()),
            audit: RwLock::new(VecDeque::new()),
            config_path,
        }
    }

    pub async fn persist(&self) -> Result<(), String> {
        let config = self.config.read().await.clone();
        let raw = serde_json::to_string_pretty(&config)
            .map_err(|e| format!("No se pudo serializar la configuración MCP: {e}"))?;
        tokio::fs::write(&self.config_path, raw)
            .await
            .map_err(|e| format!("No se pudo guardar la configuración MCP: {e}"))
    }

    pub async fn status(&self) -> McpStatus {
        let config = self.config.read().await;
        let runtime = self.runtime.lock().await;
        let running = runtime.started_at.is_some();
        let host = if running {
            runtime.host.clone()
        } else {
            config.host.clone()
        };
        let port = if running {
            runtime.port
        } else {
            config.port
        };

        McpStatus {
            running,
            endpoint: format!("http://{host}:{port}/mcp"),
            host,
            port,
            started_at: runtime.started_at,
            request_count: runtime.request_count,
            error: runtime.last_error.clone(),
        }
    }

    pub async fn push_audit(&self, entry: McpAuditEntry) {
        let mut audit = self.audit.write().await;
        if audit.len() >= MAX_AUDIT_ENTRIES {
            audit.pop_front();
        }
        audit.push_back(entry);
    }

    pub async fn touch_token(&self, token_id: &str) {
        let mut config = self.config.write().await;
        if let Some(token) = config.tokens.iter_mut().find(|t| t.id == token_id) {
            token.last_used_at = Some(now_secs());
            token.request_count = token.request_count.saturating_add(1);
        }
    }
}

pub fn state_arc(app: &tauri::AppHandle) -> Arc<McpState> {
    Arc::new(McpState::load(app))
}

fn default_true() -> bool {
    true
}

fn default_host() -> String {
    DEFAULT_HOST.to_string()
}

fn default_port() -> u16 {
    DEFAULT_PORT
}

use axum::{
    body::Bytes,
    extract::State,
    http::{HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::Instant;
use tower_http::cors::CorsLayer;

use super::config::{hash_token, now_secs, McpAuditEntry, McpState};
use super::tools;

const SERVER_NAME: &str = "aliceql";
const DEFAULT_PROTOCOL_VERSION: &str = "2025-06-18";

#[derive(Debug, Clone)]
pub struct AuthContext {
    pub token_id: Option<String>,
    pub token_name: String,
    pub allow_write: bool,
    pub connection_ids: Vec<String>,
}

/// Arranca el servidor HTTP de MCP y guarda el handle de apagado en el estado.
pub async fn spawn(state: Arc<McpState>, host: String, port: u16) -> Result<(), String> {
    let listener = tokio::net::TcpListener::bind((host.as_str(), port))
        .await
        .map_err(|error| format!("No se pudo iniciar el servidor MCP en {host}:{port}: {error}"))?;

    let actual_port = listener
        .local_addr()
        .map(|address| address.port())
        .unwrap_or(port);

    let (shutdown_tx, shutdown_rx) = tokio::sync::oneshot::channel::<()>();

    let app = Router::new()
        .route(
            "/mcp",
            post(handle_mcp)
                .get(handle_mcp_get)
                .delete(handle_mcp_delete),
        )
        .route("/health", get(health))
        .layer(CorsLayer::permissive())
        .with_state(state.clone());

    tokio::spawn(async move {
        let _ = axum::serve(listener, app)
            .with_graceful_shutdown(async {
                let _ = shutdown_rx.await;
            })
            .await;
    });

    let mut runtime = state.runtime.lock().await;
    runtime.shutdown = Some(shutdown_tx);
    runtime.host = host;
    runtime.port = actual_port;
    runtime.started_at = Some(now_secs());
    runtime.request_count = 0;
    runtime.last_error = None;

    Ok(())
}

pub async fn stop(state: &McpState) {
    let mut runtime = state.runtime.lock().await;
    if let Some(shutdown) = runtime.shutdown.take() {
        let _ = shutdown.send(());
    }
    runtime.started_at = None;
}

async fn health() -> Json<Value> {
    Json(json!({
        "status": "ok",
        "server": SERVER_NAME,
        "transport": "streamable-http",
        "endpoint": "/mcp"
    }))
}

async fn handle_mcp_get() -> Response {
    method_not_allowed()
}

async fn handle_mcp_delete() -> Response {
    Json(json!({ "ok": true })).into_response()
}

fn method_not_allowed() -> Response {
    let mut response = (
        StatusCode::METHOD_NOT_ALLOWED,
        Json(json!({
            "jsonrpc": "2.0",
            "id": null,
            "error": {
                "code": -32000,
                "message": "Usa POST /mcp con JSON-RPC 2.0 (Streamable HTTP)."
            }
        })),
    )
        .into_response();
    response
        .headers_mut()
        .insert("allow", HeaderValue::from_static("POST, DELETE"));
    response
}

async fn handle_mcp(
    State(state): State<Arc<McpState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let auth = match authenticate(&state, &headers).await {
        Ok(auth) => auth,
        Err(message) => return unauthorized(&message),
    };

    {
        let mut runtime = state.runtime.lock().await;
        runtime.request_count = runtime.request_count.saturating_add(1);
    }

    if let Some(token_id) = auth.token_id.clone() {
        state.touch_token(&token_id).await;
    }

    let payload: Value = match serde_json::from_slice(&body) {
        Ok(payload) => payload,
        Err(error) => {
            return json_response(
                StatusCode::BAD_REQUEST,
                json!({
                    "jsonrpc": "2.0",
                    "id": null,
                    "error": { "code": -32700, "message": format!("JSON inválido: {error}") }
                }),
            )
        }
    };

    if let Some(batch) = payload.as_array() {
        let mut responses = Vec::new();
        for item in batch {
            if let Some(response) = dispatch(&state, &auth, item.clone()).await {
                responses.push(response);
            }
        }

        if responses.is_empty() {
            return StatusCode::ACCEPTED.into_response();
        }

        return json_response(StatusCode::OK, Value::Array(responses));
    }

    match dispatch(&state, &auth, payload).await {
        Some(response) => json_response(StatusCode::OK, response),
        None => StatusCode::ACCEPTED.into_response(),
    }
}

async fn dispatch(state: &Arc<McpState>, auth: &AuthContext, payload: Value) -> Option<Value> {
    let id = payload.get("id").cloned().unwrap_or(Value::Null);
    let method = payload
        .get("method")
        .and_then(|value| value.as_str())
        .unwrap_or("");

    if method.is_empty() {
        return Some(error_response(id, -32600, "Solicitud JSON-RPC inválida"));
    }

    // Las notificaciones no llevan respuesta.
    if method.starts_with("notifications/") || method == "initialized" {
        return None;
    }

    let result: Result<Value, (i64, String)> = match method {
        "initialize" => Ok(initialize_result(&payload)),
        "ping" => Ok(json!({})),
        "tools/list" => Ok(json!({ "tools": tools::definitions() })),
        "tools/call" => Ok(call_tool(state, auth, &payload).await),
        "resources/list" => Ok(json!({ "resources": [] })),
        "prompts/list" => Ok(json!({ "prompts": [] })),
        other => Err((-32601, format!("Método no soportado: {other}"))),
    };

    Some(match result {
        Ok(value) => json!({ "jsonrpc": "2.0", "id": id, "result": value }),
        Err((code, message)) => error_response(id, code, &message),
    })
}

async fn call_tool(state: &Arc<McpState>, auth: &AuthContext, payload: &Value) -> Value {
    let params = payload.get("params").cloned().unwrap_or_else(|| json!({}));
    let name = params
        .get("name")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .to_string();
    let arguments = params
        .get("arguments")
        .cloned()
        .unwrap_or_else(|| json!({}));

    let connection_id = arguments
        .get("connectionId")
        .and_then(|value| value.as_str())
        .map(|value| value.to_string());

    let started = Instant::now();
    let outcome = tools::call(state, auth, &name, arguments).await;
    let duration_ms = started.elapsed().as_millis() as u64;
    let success = outcome.is_ok();
    let error_message = outcome.as_ref().err().cloned();

    state
        .push_audit(McpAuditEntry {
            at: now_secs(),
            token_name: auth.token_name.clone(),
            tool: if name.is_empty() {
                "desconocida".to_string()
            } else {
                name.clone()
            },
            connection_id,
            success,
            duration_ms,
            error: error_message.clone(),
        })
        .await;

    match outcome {
        Ok(value) => json!({
            "content": [{
                "type": "text",
                "text": serde_json::to_string_pretty(&value).unwrap_or_default()
            }],
            "structuredContent": value,
            "isError": false
        }),
        Err(message) => json!({
            "content": [{ "type": "text", "text": message }],
            "isError": true
        }),
    }
}

fn initialize_result(payload: &Value) -> Value {
    let requested_version = payload
        .get("params")
        .and_then(|params| params.get("protocolVersion"))
        .and_then(|value| value.as_str())
        .unwrap_or(DEFAULT_PROTOCOL_VERSION);

    json!({
        "protocolVersion": requested_version,
        "capabilities": {
            "tools": { "listChanged": false }
        },
        "serverInfo": {
            "name": SERVER_NAME,
            "version": env!("CARGO_PKG_VERSION")
        },
        "instructions": "Servidor MCP de AliceQL. Usa list_connections para descubrir las conexiones disponibles y luego list_tables, get_schema, describe_table o execute_query según necesites. Respeta los permisos del token: los tokens de solo lectura no pueden ejecutar escrituras."
    })
}

async fn authenticate(state: &McpState, headers: &HeaderMap) -> Result<AuthContext, String> {
    let require_auth = state.config.read().await.require_auth;

    if !require_auth {
        return Ok(AuthContext {
            token_id: None,
            token_name: "anónimo".to_string(),
            allow_write: false,
            connection_ids: Vec::new(),
        });
    }

    let raw_token = headers
        .get("authorization")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| {
            value
                .strip_prefix("Bearer ")
                .or_else(|| value.strip_prefix("bearer "))
        })
        .or_else(|| headers.get("x-api-key").and_then(|value| value.to_str().ok()))
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .ok_or_else(|| {
            "Falta el token de acceso. Envía 'Authorization: Bearer <token>'.".to_string()
        })?;

    let hash = hash_token(&raw_token);
    let config = state.config.read().await;
    let token = config
        .tokens
        .iter()
        .find(|token| token.enabled && token.token_hash == hash)
        .ok_or_else(|| "Token inválido o deshabilitado.".to_string())?;

    Ok(AuthContext {
        token_id: Some(token.id.clone()),
        token_name: token.name.clone(),
        allow_write: token.allow_write,
        connection_ids: token.connection_ids.clone(),
    })
}

fn json_response(status: StatusCode, value: Value) -> Response {
    (status, Json(value)).into_response()
}

fn error_response(id: Value, code: i64, message: &str) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": { "code": code, "message": message }
    })
}

fn unauthorized(message: &str) -> Response {
    let mut response = (
        StatusCode::UNAUTHORIZED,
        Json(json!({
            "jsonrpc": "2.0",
            "id": null,
            "error": { "code": -32001, "message": message }
        })),
    )
        .into_response();
    response
        .headers_mut()
        .insert("www-authenticate", HeaderValue::from_static("Bearer"));
    response
}

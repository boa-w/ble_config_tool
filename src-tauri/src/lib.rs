mod ble_manager;
mod logger;
mod models;
mod utils;

use ble_manager::BleManager;
use logger::AppLogger;
use models::{BleDevice, BleService, BleWriteMode, LogEntry, PayloadEncoding};
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

struct AppState {
    ble: Arc<BleManager>,
    logger: Arc<AppLogger>,
}

#[tauri::command]
async fn ble_scan(timeout_ms: Option<u64>, state: State<'_, AppState>) -> Result<Vec<BleDevice>, String> {
    state
        .ble
        .scan(timeout_ms.unwrap_or(5000), &state.logger)
        .await
        .map_err(to_command_error)
}

#[tauri::command]
async fn ble_connect(device_id: String, state: State<'_, AppState>) -> Result<Vec<BleService>, String> {
    state.ble.connect(&device_id, &state.logger).await.map_err(to_command_error)
}

#[tauri::command]
async fn ble_disconnect(device_id: String, state: State<'_, AppState>) -> Result<(), String> {
    state.ble.disconnect(&device_id, &state.logger).await.map_err(to_command_error)
}

#[tauri::command]
async fn ble_get_services(device_id: String, state: State<'_, AppState>) -> Result<Vec<BleService>, String> {
    state.ble.services(&device_id).await.map_err(to_command_error)
}

#[tauri::command]
async fn ble_read(
    device_id: String,
    characteristic_uuid: String,
    state: State<'_, AppState>,
) -> Result<String, String> {
    state
        .ble
        .read_characteristic(&device_id, &characteristic_uuid, &state.logger)
        .await
        .map_err(to_command_error)
}

#[tauri::command]
async fn ble_write(
    device_id: String,
    characteristic_uuid: String,
    value: String,
    encoding: PayloadEncoding,
    mode: BleWriteMode,
    state: State<'_, AppState>,
) -> Result<(), String> {
    state
        .ble
        .write_characteristic(&device_id, &characteristic_uuid, &value, encoding, mode, &state.logger)
        .await
        .map_err(to_command_error)
}

#[tauri::command]
async fn ble_subscribe(
    app: AppHandle,
    device_id: String,
    characteristic_uuid: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    state
        .ble
        .clone()
        .subscribe(app, device_id, characteristic_uuid, state.logger.clone())
        .await
        .map_err(to_command_error)
}

#[tauri::command]
async fn ble_unsubscribe(
    device_id: String,
    characteristic_uuid: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    state
        .ble
        .unsubscribe(&device_id, &characteristic_uuid, &state.logger)
        .await
        .map_err(to_command_error)
}

#[tauri::command]
fn log_entries(state: State<'_, AppState>) -> Vec<LogEntry> {
    state.logger.entries()
}

#[tauri::command]
fn export_logs(format: String, state: State<'_, AppState>) -> Result<String, String> {
    match format.as_str() {
        "json" => serde_json::to_string_pretty(&state.logger.entries()).map_err(to_command_error),
        "txt" | "text" => Ok(state.logger.export_text()),
        other => Err(format!("Unsupported log export format: {other}")),
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            app.manage(AppState {
                ble: Arc::new(BleManager::default()),
                logger: Arc::new(AppLogger::default()),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ble_scan,
            ble_connect,
            ble_disconnect,
            ble_get_services,
            ble_read,
            ble_write,
            ble_subscribe,
            ble_unsubscribe,
            log_entries,
            export_logs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn to_command_error(error: impl std::fmt::Display) -> String {
    error.to_string()
}

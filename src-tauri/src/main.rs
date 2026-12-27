#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod models;
mod store;
mod webview_manager;

use std::sync::Mutex;
use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, WindowEvent,
};
use crate::store::Store;
use crate::webview_manager::WebViewManager;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct UnreadPayload {
    account_id: String,
    count: u32,
}

fn current_default_bounds(app: &tauri::AppHandle, sidebar_width: f64) -> models::ViewportBounds {
    if let Some(win) = app.get_window("main") {
        let scale = win.scale_factor().unwrap_or(1.0);
        if let Ok(size) = win.inner_size() {
            let logical = size.to_logical::<f64>(scale);
            return models::ViewportBounds {
                x: sidebar_width,
                y: 56.0,
                width: (logical.width - sidebar_width).max(300.0),
                height: (logical.height - 56.0).max(300.0),
            };
        }
    }
    models::ViewportBounds { x: sidebar_width, y: 56.0, width: 960.0, height: 744.0 }
}

#[tauri::command]
fn get_app_state(store: tauri::State<'_, Store>) -> Result<models::AppState, String> {
    Ok(store.get_state())
}

#[tauri::command]
fn create_account(
    app: tauri::AppHandle,
    store: tauri::State<'_, Store>,
    webview_manager: tauri::State<'_, Mutex<WebViewManager>>,
    name: String,
    icon_color: String,
) -> Result<models::AccountProfile, String> {
    let account = models::AccountProfile {
        id: uuid::Uuid::new_v4().to_string(),
        name,
        icon_color,
        created_at: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs(),
        unread_count: 0,
    };
    store.create_account(account.clone()).map_err(|e| e.to_string())?;
    let profile_dir = store.create_profile_directory(&account.id)?;
    let bounds = current_default_bounds(&app, 240.0);
    let mut manager = webview_manager.lock().map_err(|e| e.to_string())?;
    manager.ensure_webview(&app, &account.id, &profile_dir, bounds)?;
    manager.switch_webview(&account.id)?;
    Ok(account)
}

#[tauri::command]
fn update_account(
    store: tauri::State<'_, Store>,
    account_id: String,
    name: String,
    icon_color: String,
) -> Result<models::AccountProfile, String> {
    store.update_account(&account_id, name, icon_color)
}

#[tauri::command]
fn delete_account(
    store: tauri::State<'_, Store>,
    webview_manager: tauri::State<'_, Mutex<WebViewManager>>,
    account_id: String,
) -> Result<models::AppState, String> {
    if let Ok(mut manager) = webview_manager.lock() {
        let _ = manager.close_webview(&account_id);
    }
    let _ = store.remove_profile_directory(&account_id);
    store.delete_account(&account_id).map_err(|e| e.to_string())?;
    Ok(store.get_state())
}

#[tauri::command]
fn switch_account(
    app: tauri::AppHandle,
    store: tauri::State<'_, Store>,
    webview_manager: tauri::State<'_, Mutex<WebViewManager>>,
    account_id: String,
) -> Result<(), String> {
    store.set_active_account(Some(account_id.clone())).map_err(|e| e.to_string())?;
    let profile_dir = store.create_profile_directory(&account_id)?;
    let bounds = current_default_bounds(&app, 240.0);
    let mut manager = webview_manager.lock().map_err(|e| e.to_string())?;
    manager.ensure_webview(&app, &account_id, &profile_dir, bounds)?;
    manager.switch_webview(&account_id)?;
    Ok(())
}

#[tauri::command]
fn reload_account(webview_manager: tauri::State<'_, Mutex<WebViewManager>>, account_id: String) -> Result<(), String> {
    let mut manager = webview_manager.lock().map_err(|e| e.to_string())?;
    manager.reload_webview(&account_id)
}

#[tauri::command]
fn set_webview_visibility(
    store: tauri::State<'_, Store>,
    webview_manager: tauri::State<'_, Mutex<WebViewManager>>,
    visible: bool,
) -> Result<(), String> {
    if let Some(active_id) = store.get_state().active_account_id {
        let mut manager = webview_manager.lock().map_err(|e| e.to_string())?;
        manager.set_active_webview_visibility(&active_id, visible)?;
    }
    Ok(())
}

#[tauri::command]
fn sync_viewport_bounds(
    store: tauri::State<'_, Store>,
    webview_manager: tauri::State<'_, Mutex<WebViewManager>>,
    bounds: models::ViewportBounds,
) -> Result<(), String> {
    if let Some(active_id) = store.get_state().active_account_id {
        let mut manager = webview_manager.lock().map_err(|e| e.to_string())?;
        manager.sync_viewport_bounds(&active_id, bounds)?;
    }
    Ok(())
}

#[tauri::command]
async fn update_unread_count(
    app: tauri::AppHandle,
    store: tauri::State<'_, Store>,
    account_id: String,
    count: u32,
) -> Result<(), String> {
    let _ = store.update_account_unread_count(&account_id, count);
    let _ = app.emit("unread-count-updated", UnreadPayload { account_id, count });
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let store = Store::new(app.handle().clone());
            let webview_manager = Mutex::new(WebViewManager::new());
            app.manage(store);
            app.manage(webview_manager);

            let show_i = MenuItem::with_id(app, "show", "Abrir duo.", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Sair completamente", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_app_state,
            create_account,
            update_account,
            delete_account,
            switch_account,
            reload_account,
            set_webview_visibility,
            sync_viewport_bounds,
            update_unread_count
        ])
        .run(tauri::generate_context!())
        .expect("error while running app");
}

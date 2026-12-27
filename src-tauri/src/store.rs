use std::fs;
use std::path::Path;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager};
use crate::models::{AccountProfile, AppState};

pub struct Store {
    app_handle: AppHandle,
    state: Arc<Mutex<AppState>>,
}

impl Store {
    pub fn new(app_handle: AppHandle) -> Self {
        let config_dir = app_handle.path().app_config_dir().unwrap();
        
        // Create the config directory if it doesn't exist
        fs::create_dir_all(&config_dir).expect("Failed to create config directory");
        
        // Try to load existing state from state.json
        let initial_state = if config_dir.join("state.json").exists() {
            let json_content = fs::read_to_string(config_dir.join("state.json")).unwrap_or_default();
            serde_json::from_str(&json_content).unwrap_or_else(|_| AppState {
                accounts: vec![],
                active_account_id: None,
            })
        } else {
            AppState {
                accounts: vec![],
                active_account_id: None,
            }
        };

        Store {
            app_handle,
            state: Arc::new(Mutex::new(initial_state)),
        }
    }

    pub fn get_state(&self) -> AppState {
        let state = self.state.lock().unwrap();
        state.clone()
    }

    pub fn create_account(&self, account: AccountProfile) -> Result<AppState, String> {
        let mut state = self.state.lock().unwrap();
        state.accounts.push(account);
        self.save_state(&state).map_err(|e| e.to_string())?;
        Ok(state.clone())
    }

    pub fn update_account(&self, account_id: &str, name: String, icon_color: String) -> Result<AccountProfile, String> {
        let mut state = self.state.lock().map_err(|e| e.to_string())?;
        let acc = state.accounts.iter_mut().find(|a| a.id == account_id).ok_or("Conta nao encontrada")?;
        acc.name = name;
        acc.icon_color = icon_color;
        let updated = acc.clone();
        self.save_state(&state).map_err(|e| e.to_string())?;
        Ok(updated)
    }

    pub fn delete_account(&self, account_id: &str) -> Result<AppState, String> {
        let mut state = self.state.lock().unwrap();
        state.accounts.retain(|account| account.id != account_id);
        self.save_state(&state).map_err(|e| e.to_string())?;
        Ok(state.clone())
    }

    pub fn set_active_account(&self, account_id: Option<String>) -> Result<(), String> {
        let mut state = self.state.lock().unwrap();
        state.active_account_id = account_id;
        self.save_state(&state).map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn update_account_unread_count(&self, account_id: &str, unread_count: u32) -> Result<(), String> {
        let mut state = self.state.lock().unwrap();
        if let Some(account) = state.accounts.iter_mut().find(|acc| acc.id == account_id) {
            account.unread_count = unread_count;
            self.save_state(&state).map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn create_profile_directory(&self, profile_id: &str) -> Result<String, String> {
        let mut profile_path = self.app_handle.path().app_data_dir().unwrap();
        profile_path.push("profiles");
        profile_path.push(profile_id);
        
        fs::create_dir_all(&profile_path)
            .map_err(|e| format!("Failed to create profile directory: {}", e))?;
            
        Ok(profile_path.to_string_lossy().to_string())
    }

    pub fn remove_profile_directory(&self, profile_id: &str) -> Result<(), String> {
        let mut profile_path = self.app_handle.path().app_data_dir().unwrap();
        profile_path.push("profiles");
        profile_path.push(profile_id);
        
        if Path::new(&profile_path).exists() {
            fs::remove_dir_all(&profile_path)
                .map_err(|e| format!("Failed to remove profile directory: {}", e))?;
        }
        
        Ok(())
    }

    fn save_state(&self, state: &AppState) -> Result<(), Box<dyn std::error::Error>> {
        let mut config_path = self.app_handle.path().app_config_dir().unwrap();
        config_path.push("state.json");
        
        let json = serde_json::to_string_pretty(state)?;
        fs::write(config_path, json)?;
        Ok(())
    }
}
use std::collections::HashMap;
use std::path::PathBuf;
use base64::{engine::general_purpose, Engine as _};
use tauri::{
    webview::DownloadEvent, AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Position,
    Rect, Size, Webview, WebviewBuilder,
};
use crate::models::ViewportBounds;

pub struct WebViewManager {
    pub webviews: HashMap<String, Webview>,
    pub last_bounds: ViewportBounds,
}

impl WebViewManager {
    pub fn new() -> Self {
        WebViewManager {
            webviews: HashMap::new(),
            last_bounds: ViewportBounds { x: 240.0, y: 56.0, width: 960.0, height: 744.0 },
        }
    }

    pub fn ensure_webview(
        &mut self,
        app: &AppHandle,
        account_id: &str,
        profile_dir: &str,
        bounds: ViewportBounds,
    ) -> Result<(), String> {
        self.last_bounds = bounds.clone();
        let label = format!("wa-{}", account_id);
        if self.webviews.contains_key(&label) {
            return Ok(());
        }

        let main_window = app.get_window("main").ok_or("Main window not found")?;

        let init_script = format!(
            r#"
            (function() {{
                const accountId = "{}";
                let lastCount = -1;
                const blobStore = new Map();

                function sendDownload(fileName, blob) {{
                    const reader = new FileReader();
                    reader.onloadend = () => {{
                        const prev = document.title;
                        document.title = "__TAURI_DL__" + encodeURIComponent(fileName) + "|" + reader.result;
                        setTimeout(() => {{ document.title = prev; }}, 250);
                    }};
                    reader.readAsDataURL(blob);
                }}

                // Guarda todo Blob criado em memoria antes que o WhatsApp o revogue
                const origCreateObjURL = URL.createObjectURL.bind(URL);
                URL.createObjectURL = function(obj) {{
                    const url = origCreateObjURL(obj);
                    if (obj instanceof Blob) {{
                        blobStore.set(url, obj);
                        setTimeout(() => blobStore.delete(url), 60000);
                    }}
                    return url;
                }};

                // Captura clique direto no botao Baixar do visualizador de midia do WhatsApp
                document.addEventListener("click", function(e) {{
                    const btn = e.target && e.target.closest ? e.target.closest("[data-icon="download"], [aria-label="Baixar"], [aria-label="Download"], [title="Baixar"], [title="Download"]") : null;
                    if (!btn) return;
                    const imgs = Array.from(document.querySelectorAll("img[src^="blob:"], img[src^="data:"]"));
                    const bigImg = imgs.find(img => img.naturalWidth > 200 && img.offsetParent !== null);
                    if (bigImg && bigImg.src) {{
                        const cached = blobStore.get(bigImg.src);
                        const name = "WhatsApp_Imagem_" + Date.now() + ".jpg";
                        if (cached) {{
                            sendDownload(name, cached);
                        }} else {{
                            fetch(bigImg.src).then(r => r.blob()).then(b => sendDownload(name, b)).catch(() => {{}});
                        }}
                    }}
                }}, true);

                // Intercepta window.open para blob:
                const origOpen = window.open;
                window.open = function(url) {{
                    if (typeof url === "string" && url.startsWith("blob:")) {{
                        const cached = blobStore.get(url);
                        const name = "WhatsApp_Arquivo_" + Date.now() + ".jpg";
                        if (cached) sendDownload(name, cached);
                        else fetch(url).then(r => r.blob()).then(b => sendDownload(name, b)).catch(() => {{}});
                        return null;
                    }}
                    return origOpen ? origOpen.apply(this, arguments) : null;
                }};

                // Intercepta showSaveFilePicker
                window.showSaveFilePicker = async function(opts) {{
                    const suggested = (opts && opts.suggestedName) || ("WhatsApp_" + Date.now() + ".jpg");
                    let chunks = [];
                    return {{
                        createWritable: async () => ({{
                            write: async (data) => {{ chunks.push(data); }},
                            close: async () => sendDownload(suggested, new Blob(chunks))
                        }})
                    }};
                }};

                // Intercepta qualquer clique em link de download (blob:, data:, etc.)
                document.addEventListener("click", function(e) {{
                    const a = e.target && e.target.closest ? e.target.closest("a") : null;
                    if (!a) return;
                    const href = a.href || "";
                    const dlName = a.getAttribute("download");
                    if (href.startsWith("blob:") && (dlName !== null || a.download)) {{
                        e.preventDefault();
                        e.stopPropagation();
                        const fileName = dlName || a.download || ("WhatsApp_" + Date.now() + ".jpg");
                        const cached = blobStore.get(href);
                        if (cached) {{
                            sendDownload(fileName, cached);
                        }} else {{
                            fetch(href).then(r => r.blob()).then(b => sendDownload(fileName, b));
                        }}
                    }}
                }}, true);

                const origClick = HTMLElement.prototype.click;
                HTMLElement.prototype.click = function() {{
                    if (this.tagName === "A" && this.href && this.href.startsWith("blob:")) {{
                        const fileName = this.getAttribute("download") || this.download || ("WhatsApp_" + Date.now() + ".jpg");
                        const cached = blobStore.get(this.href);
                        if (cached) {{
                            sendDownload(fileName, cached);
                        }} else {{
                            fetch(this.href).then(r => r.blob()).then(b => sendDownload(fileName, b));
                        }}
                        return;
                    }}
                    return origClick.apply(this, arguments);
                }};

                setInterval(() => {{
                    if (document.title.startsWith("__TAURI_DL__")) return;
                    const m = document.title.match(/^\((\d+)\)/);
                    const count = m ? parseInt(m[1], 10) : 0;
                    if (count !== lastCount) {{
                        lastCount = count;
                        if (window.__TAURI_INTERNALS__) {{
                            window.__TAURI_INTERNALS__.invoke("update_unread_count", {{ accountId, count }}).catch(() => {{}});
                        }}
                    }}
                }}, 2000);
            }})();
            "#,
            account_id
        );

        let app_title = app.clone();
        let app_dl = app.clone();
        let acc_id_clone = account_id.to_string();

        let builder = WebviewBuilder::new(
            &label,
            tauri::WebviewUrl::External("https://web.whatsapp.com".parse().unwrap()),
        )
        .data_directory(PathBuf::from(profile_dir))
        .user_agent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36")
        .disable_drag_drop_handler()
        .initialization_script(&init_script)
        .on_download(move |_webview, event| {
            if let DownloadEvent::Requested { destination, .. } = event {
                if let Some(mut dir) = dirs::download_dir() {
                    let name = destination
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .filter(|n| !n.is_empty())
                        .unwrap_or_else(|| format!("WhatsApp_{}.jpg", chrono_ts()));
                    dir.push(&name);
                    *destination = dir;
                    let _ = app_dl.emit("file-downloaded", serde_json::json!({ "fileName": name }));
                }
            }
            true
        })
        .on_document_title_changed(move |_webview, title| {
            if let Some(payload) = title.strip_prefix("__TAURI_DL__") {
                if let Some((raw_name, data_url)) = payload.split_once('|') {
                    let file_name = urlencoding::decode(raw_name)
                        .map(|c| c.into_owned())
                        .unwrap_or_else(|_| format!("WhatsApp_{}.jpg", chrono_ts()));
                    let clean_b64 = data_url.split(',').last().unwrap_or(data_url);
                    if let Ok(bytes) = general_purpose::STANDARD.decode(clean_b64) {
                        if let Some(mut dir) = dirs::download_dir() {
                            dir.push(&file_name);
                            if std::fs::write(&dir, bytes).is_ok() {
                                let _ = app_title.emit("file-downloaded", serde_json::json!({ "fileName": file_name }));
                            }
                        }
                    }
                }
                return;
            }
            let count = title
                .strip_prefix('(')
                .and_then(|rest| rest.split(')').next())
                .and_then(|num_str| num_str.parse::<u32>().ok())
                .unwrap_or(0);
            if let Some(store) = app_title.try_state::<crate::store::Store>() {
                let _ = store.update_account_unread_count(&acc_id_clone, count);
            }
            let _ = app_title.emit(
                "unread-count-updated",
                serde_json::json!({ "accountId": acc_id_clone, "count": count }),
            );
        });

        let webview = main_window
            .add_child(
                builder,
                LogicalPosition::new(bounds.x, bounds.y),
                LogicalSize::new(bounds.width, bounds.height),
            )
            .map_err(|e| format!("Failed to add child webview: {}", e))?;

        let _ = webview.set_focus();
        self.webviews.insert(label, webview);
        Ok(())
    }
    pub fn switch_webview(&mut self, account_id: &str) -> Result<(), String> {
        let target_label = format!("wa-{}", account_id);
        if !self.webviews.contains_key(&target_label) {
            return Err(format!("Webview for account {} not found", account_id));
        }

        let bounds = self.last_bounds.clone();
        let target = self
            .webviews
            .get(&target_label)
            .ok_or_else(|| format!("Webview for account {} not found", account_id))?;
        target
            .set_bounds(Rect {
                position: Position::Logical(LogicalPosition::new(bounds.x, bounds.y)),
                size: Size::Logical(LogicalSize::new(bounds.width, bounds.height)),
            })
            .map_err(|e| e.to_string())?;

        for (label, webview) in self.webviews.iter() {
            if label != &target_label {
                webview.hide().map_err(|e| e.to_string())?;
            }
        }

        target.show().map_err(|e| e.to_string())?;
        target.set_focus().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn set_active_webview_visibility(&mut self, account_id: &str, visible: bool) -> Result<(), String> {
        let label = format!("wa-{}", account_id);
        let b = self.last_bounds.clone();
        let webview = self
            .webviews
            .get(&label)
            .ok_or_else(|| format!("Webview for account {} not found", account_id))?;
        if visible {
            webview
                .set_bounds(Rect {
                    position: Position::Logical(LogicalPosition::new(b.x, b.y)),
                    size: Size::Logical(LogicalSize::new(b.width, b.height)),
                })
                .map_err(|e| e.to_string())?;
            webview.show().map_err(|e| e.to_string())?;
            webview.set_focus().map_err(|e| e.to_string())?;
        } else {
            webview.hide().map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn sync_viewport_bounds(&mut self, account_id: &str, bounds: ViewportBounds) -> Result<(), String> {
        self.last_bounds = bounds.clone();
        let label = format!("wa-{}", account_id);
        if let Some(webview) = self.webviews.get(&label) {
            webview
                .set_bounds(Rect {
                    position: Position::Logical(LogicalPosition::new(bounds.x, bounds.y)),
                    size: Size::Logical(LogicalSize::new(bounds.width, bounds.height)),
                })
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn reload_webview(&mut self, account_id: &str) -> Result<(), String> {
        let label = format!("wa-{}", account_id);
        if let Some(webview) = self.webviews.get(&label) {
            webview.eval("window.location.reload()").map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn close_webview(&mut self, account_id: &str) -> Result<(), String> {
        let label = format!("wa-{}", account_id);
        if let Some(webview) = self.webviews.remove(&label) {
            webview.close().map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

fn chrono_ts() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

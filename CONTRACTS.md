# CONTRACTS.md — Interfaces, Comandos IPC e Eventos

Este documento define o contrato estrito entre o Frontend (React/TypeScript) e o Backend (Rust/Tauri v2). Nenhuma assinatura deve ser alterada sem atualizar ambos os lados.

## 1. Modelos de Dados (Tipos Compartilhados)

### TypeScript (`src/types/account.ts`)
```typescript
export interface AccountProfile {
  id: string;
  name: string;
  iconColor: string;
  createdAt: number;
  unreadCount: number;
}

export interface AppState {
  accounts: AccountProfile[];
  activeAccountId: string | null;
  sidebarWidth: number;
}

export interface ViewportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

### Rust (`src-tauri/src/models.rs`)
```rust
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountProfile {
    pub id: String,
    pub name: String,
    pub icon_color: String,
    pub created_at: u64,
    #[serde(default)]
    pub unread_count: u32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    pub accounts: Vec<AccountProfile>,
    pub active_account_id: Option<String>,
    pub sidebar_width: u32,
}

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewportBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}
```

## 2. Comandos IPC (Frontend -> Backend)

| Comando | Parâmetros | Retorno | Comportamento Esperado |
| :--- | :--- | :--- | :--- |
| `get_app_state` | Nenhum | `Result<AppState, String>` | Carrega o arquivo `state.json` do disco (ou inicializa vazio) e retorna todas as contas e a conta ativa. |
| `create_account` | `name: String, icon_color: String` | `Result<AccountProfile, String>` | Gera UUID, cria o diretório `profiles/<id>`, instancia a child WebView apontando para `https://whatsapp.com`, define como ativa e salva o estado. |
| `switch_account` | `account_id: String` | `Result<(), String>` | Oculta a WebView atualmente ativa, cria (se lazy) ou exibe (`.show()`) a WebView de `account_id`, atualiza bounds e persiste `active_account_id`. |
| `delete_account` | `account_id: String` | `Result<AppState, String>` | Fecha a WebView correspondente (`.close()`), remove recursivamente o diretório `profiles/<id>` do disco, ativa outra conta disponível e retorna o novo `AppState`. |
| `reload_account` | `account_id: String` | `Result<(), String>` | Recarrega a URL `https://whatsapp.com` apenas na WebView específica (útil caso a sessão trave). |
| `set_webview_visibility` | `visible: bool` | `Result<(), String>` | Exibe ou oculta a WebView ativa sem alterar `active_account_id` (usado ao abrir/fechar modais no React Shell). |
| `sync_viewport_bounds` | `bounds: ViewportBounds` | `Result<(), String>` | Atualiza posição (`set_position`) e tamanho (`set_size`) da WebView ativa quando a janela é redimensionada. |

## 3. Eventos Assíncronos (Backend -> Frontend)

| Evento | Payload | Origem / Gatilho |
| :--- | :--- | :--- |
| `account://unread-updated` | `{ accountId: string, unreadCount: number }` | Disparado quando o `initialization_script` injetado na WebView detecta mudança no `<title>` da página (ex.: `(4) WhatsApp` -> `unreadCount: 4`). |
| `account://state-changed` | `AppState` | Disparado sempre que uma conta é criada, removida ou alternada via atalho de teclado global. |

## 4. Permissões Obrigatórias (`src-tauri/capabilities/default.json`)
```json
{
  "\$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Permissões do shell principal e gerenciamento de child webviews",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:webview:allow-create-webview",
    "core:webview:allow-set-webview-position",
    "core:webview:allow-set-webview-size",
    "core:webview:allow-webview-show",
    "core:webview:allow-webview-hide",
    "core:webview:allow-webview-close",
    "opener:default"
  ]
}
```

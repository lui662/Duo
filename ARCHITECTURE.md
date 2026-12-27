# ARCHITECTURE.md — WhatsApp Multi-Account Wrapper (Linux)

## 1. Visão Geral e Objetivo
Aplicação desktop nativa para Linux (alvo principal: Arch/CachyOS com `webkit2gtk-4.1`) construída com **Tauri v2**, **Rust** e **React + TypeScript**. O objetivo é hospedar múltiplas contas simultâneas do **WhatsApp Web** (`https://whatsapp.com`) em uma única janela, permitindo alternância instantânea sem recarregar páginas ou perder conexões WebSocket.

## 2. Regra de Ouro (Escopo Estrito)
* **Este projeto é um wrapper de WebViews nativas.**
* A interface de login (QR Code), lista de conversas, envio de mensagens e chamadas de mídia são renderizados **exclusivamente pelo site oficial `https://whatsapp.com`** dentro de cada WebView.
* **Proibido:** Criar componentes React para listar chats, escanear QR Code, armazenar mensagens localmente ou emular a API do WhatsApp.

## 3. Stack Tecnológica
* **Backend / Core:** Rust + Tauri v2 (`features = ["unstable"]` habilitada para suporte a multi-webview via `Window::add_child`).
* **Engine Web:** WebKitGTK (`webkit2gtk-4.1`).
* **Frontend (Shell UI):** React 19 + TypeScript + Vite.
* **Estilização:** Tailwind CSS v4 via `@tailwindcss/vite` (sem PostCSS).

## 4. Arquitetura de Janela e Multi-WebView
A janela principal (`main`) opera em modelo híbrido composto por uma camada de controle (Shell) e múltiplas WebViews filhas sobrepostas:

```text
+-------------------------------------------------------------------+

| Janela Principal Tauri (Window: "main")                           |
| +---------+-----------------------------------------------------+ |
| |         |                                                     | |
| | Sidebar |  Child WebView Ativa (ex: "wa-acc-1")               | |
| | React   |  URL: https://whatsapp.com                      | |
| | (64px)  |  data_directory: ~/.local/share/<app>/profiles/1    | |
| |         |                                                     | |
| | [Acc 1] |  (Child WebViews inativas como "wa-acc-2" ficam     | |
| | [Acc 2] |   montadas em memória com .hide() ativo)            | |
| | [ + ]   |                                                     | |
| +---------+-----------------------------------------------------+ |
+-------------------------------------------------------------------+
```

### 4.1. Isolamento de Sessão (`data_directory`)
* Cada conta possui um identificador único (`account_id`) e um diretório exclusivo em `$XDG_DATA_HOME/<bundle-id>/profiles/<account_id>`.
* O `WebviewBuilder` recebe `.data_directory(profile_path)`, garantindo isolamento total de **Cookies, IndexedDB, LocalStorage e Service Workers** entre contas.

### 4.2. Alternância Instantânea (Zero Reload)
* Ao selecionar uma conta já carregada, o backend Rust apenas ajusta as coordenadas da WebView destino, chama `.show()` nela e `.hide()` na WebView anterior.
* Como as instâncias inativas permanecem vivas em memória, a troca ocorre em milissegundos e as notificações em segundo plano continuam ativas.

### 4.3. Gerenciamento de Z-Order (Modais no Linux / WebKitGTK)
* No WebKitGTK, WebViews filhas nativas ficam sempre acima do DOM da janela pai.
* Sempre que o React Shell abrir um modal ou diálogo (ex.: adicionar/excluir conta), o frontend deve invocar `set_webview_visibility(false)` para ocultar temporariamente a WebView ativa, restaurando com `set_webview_visibility(true)` ao fechar o modal.

### 4.4. Compatibilidade de User-Agent
* O WhatsApp Web bloqueia strings padrão de WebKitGTK genérico alegando navegador desatualizado.
* Toda child WebView deve ser inicializada com um `user_agent` Linux moderno explícito (ex.: Chrome/Chromium recente em Linux x86_64).

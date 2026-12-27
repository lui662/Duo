# ROADMAP.md — Plano de Implementação Incremental

Cada fase deve ser concluída, compilada (`cargo check` / `npm run build`) e validada antes de avançar para a próxima.

## Fase 1: Bootstrap Limpo do Projeto
* [ ] Inicializar projeto Tauri v2 (`react-ts`) em diretório limpo sem espaços no caminho (ex.: `~/projetos/whatsapp-linux`).
* [ ] Configurar **Tailwind CSS v4** exclusivamente via `@tailwindcss/vite` no `vite.config.ts` e `@import "tailwindcss";` no CSS principal (sem `postcss.config.js` e sem `tailwind.config.js`).
* [ ] Habilitar `features = ["unstable"]` na dependência `tauri` do `src-tauri/Cargo.toml` e adicionar `uuid` (`features = ["v4"]`).
* [ ] Configurar `src-tauri/capabilities/default.json` conforme definido no `CONTRACTS.md`.
* [ ] **Critério de Aceite:** `npm run tauri dev` abre a janela vazia sem erros no terminal ou no Vite.

## Fase 2: Persistência de Perfis e Estado em Rust
* [ ] Implementar structs `AccountProfile`, `AppState` e `ViewportBounds` em `src-tauri/src/models.rs`.
* [ ] Criar gerenciador de persistência (`src-tauri/src/store.rs`) salvando `state.json` em `app.path().app_config_dir()`.
* [ ] Implementar helpers de sistema de arquivos para criar e remover com segurança os diretórios isolados em `app.path().app_data_dir()/profiles/<id>`.
* [ ] **Critério de Aceite:** Comandos CRUD de perfil salvam e leem corretamente o `state.json` no disco.

## Fase 3: Motor Multi-WebView e Ciclo de Vida
* [ ] Implementar `src-tauri/src/webview_manager.rs` usando `WebviewBuilder` com `.data_directory(...)` e User-Agent Linux moderno.
* [ ] Implementar criação/anexação da WebView na janela `main` via `window.add_child(...)` posicionada à direita da sidebar (`x = sidebar_width`).
* [ ] Implementar `switch_account` alternando visibilidade com `.show()` e `.hide()` sem recarregar instâncias já abertas.
* [ ] Escutar `WindowEvent::Resized` no Rust para recalcular automaticamente o tamanho da WebView ativa ao redimensionar ou maximizar a janela.
* [ ] **Critério de Aceite:** Duas contas logadas simultaneamente com números diferentes alternam instantaneamente sem pedir QR Code novamente.

## Fase 4: Shell React e Experiência de Uso
* [ ] Construir componente `Sidebar` fixa (64px) listando avatares das contas, indicador da conta ativa, botão de recarregar sessão e botão `+ Nova Conta`.
* [ ] Construir modal `AddAccountModal` (nome + seletor de cor) integrado com `set_webview_visibility(false/true)` para não sofrer sobreposição do WebKitGTK.
* [ ] Adicionar opção de excluir conta com confirmação e limpeza do diretório de perfil.
* [ ] Implementar atalhos de teclado (`Ctrl+1` a `Ctrl+9` para pular direto para a conta N, `Ctrl+Tab` para alternar entre contas).
* [ ] **Critério de Aceite:** Fluxo completo de criar, alternar, recarregar e remover contas funciona pela interface sem bugs visuais.

## Fase 5: Badges de Mensagens Não Lidas e Integração Desktop
* [ ] Injetar `initialization_script` nas child WebViews observando mutações na tag `<title>` (`MutationObserver`) para extrair o contador `(N) WhatsApp` e notificar o backend via IPC/comando interno.
* [ ] Emitir evento `account://unread-updated` para exibir badge numérico nos ícones da `Sidebar`.
* [ ] Configurar ícone na bandeja do sistema (System Tray) para minimizar/restaurar a janela sem encerrar as sessões ativas.
* [ ] **Critério de Aceite:** Receber mensagem em uma conta inativa atualiza o contador vermelho na barra lateral em tempo real.

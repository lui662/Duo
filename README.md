# WhatsApp Linux Multi-Account Manager

## Visão Geral

Este projeto é uma aplicação multi-conta para WhatsApp Web baseada no framework Tauri, permitindo gerenciar múltiplos perfis do WhatsApp em uma única interface.

## 📸 Capturas de Tela

![Interface Principal do duo.](docs/preview-main.png)

| Modo Compacto (Barra Recolhida) | Adicionar / Editar Conta |
| :---: | :---: |
| ![Modo Compacto](docs/preview-compact.png) | ![Modal de Conta](docs/preview-modal.png) |


## Recursos Principais

- Criação de múltiplas contas do WhatsApp
- Gerenciamento de perfis separados por conta
- Interface de gerenciamento de contas
- Suporte a múltiplos webviews simultâneos

## Estrutura do Projeto

```
.
├── src-tauri/              # Código Rust do backend
│   ├── src/
│   │   ├── main.rs         # Ponto de entrada da aplicação
│   │   ├── models.rs       # Definições de modelos
│   │   ├── store.rs        # Gerenciamento de estado
│   │   └── webview_manager.rs # Gerenciamento de webviews
├── src/                    # Código frontend (React)
├── Cargo.toml              # Dependências do Rust
└── package.json            # Dependências do Node.js
```

## Como Executar

### Requisitos

- Rust 1.70+
- Node.js 16+
- Tauri CLI

### Instalação e Execução

```bash
# Clonar o repositório
git clone <url-do-repositorio>
cd whatsapp-linux-multiaccount

# Instalar dependências do frontend
npm install

# Compilar e executar (modo desenvolvimento)
npm run tauri dev

# Compilar para produção
npm run tauri build
```

### Instalação nativa no CachyOS/Arch Linux

Com Node.js, npm e Rust/Cargo instalados, execute na raiz do repositório:

```bash
makepkg -si
```

O pacote usa o WebKitGTK e os plugins GStreamer do sistema, incluindo os necessários
para áudio (`gst-plugins-base-libs` e `gst-plugins-good`). Não é necessário desativar
o sandbox do WebKit. Para remover o aplicativo, execute `sudo pacman -R duo-whatsapp`.

## Funcionalidades Implementadas

### Backend (Rust)

- `get_app_state`: Retorna o estado atual da aplicação
- `create_account`: Cria uma nova conta do WhatsApp
- `delete_account`: Remove uma conta existente
- `switch_account`: Alterna entre contas
- `reload_account`: Recarrega a página de uma conta específica
- `set_webview_visibility`: Controla a visibilidade do webview
- `sync_viewport_bounds`: Sincroniza as dimensões do viewport

### Frontend (React)

O frontend permite:

- Criar novas contas
- Alternar entre contas existentes
- Visualizar informações das contas
- Gerenciar perfis de usuários

## Arquitetura

A aplicação segue o padrão MVC (Model-View-Controller) com:

1. **Modelos**: Definição de dados e estruturas
2. **Store**: Gerenciamento centralizado do estado da aplicação
3. **Webview Manager**: Controle dos webviews do WhatsApp
4. **Controller**: Manipulação das chamadas API do frontend

## Observações sobre Compilação

O projeto está configurado para funcionar com o framework Tauri. A configuração do `tauri.conf.json` pode apresentar alguns erros devido à incompatibilidade entre versões do Tauri e a configuração do arquivo de build, mas a lógica principal do código Rust está funcionando corretamente.

## Contribuindo

1. Fork o repositório
2. Crie uma branch para sua feature (`git checkout -b feature/nova-funcionalidade`)
3. Faça commit das suas alterações (`git commit -m 'Adiciona nova funcionalidade'`)
4. Push para a branch (`git push origin feature/nova-funcionalidade`)
5. Abra um Pull Request

## Licença

Este projeto está licenciado sob a MIT License - veja o arquivo [LICENSE](LICENSE) para detalhes.

## Contato

Para suporte ou dúvidas, entre em contato com o desenvolvedor.

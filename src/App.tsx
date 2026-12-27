import React, { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { MessageCircle, Plus, Trash2 } from "lucide-react";
import Sidebar from "./components/Sidebar";
import AddAccountModal from "./components/AddAccountModal";
import { AccountProfile, AppState } from "./types/account";

const HEADER_HEIGHT = 56;

export const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>({
    accounts: [],
    activeAccountId: null,
    sidebarWidth: 240,
  });
  const [isExpanded, setIsExpanded] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<AccountProfile | null>(null);
  const [accountToEdit, setAccountToEdit] = useState<AccountProfile | null>(null);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  const currentSidebarWidth = isExpanded ? 240 : 72;
  const activeAccount = appState.accounts.find((a) => a.id === appState.activeAccountId) || null;

  const syncBounds = useCallback(async (sidebarW: number) => {
    try {
      await invoke("sync_viewport_bounds", {
        bounds: {
          x: sidebarW,
          y: HEADER_HEIGHT,
          width: Math.max(300, window.innerWidth - sidebarW),
          height: Math.max(300, window.innerHeight - HEADER_HEIGHT),
        },
      });
    } catch {}
  }, []);

  useEffect(() => {
    invoke<AppState>("get_app_state")
      .then((state) => {
        setAppState(state);
        if (state.activeAccountId) {
          invoke("switch_account", { accountId: state.activeAccountId }).then(() =>
            setTimeout(() => syncBounds(currentSidebarWidth), 80)
          );
        }
      })
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    syncBounds(currentSidebarWidth);
    const handleResize = () => syncBounds(currentSidebarWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [currentSidebarWidth, appState.activeAccountId, syncBounds]);

  useEffect(() => {
    const unlisten = listen<{ accountId: string; count: number }>("unread-count-updated", (event) => {
      setAppState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === event.payload.accountId ? { ...acc, unreadCount: event.payload.count } : acc
        ),
      }));
    });
    return () => { unlisten.then((f) => f()); };
  }, []);
  useEffect(() => {
    const unlisten = listen<{ fileName: string }>("file-downloaded", (event) => {
      setDownloadedFile(event.payload.fileName);
      setTimeout(() => setDownloadedFile(null), 4500);
    });
    return () => { unlisten.then((f) => f()); };
  }, []);

  const handleSwitchAccount = useCallback(
    async (accountId: string) => {
      try {
        await invoke("switch_account", { accountId });
        setAppState((prev) => ({ ...prev, activeAccountId: accountId }));
        setTimeout(() => syncBounds(currentSidebarWidth), 60);
      } catch (error) {
        console.error(error);
      }
    },
    [currentSidebarWidth, syncBounds]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key >= "1" && e.key <= "9") {
        const index = parseInt(e.key, 10) - 1;
        if (index < appState.accounts.length) {
          e.preventDefault();
          handleSwitchAccount(appState.accounts[index].id);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appState.accounts, handleSwitchAccount]);

  const openAddModal = async () => {
    await invoke("set_webview_visibility", { visible: false }).catch(() => {});
    setIsAddModalOpen(true);
  };

  const closeAddModal = async () => {
    setIsAddModalOpen(false);
    if (appState.accounts.length > 0) {
      await invoke("set_webview_visibility", { visible: true }).catch(() => {});
    }
  };

  const handleCreateAccount = async (name: string, iconColor: string) => {
    try {
      const newAccount = await invoke<AccountProfile>("create_account", { name, iconColor });
      setIsAddModalOpen(false);
      setAppState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, newAccount],
        activeAccountId: newAccount.id,
      }));
      await invoke("set_webview_visibility", { visible: true }).catch(() => {});
      setTimeout(() => syncBounds(currentSidebarWidth), 100);
    } catch (error) {
      console.error(error);
    }
  };

  const openEditModal = async (account: AccountProfile) => {
    await invoke("set_webview_visibility", { visible: false }).catch(() => {});
    setAccountToEdit(account);
  };

  const closeEditModal = async () => {
    setAccountToEdit(null);
    await invoke("set_webview_visibility", { visible: true }).catch(() => {});
  };

  const handleUpdateAccount = async (name: string, iconColor: string) => {
    if (!accountToEdit) return;
    try {
      const updated = await invoke<AccountProfile>("update_account", {
        accountId: accountToEdit.id,
        name,
        iconColor,
      });
      setAccountToEdit(null);
      setAppState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === updated.id ? updated : a)),
      }));
      await invoke("set_webview_visibility", { visible: true }).catch(() => {});
    } catch (error) {
      console.error(error);
    }
  };

  const requestDeleteAccount = async (account: AccountProfile) => {
    await invoke("set_webview_visibility", { visible: false }).catch(() => {});
    setAccountToDelete(account);
  };

  const cancelDeleteAccount = async () => {
    setAccountToDelete(null);
    await invoke("set_webview_visibility", { visible: true }).catch(() => {});
  };

  const confirmDeleteAccount = async () => {
    if (!accountToDelete) return;
    try {
      const updatedState = await invoke<AppState>("delete_account", { accountId: accountToDelete.id });
      setAccountToDelete(null);
      setAppState(updatedState);
      if (updatedState.activeAccountId) {
        await invoke("switch_account", { accountId: updatedState.activeAccountId }).catch(() => {});
        await invoke("set_webview_visibility", { visible: true }).catch(() => {});
        setTimeout(() => syncBounds(currentSidebarWidth), 100);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleReloadAccount = async (accountId: string) => {
    await invoke("reload_account", { accountId }).catch((err) => console.error(err));
  };
  return (
    <div className="h-screen w-screen overflow-hidden bg-white text-zinc-900 flex flex-col">
      <header className="h-14 w-full bg-white border-b border-zinc-200 px-4 flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
            <MessageCircle className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-lg tracking-tight text-zinc-900">duo.</span>
          <span className="hidden sm:inline text-xs text-zinc-400 border-l border-zinc-200 pl-3">
            Suas conversas, no mesmo lugar.
          </span>
        </div>
        <div className="flex items-center gap-3">
          {downloadedFile && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 animate-fade-in">
              <span>✓ Salvo em Downloads: {downloadedFile}</span>
            </div>
          )}
          {activeAccount && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700">
            <span style={{ backgroundColor: (activeAccount as any).iconColor || (activeAccount as any).icon_color || "#10b981" }} className="w-2.5 h-2.5 rounded-full" />
            <span>{activeAccount.name}</span>
          </div>
        )}
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {appState.accounts.length > 0 && (
          <Sidebar
            accounts={appState.accounts}
            activeAccountId={appState.activeAccountId}
            isExpanded={isExpanded}
            onToggleExpand={() => setIsExpanded((prev) => !prev)}
            onSwitchAccount={handleSwitchAccount}
            onOpenAddModal={openAddModal}
            onReloadAccount={handleReloadAccount}
            onRequestDeleteAccount={requestDeleteAccount}
            onRequestEditAccount={openEditModal}
          />
        )}

        <main className="flex-1 h-full bg-[#F8F8F6] flex items-center justify-center">
          {appState.accounts.length === 0 ? (
            <div className="max-w-md w-full mx-4 p-8 bg-white rounded-3xl border border-zinc-200 shadow-xs text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-zinc-900 mb-2">Bem-vindo ao duo.</h1>
              <p className="text-sm text-zinc-500 mb-6 leading-relaxed">
                Adicione sua primeira conta para conectar o WhatsApp Web com sessões totalmente isoladas.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar Primeira Conta
              </button>
            </div>
          ) : (
            <div className="text-center text-zinc-400 text-sm">Conectando sessão do WhatsApp Web...</div>
          )}
        </main>
      </div>

      <AddAccountModal isOpen={isAddModalOpen} onClose={closeAddModal} onSave={handleCreateAccount} />

      <AddAccountModal isOpen={!!accountToEdit} onClose={closeEditModal} onSave={handleUpdateAccount} initialName={accountToEdit?.name} initialColor={accountToEdit?.iconColor} title="Editar Conta" submitLabel="Salvar Alterações" />

      {accountToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white text-zinc-900 rounded-2xl shadow-xl border border-zinc-200 p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-900">Apagar Conta</h3>
                <p className="text-xs text-zinc-500">Remove a sessão e os dados locais.</p>
              </div>
            </div>
            <p className="text-sm text-zinc-600 mb-5">
              Tem certeza que deseja apagar <strong className="text-zinc-900">{accountToDelete.name}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={cancelDeleteAccount} className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer">
                Cancelar
              </button>
              <button type="button" onClick={confirmDeleteAccount} className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer">
                Sim, Apagar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

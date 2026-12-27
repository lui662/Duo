import React from "react";
import { Plus, RefreshCw, Trash2, Pencil, PanelLeftClose, PanelLeftOpen, User, Briefcase, Sparkles } from "lucide-react";
import { AccountProfile } from "../types/account";

interface SidebarProps {
  accounts: AccountProfile[];
  activeAccountId: string | null;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSwitchAccount: (accountId: string) => void;
  onOpenAddModal: () => void;
  onReloadAccount: (accountId: string) => void;
  onRequestDeleteAccount: (account: AccountProfile) => void;
  onRequestEditAccount: (account: AccountProfile) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  accounts,
  activeAccountId,
  isExpanded,
  onToggleExpand,
  onSwitchAccount,
  onOpenAddModal,
  onReloadAccount,
  onRequestDeleteAccount,
  onRequestEditAccount,
}) => {
  const activeAccount = accounts.find((a) => a.id === activeAccountId) || null;

  return (
    <aside
      style={{ width: isExpanded ? 240 : 72 }}
      className="h-[calc(100vh-56px)] bg-[#F8F8F6] border-r border-zinc-200 text-zinc-900 flex flex-col justify-between py-3 px-2 select-none transition-all duration-150 shrink-0"
    >
      <div className="flex flex-col gap-3">
        <div className={`flex items-center ${isExpanded ? "justify-between px-1" : "justify-center"}`}>
          {isExpanded && <span className="text-[11px] font-bold tracking-wider uppercase text-zinc-400">Seu Espaço</span>}
          <button type="button" onClick={onToggleExpand} className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 cursor-pointer">
            {isExpanded ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-280px)]">
          {accounts.map((account, index) => {
            const isActive = account.id === activeAccountId;
            const initial = (account.name.trim()[0] || "?").toUpperCase();
            const color = (account as any).iconColor || (account as any).icon_color || "#10b981";

            return (
              <div
                key={account.id}
                onClick={() => onSwitchAccount(account.id)}
                title={`${account.name}${account.unreadCount > 0 ? ` (${account.unreadCount} não lidas)` : ""}`}
                className={`group relative flex items-center gap-3 p-2 rounded-2xl cursor-pointer w-full transition-all ${
                  isActive ? "bg-white shadow-xs ring-1 ring-zinc-200 text-zinc-950" : "hover:bg-white/70 text-zinc-700"
                } ${isExpanded ? "justify-between" : "justify-center"}`}
              >
                {isActive && isExpanded && (
                  <span style={{ backgroundColor: color }} className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-7 rounded-l-full" />
                )}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <div
                      style={{ borderColor: color, color: color, backgroundColor: `${color}15` }}
                      className="w-9 h-9 rounded-xl border-2 flex items-center justify-center font-bold text-sm"
                    >
                      {index === 0 ? <User className="w-4 h-4" /> : index === 1 ? <Briefcase className="w-4 h-4" /> : initial}
                    </div>
                    {!isExpanded && account.unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {account.unreadCount > 99 ? "99+" : account.unreadCount}
                      </span>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 truncate">{account.name}</p>
                      <p className="text-[11px] text-zinc-400 truncate">Ctrl+{index + 1}</p>
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {account.unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-600 text-white">
                        {account.unreadCount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onRequestEditAccount(account); }}
                      title={`Editar cor ou nome de ${account.name}`}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-1 flex items-center justify-center gap-2 p-2.5 rounded-xl border border-zinc-200 bg-white/60 hover:bg-white text-zinc-700 hover:text-emerald-700 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="text-xs font-semibold">Adicionar conta</span>}
          </button>
        </div>
      </div>

      {activeAccount && (
        <div className="flex flex-col gap-1 pt-2 border-t border-zinc-200">
          <button
            type="button"
            onClick={() => onRequestEditAccount(activeAccount)}
            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-zinc-600 hover:text-zinc-950 hover:bg-white cursor-pointer ${isExpanded ? "justify-start" : "justify-center"}`}
          >
            <Pencil className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="text-xs font-medium truncate">Editar cor e nome</span>}
          </button>
          <button
            type="button"
            onClick={() => onReloadAccount(activeAccount.id)}
            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-zinc-600 hover:text-zinc-950 hover:bg-white cursor-pointer ${isExpanded ? "justify-start" : "justify-center"}`}
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="text-xs font-medium truncate">Recarregar sessão</span>}
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteAccount(activeAccount)}
            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-red-600 hover:bg-red-50 cursor-pointer ${isExpanded ? "justify-start" : "justify-center"}`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="text-xs font-medium truncate">Apagar conta ativa</span>}
          </button>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;

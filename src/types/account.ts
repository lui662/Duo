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
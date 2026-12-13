import { createContext, useContext } from 'react';
import type { InboxCounts, InboxMutation, InboxPage, InboxQuery, NotificationAdapter, NotificationItem, NotificationRole, NotificationScope, PreferencesSnapshot } from './types';

export interface NotificationsContextValue {
  adapter: NotificationAdapter; scope: NotificationScope; open: boolean; restoreFocus: boolean;
  show: () => void; close: (restoreFocus?: boolean) => void; setRole: (role: NotificationRole) => void;
  query: InboxQuery; setQuery: (query: InboxQuery) => void; page: InboxPage | null; counts: InboxCounts | null;
  loading: boolean; busy: boolean; error: string; pending: boolean;
  refresh: () => Promise<void>; loadMore: () => void;
  mutate: (changes: InboxMutation[]) => Promise<NotificationItem[]>;
  getPreferences: () => Promise<PreferencesSnapshot>;
  savePreferences: (snapshot: PreferencesSnapshot) => Promise<void>; reset: () => Promise<void>;
}
export const NotificationsContext = createContext<NotificationsContextValue | null>(null);
/** Optional so existing header consumers outside the app provider remain usable. */
export const useNotifications = () => useContext(NotificationsContext);

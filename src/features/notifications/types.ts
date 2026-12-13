export const categories = ['approvals', 'procurement', 'sales', 'service', 'inventory', 'finance', 'system', 'updates'] as const;
export type Category = typeof categories[number];
export const roles = ['procurement', 'sales', 'service', 'inventory', 'finance', 'manager', 'administrator'] as const;
export type NotificationRole = typeof roles[number];
export type InboxView = 'attention' | 'all' | 'saved' | 'snoozed' | 'archived';
export type Priority = 'critical' | 'high' | 'normal';
export type Delivery = 'all' | 'action' | 'muted';
export interface NotificationScope { userId: string; workspaceId: string; role: NotificationRole }
export interface NotificationUpdate { id: string; sequence: number; at: string; text: string }
export interface NotificationItem {
  id: string;
  groupKey: string;
  scope: NotificationScope;
  category: Category;
  module: string;
  title: string;
  explanation: string;
  relevance: string;
  reference: string;
  priority: Priority;
  actionable: boolean;
  exception: boolean;
  status: 'open' | 'resolved';
  delivered: boolean;
  deadline?: string;
  facts: Array<{ label: string; value: string }>;
  destination?: { href: string; label: string };
  unavailableReason?: string;
  updates: NotificationUpdate[];
  revision: number;
  readSequence: number;
  savedAt?: string;
  snoozedUntil?: string;
  archivedAt?: string;
}
export interface InboxQuery {
  view: InboxView; search: string; category: Category | ''; unread: boolean;
  priority: Priority | ''; from: string; to: string; limit: number;
}
export const initialQuery: InboxQuery = { view: 'attention', search: '', category: '', unread: false, priority: '', from: '', to: '', limit: 50 };
export type NotificationPreferences = Record<Category, Delivery>;
export interface InboxCounts { unread: number; attention: number; critical: number }
export interface InboxPage {
  items: NotificationItem[]; total: number; nextCursor: string | null;
  counts: InboxCounts; preferences: NotificationPreferences; revision: number; refreshedAt: string;
}
export type InboxOperation =
  | { type: 'read'; sequence: number }
  | { type: 'unread' }
  | { type: 'save'; value: boolean }
  | { type: 'snooze'; until: string }
  | { type: 'wake' }
  | { type: 'archive' }
  | { type: 'restore'; snoozedUntil?: string };
export interface InboxMutation { id: string; expectedRevision: number; operation: InboxOperation }
export interface PreferencesSnapshot { preferences: NotificationPreferences; revision: number }
export interface NotificationAdapter {
  list(scope: NotificationScope, query: InboxQuery, cursor?: string): Promise<InboxPage>;
  getDetails(scope: NotificationScope, id: string): Promise<NotificationItem>;
  mutate(scope: NotificationScope, changes: InboxMutation[]): Promise<NotificationItem[]>;
  getCounts(scope: NotificationScope): Promise<InboxCounts>;
  getPreferences(scope: NotificationScope): Promise<PreferencesSnapshot>;
  setPreferences(scope: NotificationScope, preferences: NotificationPreferences, expectedRevision: number): Promise<void>;
  subscribe(scope: NotificationScope, listener: () => void): () => void;
  resetDemo(scope: NotificationScope): Promise<void>;
}

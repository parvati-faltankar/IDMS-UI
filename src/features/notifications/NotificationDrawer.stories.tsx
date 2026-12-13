import { useEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { LocalizationProvider, useLocalization } from '../../localization';
import { NotificationProvider } from './NotificationProvider';
import { useNotifications } from './context';
import { createDemoAdapter } from './demoAdapter';
import { createDemoItems } from './fixtures';
import { defaultPreferences } from './domain';
import type { NotificationAdapter, NotificationScope } from './types';

type Scenario = 'default' | 'empty' | 'filtered' | 'loading' | 'error' | 'resolved' | 'long';
function storyAdapter(scenario: Scenario): NotificationAdapter {
  // Each mounted story has its own memory store; never writes application inbox data.
  const values = new Map<string, string>();
  const adapter = createDemoAdapter(() => ({
    getItem: (key) => {
      if (!values.has(key)) {
        const scope: NotificationScope = { userId: 'demo-user', workspaceId: 'idms-demo', role: key.split(':').at(-1) as NotificationScope['role'] };
        let items = createDemoItems(scope, Date.now());
        if (scenario === 'empty') items = [];
        if (scenario === 'resolved') items = items.filter((item) => item.status === 'resolved');
        if (scenario === 'long') {
          const original = (items.find((item) => item.id === 'procurement') ?? items.find((item) => item.status === 'open'))!;
          items = Array.from({ length: 65 }, (_, index) => ({ ...original, id: `long-${index}`, groupKey: `long-${index}`,
            title: `Follow-up ${index + 1}: a long notification title with a detailed transaction reference and customer context`,
            reference: `DEMO-REFERENCE-${index + 1}` }));
        }
        values.set(key, JSON.stringify({ schemaVersion: 1, revision: 1, items, preferences: defaultPreferences() }));
      }
      return values.get(key)!;
    },
    setItem: (key, value) => { values.set(key, value); },
  }));
  if (scenario === 'loading') return { ...adapter, list: () => new Promise(() => undefined) };
  if (scenario === 'error') return { ...adapter, list: async () => { throw new Error('storageError'); } };
  if (scenario === 'filtered') return { ...adapter, list: (scope, query, cursor) => adapter.list(scope, { ...query, search: 'no matching demonstration item' }, cursor) };
  return adapter;
}

function StoryControls({ rtl, resolved }: { rtl: boolean; resolved: boolean }) {
  const inbox = useNotifications();
  const { setLanguage, selectedLanguageCode } = useLocalization();
  const language = useRef({ setLanguage, selectedLanguageCode });
  useEffect(() => {
    const original = language.current;
    if (rtl) original.setLanguage('ar');
    return () => { if (rtl) original.setLanguage(original.selectedLanguageCode); };
  }, [rtl]);
  useEffect(() => {
    if (resolved && inbox) inbox.setQuery({ ...inbox.query, view: 'all' });
    // Initial scenario setup only; subsequent user filtering remains interactive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <button type="button" onClick={() => inbox?.show()}>Open notifications</button>;
}

function Preview({ scenario = 'default', rtl = false }: { scenario?: Scenario; rtl?: boolean }) {
  const [adapter] = useState(() => storyAdapter(scenario));
  return <LocalizationProvider><NotificationProvider adapter={adapter} initialRole="manager" initiallyOpen>
    <StoryControls rtl={rtl} resolved={scenario === 'resolved'} />
  </NotificationProvider></LocalizationProvider>;
}

const meta: Meta<typeof Preview> = { title: 'Notifications/Drawer', component: Preview, parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj<typeof Preview>;
export const GroupedAndCritical: Story = {};
export const Empty: Story = { args: { scenario: 'empty' } };
export const FilteredEmpty: Story = { args: { scenario: 'filtered' } };
export const Loading: Story = { args: { scenario: 'loading' } };
export const StorageFailure: Story = { args: { scenario: 'error' } };
export const Resolved: Story = { args: { scenario: 'resolved' } };
export const LongContentAndPagination: Story = { args: { scenario: 'long' } };
export const ArabicRTL: Story = { args: { rtl: true } };
export const Dark: Story = { globals: { appearance: 'dark' } };
export const Mobile: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } } };

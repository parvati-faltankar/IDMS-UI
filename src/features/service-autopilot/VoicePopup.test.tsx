import {expect, it, vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import VoicePopup from './VoicePopup';

vi.mock('@mui/material', async importOriginal => ({...await importOriginal<typeof import('@mui/material')>(), Portal: ({children}: {children: React.ReactNode}) => children}));

const render = (props: Partial<Parameters<typeof VoicePopup>[0]> = {}) => renderToStaticMarkup(
  <VoicePopup title="Voice" message="Listening" state="listening" onClose={() => {}} {...props}><span>child</span></VoicePopup>);
const two = [{id: 'a', label: 'Built-in mic'}, {id: 'b', label: 'Headset'}];

it('shows the active device label and hides Change with a single option', () => {
  const html = render({device: {label: 'Built-in mic', options: [two[0]!], onChange: () => {}}});
  expect(html).toContain('Using:');
  expect(html).toContain('Built-in mic');
  expect(html).not.toContain('Change');
});

it('shows Change when several devices exist, plus the hint', () => {
  const html = render({device: {label: 'Headset', options: two, onChange: () => {}}, hint: "We can't hear you"});
  expect(html).toContain('Change');
  expect(html).toContain('hear you');
});

it('uses inline bar heights when level is given while listening, CSS animation otherwise', () => {
  const live = render({level: 1});
  expect(live).toContain('height:34px');
  expect(live).toContain('height:20px');
  expect(live).not.toContain('animation-delay');
  expect(render({level: 0})).toContain('height:6px');
  expect(render()).toContain('animation-delay');
  expect(render({level: 1, state: 'processing'})).toContain('animation-delay');
});

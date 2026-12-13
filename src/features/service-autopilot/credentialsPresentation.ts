import type { CredentialServiceName, CredentialState, CredentialStatus, VoiceCheckState, VoiceSetting } from '../../../packages/service-autopilot-contracts/src/index';

export type Tone = 'success' | 'error' | 'warning' | 'default';
export const SERVICE_COPY: Record<CredentialServiceName, { title: string; area: string; purpose: string; where: string; needs: string }> = {
  elevenlabs: {
    title: 'Voice (ElevenLabs)', area: 'Voice', purpose: 'Speech to text for the mic and spoken replies.',
    where: 'elevenlabs.io → Developers → API keys', needs: 'The key needs Speech to Text and Text to Speech access.',
  },
  anthropic: {
    title: 'AI assistant (Anthropic)', area: 'AI assistant', purpose: 'Copilot answers, call scripts and recommendations.',
    where: 'console.anthropic.com → API keys', needs: 'Use a key from the workspace that has model access.',
  },
};

export function stateChip(state: CredentialState | 'checking'): { label: string; tone: Tone } {
  switch (state) {
    case 'ok': return { label: 'Working', tone: 'success' };
    case 'invalid_key': return { label: 'Key rejected', tone: 'error' };
    case 'key_id': return { label: 'Key ID, not a key', tone: 'error' };
    case 'not_configured': return { label: 'Not set', tone: 'default' };
    case 'unreachable': return { label: "Can't reach service", tone: 'warning' };
    case 'checking': return { label: 'Checking…', tone: 'default' };
    default: return { label: 'Check failed', tone: 'warning' };
  }
}

/** What a CRE sees: status and who to ask, never key details. */
export function creStatusLine(status: CredentialStatus, aiEnabled = true): string {
  const area = SERVICE_COPY[status.service].area, name = status.service === 'elevenlabs' ? 'ElevenLabs' : 'Anthropic';
  if (status.service === 'anthropic' && !aiEnabled) return `${area}: switched off. Manual work continues as normal.`;
  switch (status.state) {
    case 'ok': return `${area}: working.`;
    case 'not_configured': return `${area}: not set up. Ask your admin to add the ${name} key.`;
    case 'invalid_key': case 'key_id': return `${area}: unavailable. Ask your admin: the ${name} key was rejected.`;
    case 'unreachable': return `${area}: ${name} can't be reached from the server right now. Check the network.`;
    default: return `${area}: could not be checked. Try again shortly.`;
  }
}

export function testResultMessage(service: CredentialServiceName, state: CredentialState): { tone: Tone; text: string } {
  const name = service === 'elevenlabs' ? 'ElevenLabs' : 'Anthropic';
  switch (state) {
    case 'ok': return { tone: 'success', text: `${name} accepted this key. Choose Save & apply to use it.` };
    case 'key_id': return { tone: 'error', text: 'This is the key ID, not the key. Create a key and copy the secret shown once (it starts with sk_).' };
    case 'invalid_key': return { tone: 'error', text: `${name} rejected this key. Copy it again from ${SERVICE_COPY[service].where}.` };
    case 'unreachable': return { tone: 'warning', text: `${name} could not be reached from the server. Check the network; you can still save anyway.` };
    default: return { tone: 'warning', text: `${name} did not confirm this key. Retry, or save anyway if you are sure.` };
  }
}

export function savedMessage(service: CredentialServiceName, state: CredentialState): string {
  if (state !== 'ok') return 'Saved without confirmation. It will be used as soon as the service can be reached.';
  return service === 'elevenlabs' ? 'Saved. Voice is working again — no restart needed.' : 'Saved. The AI assistant uses the new key from the next request — no restart needed.';
}

export function checkedLine(status: CredentialStatus, now = Date.now()): string {
  const parts = [status.hint ? `Key ${status.hint}` : 'No key saved'];
  if (status.checkedAt) {
    const minutes = Math.max(0, Math.round((now - Date.parse(status.checkedAt)) / 60000));
    parts.push(minutes < 1 ? 'checked just now' : `checked ${minutes} min ago`);
  }
  return parts.join(' · ');
}

/** Tells every open Service Autopilot tab in this browser to re-check voice/AI availability. */
export const CREDENTIALS_CHANNEL = 'sa-credentials';
export function announceCredentialsChanged(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CREDENTIALS_CHANNEL);
  channel.postMessage({ at: Date.now() });
  channel.close();
}

/** One line describing which voice replies use right now. */
export function voiceLine(voice: VoiceSetting): { tone: Tone; text: string } {
  if (!voice.voiceId || voice.voiceId === voice.defaultVoiceId) return { tone: 'default', text: 'Reply voice: built-in ElevenLabs voice.' };
  switch (voice.state) {
    case 'ok': return { tone: 'success', text: `Reply voice: ${voice.voiceId}.` };
    case 'plan_required': return { tone: 'warning', text: `Reply voice ${voice.voiceId} needs a paid ElevenLabs plan. Using the built-in voice until the plan allows it.` };
    case 'not_found': return { tone: 'error', text: `Reply voice ${voice.voiceId} was not found. Using the built-in voice.` };
    case null: return { tone: 'default', text: `Reply voice: ${voice.voiceId} (not checked yet).` };
    default: return { tone: 'warning', text: `Reply voice ${voice.voiceId} could not be checked. Replies fall back to the built-in voice if needed.` };
  }
}
export function voiceTestMessage(state: VoiceCheckState): { tone: Tone; text: string } {
  switch (state) {
    case 'ok': return { tone: 'success', text: 'This voice works with your ElevenLabs plan. Choose Save voice to use it.' };
    case 'plan_required': return { tone: 'warning', text: 'This is a Voice Library voice: it needs a paid ElevenLabs plan to be used through the API. You can save it anyway; replies use the built-in voice until then.' };
    case 'not_found': return { tone: 'error', text: 'ElevenLabs has no voice with this ID for this account. Copy the ID again from ElevenLabs → Voices.' };
    case 'invalid_key': return { tone: 'error', text: 'The ElevenLabs key was rejected. Update the key first.' };
    case 'unreachable': return { tone: 'warning', text: 'ElevenLabs could not be reached. Check the network and retry.' };
    default: return { tone: 'warning', text: 'ElevenLabs did not confirm this voice. Retry.' };
  }
}

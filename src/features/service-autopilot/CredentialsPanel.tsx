import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Box, Button, Chip, Collapse, FormControlLabel, IconButton, InputAdornment, Stack, Switch, TextField, Typography } from '@mui/material';
import { Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';
import type { CredentialServiceName, CredentialStatus, CredentialsResponse, VoiceSetting } from '../../../packages/service-autopilot-contracts/src/index';
import { loadCredentials, removeCredential, saveCredentials, SettingsError, testCredential, testVoice } from './api/settingsClient';
import { SERVICE_COPY, announceCredentialsChanged, checkedLine, creStatusLine, savedMessage, stateChip, testResultMessage, voiceLine, voiceTestMessage, type Tone } from './credentialsPresentation';
import { resetVoiceStatusCache } from './VoiceInput';

type Note = { tone: Tone; text: string } | null;
const severity = (tone: Tone) => (tone === 'default' ? 'info' : tone);
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Nothing was changed.');

function CardBody({ status, aiEnabled, busy, onSave, onRemove, onToggleAi, service: forced, offline = false, extraStatus, extraAdmin }: {
  status: CredentialStatus | null; aiEnabled?: boolean; busy: boolean; service?: CredentialServiceName; offline?: boolean;
  onSave: (key: string, force: boolean) => Promise<CredentialStatus | null>; onRemove: () => Promise<void>; onToggleAi?: (on: boolean) => Promise<void>;
  extraStatus?: ReactNode; extraAdmin?: ReactNode;
}) {
  const service = status?.service ?? forced ?? 'elevenlabs', copy = SERVICE_COPY[service];
  const [open, setOpen] = useState(false), [draft, setDraft] = useState(''), [show, setShow] = useState(false);
  const [working, setWorking] = useState<'test' | 'save' | 'remove' | null>(null), [note, setNote] = useState<Note>(null);
  const [unverified, setUnverified] = useState(false), [confirmRemove, setConfirmRemove] = useState(false);
  const chip = offline ? { label: 'Restart needed', tone: 'warning' as Tone } : stateChip(status ? status.state : 'checking');
  const locked = busy || offline || working !== null;

  async function test() {
    setWorking('test'); setNote(null); setUnverified(false);
    try { const result = await testCredential(service, draft); setNote(testResultMessage(service, result.state)); if (result.warning && result.state !== 'ok') setNote(n => n && { ...n, text: `${n.text} ${result.warning}` }); }
    catch (error) { setNote({ tone: 'error', text: messageOf(error) }); }
    finally { setWorking(null); }
  }
  async function save(force = false) {
    setWorking('save'); setNote(null);
    try {
      const saved = await onSave(draft, force);
      setDraft(''); setShow(false); setUnverified(false);
      setNote({ tone: saved?.state === 'ok' ? 'success' : 'warning', text: savedMessage(service, saved?.state ?? 'error') });
    } catch (error) {
      setUnverified(error instanceof SettingsError && error.code === 'KEY_UNVERIFIED');
      setNote({ tone: error instanceof SettingsError && error.code === 'KEY_UNVERIFIED' ? 'warning' : 'error', text: messageOf(error) });
    } finally { setWorking(null); }
  }
  async function remove() {
    setWorking('remove'); setNote(null); setConfirmRemove(false);
    try { await onRemove(); setNote({ tone: 'default', text: `Key removed. ${copy.area} is now switched off until a new key is saved.` }); }
    catch (error) { setNote({ tone: 'error', text: messageOf(error) }); }
    finally { setWorking(null); }
  }

  return <Box className="sa-key-card" component="section" aria-label={copy.title}>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>{copy.title}</Typography>
      <Chip size="small" label={chip.label} color={chip.tone} variant={chip.tone === 'default' ? 'outlined' : 'filled'} />
    </Stack>
    <Typography variant="body2" color="text.secondary">{copy.purpose}</Typography>
    {status && <Typography variant="body2" className="sa-key-card__status" role="status">{creStatusLine(status, aiEnabled ?? true)}</Typography>}
    {status && <Typography variant="caption" color="text.secondary">{checkedLine(status)}</Typography>}
    {extraStatus}
    {status?.source === 'environment' && <Alert severity="info" sx={{ mt: 1 }}>This key was set outside the .env file when the server started. Saving here works now, but after a restart the outside value wins — change it there too.</Alert>}
    <Box sx={{ mt: 1 }}>
      <Button size="small" startIcon={<KeyRound size={14} />} aria-expanded={open} onClick={() => { if (open) { setDraft(''); setShow(false); setUnverified(false); setConfirmRemove(false); } setOpen(v => !v); }}>{open ? 'Hide key settings' : 'Admin · Update key'}</Button>
    </Box>
    <Collapse in={open} unmountOnExit>
      <Stack spacing={1.25} sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">Get it from {copy.where}. {copy.needs} The key is checked before it is saved and is never shown again.</Typography>
        <TextField size="small" fullWidth label={`New ${service === 'elevenlabs' ? 'ElevenLabs' : 'Anthropic'} key`} type={show ? 'text' : 'password'} value={draft}
          onChange={event => { setDraft(event.target.value); setNote(null); setUnverified(false); }} disabled={locked}
          slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false, maxLength: 300, 'data-lpignore': 'true', 'data-1p-ignore': 'true' },
            input: { endAdornment: <InputAdornment position="end"><IconButton size="small" aria-label={show ? 'Hide key' : 'Show key'} onClick={() => setShow(v => !v)} edge="end">{show ? <EyeOff size={16} /> : <Eye size={16} />}</IconButton></InputAdornment> } }} />
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button size="small" variant="outlined" disabled={locked || !draft.trim()} onClick={() => void test()}>{working === 'test' ? 'Testing…' : 'Test'}</Button>
          <Button size="small" variant="contained" disabled={locked || !draft.trim()} onClick={() => void save()}>{working === 'save' ? 'Saving…' : 'Save & apply'}</Button>
          {unverified && <Button size="small" color="warning" disabled={locked} onClick={() => void save(true)}>Save anyway</Button>}
          {status?.configured && !confirmRemove && <Button size="small" color="error" disabled={locked} onClick={() => setConfirmRemove(true)}>Remove key</Button>}
        </Stack>
        {confirmRemove && <Alert severity="warning" action={<Stack direction="row" spacing={1}><Button size="small" color="error" onClick={() => void remove()}>Remove</Button><Button size="small" onClick={() => setConfirmRemove(false)}>Cancel</Button></Stack>}>
          Remove the {service === 'elevenlabs' ? 'ElevenLabs' : 'Anthropic'} key? {copy.area} stops working for everyone until a new key is saved.</Alert>}
        {onToggleAi && <FormControlLabel control={<Switch checked={!!aiEnabled} disabled={locked} onChange={(_e, on) => { setWorking('save'); setNote(null); void onToggleAi(on).catch(error => setNote({ tone: 'error', text: messageOf(error) })).finally(() => setWorking(null)); }} />}
          label={aiEnabled ? 'Use AI assistant (on)' : 'Use AI assistant (off — manual work only)'} />}
      </Stack>
      {extraAdmin}
    </Collapse>
    {note && <Alert severity={severity(note.tone)} sx={{ mt: 1 }} role="status">{note.text}</Alert>}
  </Box>;
}

/** Voice and AI service keys, first on Settings & Integration. Applies changes without restarting the backend. */
export default function CredentialsPanel({ onChanged, initial = null }: { onChanged?: () => void; initial?: CredentialsResponse | null }) {
  const [data, setData] = useState<CredentialsResponse | null>(initial), [error, setError] = useState(''), [loading, setLoading] = useState(!initial), [offline, setOffline] = useState(false);
  async function refresh(force: boolean, signal?: AbortSignal) {
    setLoading(true); setError('');
    try { const next = await loadCredentials(force, signal); if (!signal?.aborted) { setData(next); setOffline(false); } }
    catch (e) { if (!signal?.aborted) { const down = e instanceof SettingsError && (e.code === 'NOT_AVAILABLE' || e.code === 'OFFLINE'); setOffline(down); setError(down ? '' : messageOf(e)); } }
    finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(() => { if (initial) return; const controller = new AbortController(); void refresh(false, controller.signal); return () => controller.abort(); }, []);
  function applied(next: CredentialsResponse) {
    setData(next); resetVoiceStatusCache(); announceCredentialsChanged(); onChanged?.();
  }
  const save = (service: CredentialServiceName) => async (key: string, force: boolean) => {
    const next = await saveCredentials(service === 'elevenlabs' ? { elevenlabsKey: key, force } : { anthropicKey: key, force });
    applied(next); return next[service];
  };
  const remove = (service: CredentialServiceName) => async () => { applied(await removeCredential(service)); };
  const toggleAi = async (on: boolean) => { applied(await saveCredentials({ enableAi: on })); };

  return <Box className="sa-keys" component="section" aria-labelledby="sa-keys-title" sx={{ my: 2 }}>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
      <Box><Typography variant="h6" id="sa-keys-title">Voice & AI services</Typography>
        <Typography variant="body2" color="text.secondary">Key changes apply immediately for everyone — no restart, and work in progress is not interrupted.</Typography></Box>
      <Button size="small" startIcon={<RefreshCw size={14} />} disabled={loading} onClick={() => void refresh(true)}>{loading ? 'Checking…' : 'Check again'}</Button>
    </Stack>
    {offline && <Alert severity="warning" sx={{ mb: 1 }}>The backend running now is an older build without key management, or it is not running. Restart the Service Autopilot backend once, then choose Check again. Nothing has been saved.</Alert>}
    {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
    <Box className="sa-keys__grid">
      <CardBody service="elevenlabs" offline={offline} status={data?.elevenlabs ?? null} busy={loading && !data} onSave={save('elevenlabs')} onRemove={remove('elevenlabs')}
        extraStatus={data?.voice ? <VoiceLine voice={data.voice} /> : null}
        extraAdmin={data?.voice && !offline ? <VoiceSettings voice={data.voice} keyReady={!!data.elevenlabs.configured} onSaved={applied} /> : null} />
      <CardBody service="anthropic" offline={offline} status={data?.anthropic ?? null} aiEnabled={data?.aiEnabled ?? false} busy={loading && !data} onSave={save('anthropic')} onRemove={remove('anthropic')} onToggleAi={toggleAi} />
    </Box>
  </Box>;
}

function VoiceLine({ voice }: { voice: VoiceSetting }) {
  const line = voiceLine(voice);
  return <Typography variant="caption" sx={{ color: line.tone === 'error' ? 'error.main' : line.tone === 'warning' ? 'warning.dark' : 'text.secondary' }}>{line.text}</Typography>;
}

/** Voice ID for spoken replies. Library voices need a paid ElevenLabs plan; until then replies use the built-in voice. */
function VoiceSettings({ voice, keyReady, onSaved }: { voice: VoiceSetting; keyReady: boolean; onSaved: (next: CredentialsResponse) => void }) {
  const [draft, setDraft] = useState(voice.voiceId ?? ''), [working, setWorking] = useState<'test' | 'save' | null>(null);
  const [note, setNote] = useState<Note>(null), [canForce, setCanForce] = useState(false);
  useEffect(() => { setDraft(voice.voiceId ?? ''); }, [voice.voiceId]);
  const id = draft.trim(), unchanged = id === (voice.voiceId ?? '');
  async function test() {
    setWorking('test'); setNote(null);
    try { const result = await testVoice(id); setNote(voiceTestMessage(result.state)); setCanForce(result.state === 'plan_required' || result.state === 'unreachable' || result.state === 'error'); }
    catch (error) { setNote({ tone: 'error', text: messageOf(error) }); }
    finally { setWorking(null); }
  }
  async function save(value: string, force = false) {
    setWorking('save'); setNote(null);
    try {
      const next = await saveCredentials({ elevenlabsVoiceId: value, force });
      onSaved(next); setCanForce(false);
      setNote({ tone: next.voice.state === 'plan_required' ? 'warning' : 'success', text: !value ? 'Saved. Replies use the built-in voice.' : next.voice.state === 'ok' ? 'Saved. Spoken replies now use this voice — no restart needed.' : 'Saved. Replies use the built-in voice until your ElevenLabs plan allows this voice, then switch automatically.' });
    } catch (error) {
      const code = error instanceof SettingsError ? error.code : '';
      setCanForce(code === 'VOICE_NEEDS_PLAN' || code === 'VOICE_UNVERIFIED');
      setNote({ tone: code === 'VOICE_NEEDS_PLAN' || code === 'VOICE_UNVERIFIED' ? 'warning' : 'error', text: messageOf(error) });
    } finally { setWorking(null); }
  }
  const locked = working !== null || !keyReady;
  return <Stack spacing={1} sx={{ mt: 2, pt: 1.5, borderTop: '1px solid var(--color-border)' }}>
    <Typography variant="subtitle2" component="h4">Reply voice</Typography>
    <Typography variant="caption" color="text.secondary">Paste a voice ID from ElevenLabs → Voices. Leave empty for the built-in voice. Voice Library voices need a paid ElevenLabs plan; the free plan supports the built-in voices only.{keyReady ? '' : ' Save a working key first.'}</Typography>
    <TextField size="small" fullWidth label="ElevenLabs voice ID" value={draft} disabled={locked} placeholder={voice.defaultVoiceId}
      onChange={event => { setDraft(event.target.value); setNote(null); setCanForce(false); }}
      slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false, maxLength: 60 } }} />
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button size="small" variant="outlined" disabled={locked || !id} onClick={() => void test()}>{working === 'test' ? 'Testing…' : 'Test voice'}</Button>
      <Button size="small" variant="contained" disabled={locked || unchanged} onClick={() => void save(id)}>{working === 'save' ? 'Saving…' : 'Save voice'}</Button>
      {canForce && <Button size="small" color="warning" disabled={locked || !id} onClick={() => void save(id, true)}>Save anyway</Button>}
      {voice.voiceId && <Button size="small" disabled={locked} onClick={() => { setDraft(''); void save(''); }}>Use built-in voice</Button>}
    </Stack>
    {note && <Alert severity={severity(note.tone)} role="status">{note.text}</Alert>}
  </Stack>;
}

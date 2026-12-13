import {useEffect, useRef, useState} from 'react';
import {Box, Button, CircularProgress, IconButton, Tooltip, Typography} from '@mui/material';
import {Keyboard, Mic, RotateCcw, Square, X} from 'lucide-react';
import {acquireVoiceInput, acquireVoiceInputAsync, releaseVoiceInput, subscribeVoiceOwner} from '../../components/common/voiceInputOwnership';
import {loadVoiceStatus, transcribeVoice, type VoiceStatus} from './api/voiceClient';
import {encodeVoiceWav} from './voiceAudio';
import VoicePopup from './VoicePopup';
import {mediaError, startRealtimeVoice, VoiceStageError, type VoiceStage} from './realtimeVoice';
import {CREDENTIALS_CHANNEL} from './credentialsPresentation';

type Phase = 'idle' | 'connecting' | 'recording' | 'transcribing';
type Props = {
  onTranscript: (text: string) => boolean;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  active?: boolean;
  identity: string;
  presentation?: 'inline'|'popup';
  /** Kept for compatibility. The greeting is shown as text only: spoken audio before the microphone opens cost 1–3 s and a TTS call, and after it opens the microphone would hear it. */
  /** Spoken greeting played before the microphone opens (so it is never transcribed). Failure falls through to listening. */
  prepareGreeting?: (signal:AbortSignal,owner:string)=>Promise<void>;
  greetingText?: string;
  onBeforeStart?: ()=>void;
  startSignal?:number;
  onSessionClose?:()=>void;
  /** "Type instead": the host focuses its text box. */
  onTypeInstead?:()=>void;
};

const DEVICE_KEY = 'sa-voice-device';
const SILENCE_MS = 10000, SILENCE_LEVEL = 0.03;
// Voice availability is shared by every mic on the page. A failure is re-checked after 30 s (and on a mic click or a key save),
// so open CRE screens recover on their own once an admin fixes the key; a working status is re-checked after 5 minutes.
export const STATUS_OK_MS = 5 * 60_000, STATUS_RETRY_MS = 30_000;
let statusCache: {at: number; promise: Promise<VoiceStatus>; value?: VoiceStatus} | null = null;
const voiceStatus = (fresh = false): Promise<VoiceStatus> => {
  const now = Date.now(), cached = statusCache;
  if (!fresh && cached && (!cached.value || now - cached.at < (statusBlockReason(cached.value) ? STATUS_RETRY_MS : STATUS_OK_MS))) return cached.promise;
  const entry: {at: number; promise: Promise<VoiceStatus>; value?: VoiceStatus} = {at: now, promise: Promise.resolve({configured: true, state: 'unknown', checkedAt: null})};
  entry.promise = loadVoiceStatus(AbortSignal.timeout(9000)).catch(() => ({configured: true, state: 'unknown', checkedAt: null} as VoiceStatus)).then(value => { entry.value = value; return value; });
  statusCache = entry;
  return entry.promise;
};
/** Forget the cached status (after a key change, and in tests). */
export const resetVoiceStatusCache = () => { statusCache = null; };
export function statusBlockReason(status: VoiceStatus | null): string {
  if (!status) return '';
  if (status.state === 'not_configured') return 'Voice is not set up on this server. You can type your message.';
  if (status.state === 'invalid_key') return 'Voice service sign-in failed: the ElevenLabs key was rejected. Ask your admin to update it. You can type meanwhile.';
  return '';
}
/** Stages where a recorded (non-live) attempt can still work: live streaming is blocked but HTTPS uploads are not. */
export const fallbackStages: ReadonlySet<VoiceStage> = new Set(['connection', 'timeout']);
const savedDevice = () => { try { return localStorage.getItem(DEVICE_KEY) ?? undefined; } catch { return undefined; } };
const saveDevice = (id: string) => { try { if (id) localStorage.setItem(DEVICE_KEY, id); else localStorage.removeItem(DEVICE_KEY); } catch { /* private mode */ } };

export default function VoiceInput({onTranscript, onBusyChange, disabled = false, active = true, identity, presentation='inline',onBeforeStart,startSignal=0,onSessionClose,onTypeInstead,prepareGreeting,greetingText}: Props) {
  const [phase, setPhase] = useState<Phase>('idle'), [elapsed, setElapsed] = useState(0), [message, setMessage] = useState('');
  const [popupOpen,setPopupOpen]=useState(false),trigger=useRef<HTMLButtonElement|null>(null);
  const [liveText,setLiveText]=useState(''),[level,setLevel]=useState(0),[hint,setHint]=useState(''),[fallback,setFallback]=useState(false);
  const [device,setDevice]=useState<{id:string;label:string}|null>(null),[devices,setDevices]=useState<{id:string;label:string}[]>([]);
  const [status,setStatus]=useState<VoiceStatus|null>(null),[greeting,setGreeting]=useState(false);
  const callbacks = useRef({onTranscript, onBusyChange}); callbacks.current = {onTranscript, onBusyChange};
  const state = useRef({generation: 0, recorder: null as MediaRecorder | null, stream: null as MediaStream | null,
    context: null as AudioContext | null, request: null as AbortController | null,
    timer: undefined as ReturnType<typeof setTimeout> | undefined, ticker: undefined as ReturnType<typeof setInterval> | undefined,
    retry: null as Blob | null, owner: `elevenlabs-${Math.random().toString(36).slice(2)}`, busy: false,live:null as {cancel:()=>void}|null,
    heard: 0, listeningSince: 0, listening: false, liveReady: false, checking: false});
  const blockReason = statusBlockReason(status);
  const mounted = useRef(true), allowed = useRef({active, disabled}); allowed.current = {active, disabled};
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function transition(next: Phase) {
    state.current.busy = next !== 'idle'; setPhase(next); callbacks.current.onBusyChange?.(next !== 'idle');
  }
  function releaseMicrophone(releaseOwner=true) {
    const current = state.current;
    clearTimeout(current.timer); clearInterval(current.ticker);
    current.stream?.getTracks().forEach(track => track.stop()); current.stream = null;
    if(releaseOwner)releaseVoiceInput(current.owner);
  }
  /** Stops everything. `keepOwner` holds the microphone claim while an error popup is open, so background listeners don't restart and race a Retry. */
  function cancel(update = true, keepOwner = false) {
    const current = state.current; current.generation++; current.retry = null;
    current.request?.abort(); current.request = null;
    current.live?.cancel();current.live=null;
    if (current.recorder) {
      current.recorder.onstop = null; current.recorder.ondataavailable = null; current.recorder.onerror = null;
      if (current.recorder.state !== 'inactive') current.recorder.stop(); current.recorder = null;
    }
    releaseMicrophone(!keepOwner); void current.context?.close().catch(() => {}); current.context = null;
    current.busy = false; callbacks.current.onBusyChange?.(false);
    current.listening = false; current.liveReady = false; current.heard = 0;
    setLevel(0); setHint('');
    if (update) { setPhase('idle'); setMessage(''); setElapsed(0); setPopupOpen(false);setLiveText('');setFallback(false); }
  }
  function fail(error: unknown, token: number) {
    if (token !== state.current.generation) return;
    const stage = error instanceof VoiceStageError ? error.stage : 'audio-engine';
    // Diagnosable from DevTools; never logs tokens, keys or transcripts.
    console.warn('[voice]', stage, error instanceof VoiceStageError ? error.detail : error instanceof Error ? error.name : 'unknown');
    cancel(true, presentation === 'popup');
    setMessage(error instanceof VoiceStageError ? error.message : 'Voice input could not start. Retry or type your message.');
    setPopupOpen(presentation === 'popup');
  }
  function closeSession() { cancel(); releaseVoiceInput(state.current.owner); }
  useEffect(() => {
    cancel();
    const unsubscribe = subscribeVoiceOwner(owner => { if (owner && owner !== state.current.owner && state.current.busy) cancel(); });
    return () => { unsubscribe(); cancel(false); releaseVoiceInput(state.current.owner); };
  }, [identity]);
  useEffect(() => { if (!active || disabled) closeSession(); }, [active, disabled]);
  useEffect(() => { let live = true; void voiceStatus().then(value => { if (live) setStatus(value); }); return () => { live = false; }; }, []);
  // While blocked, re-check quietly so the mic comes back by itself after an admin fixes the key.
  useEffect(() => {
    if (!blockReason) return;
    let live = true; const timer = window.setTimeout(() => { void voiceStatus().then(value => { if (live) setStatus(value); }); }, STATUS_RETRY_MS + 500);
    return () => { live = false; window.clearTimeout(timer); };
  }, [status]);
  // A key saved on Settings & Integration (any tab of this browser) re-checks at once.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    let live = true; const channel = new BroadcastChannel(CREDENTIALS_CHANNEL);
    channel.onmessage = (event: MessageEvent<{at?: unknown}>) => {
      const at = Number(event.data?.at) || Date.now();
      void voiceStatus(!statusCache || statusCache.at < at).then(value => { if (live) setStatus(value); });
    };
    return () => { live = false; channel.close(); };
  }, []);
  useEffect(()=>{if(startSignal&&active&&!disabled)void start();},[startSignal]);

  async function listDevices() {
    try {
      const all = await navigator.mediaDevices?.enumerateDevices?.() ?? [];
      setDevices(all.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications').map((d, i) => ({id: d.deviceId, label: d.label || `Microphone ${i + 1}`})));
    } catch { setDevices([]); }
  }
  function startTicker(limit = 60) {
    const began = performance.now(); state.current.listeningSince = Date.now(); state.current.heard = 0;
    clearInterval(state.current.ticker);
    state.current.ticker = setInterval(() => {
      setElapsed(Math.min(limit, Math.floor((performance.now() - began) / 1000)));
      if (!state.current.heard && Date.now() - state.current.listeningSince > SILENCE_MS) setHint('We can’t hear you. Check that your headset is not muted, or switch microphone.');
    }, 250);
  }
  function onLevel(value: number) {
    setLevel(value);
    if (value > SILENCE_LEVEL && state.current.listening) { state.current.heard = Date.now(); setHint(''); }
  }

  async function upload(audio: Blob, token: number) {
    transition('transcribing'); setMessage('');
    const controller = new AbortController(); state.current.request = controller; let failed = false;
    try {
      const text = await transcribeVoice(audio, controller.signal);
      if (token !== state.current.generation) return;
      if (!callbacks.current.onTranscript(text)) {
        setMessage('Your recording exceeds the text limit. Shorten the draft or recording, then retry.'); return;
      }
      state.current.retry = null; setMessage(presentation === 'popup' ? '' : 'Review and edit your words before sending.');
      setPopupOpen(false); setFallback(false);
    } catch (error) {
      if (token === state.current.generation) { failed = true; setMessage(error instanceof Error ? error.message : 'Could not transcribe. Retry or type your message.'); setPopupOpen(presentation === 'popup'); }
    } finally {
      // In the popup, an error keeps the microphone claim until the popup closes, so the header wake word cannot race a Retry.
      if (token === state.current.generation) { state.current.request = null; if (!(failed && presentation === 'popup')) releaseVoiceInput(state.current.owner);transition('idle'); }
    }
  }
  function stop() {
    const recorder = state.current.recorder;
    if (recorder?.state === 'recording') { transition('transcribing'); recorder.stop(); releaseMicrophone(false); }
  }

  /** Recorded path: inline inputs always; popup only as the fallback when live streaming is blocked. */
  async function record(token: number) {
    if (typeof MediaRecorder === 'undefined') throw new VoiceStageError('unsupported', 'Voice input is not supported in this browser. You can type your message.');
    const context = new AudioContext(); state.current.context = context;
    // The context may be created after an await (handoff, fallback): resume it so the level meter and capture run in every browser.
    void context.resume().catch(() => {});
    let stream: MediaStream;
    try { const id = savedDevice(); stream = await navigator.mediaDevices.getUserMedia({audio: id ? {deviceId: {exact: id}} : true}).catch(error => { if (id && error?.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({audio: true}); throw error; }); }
    catch (error) { throw mediaError(error); }
    if (token !== state.current.generation) { stream.getTracks().forEach(track => track.stop()); return; }
    state.current.stream = stream;
    const track = stream.getAudioTracks()[0]; if (track) setDevice({id: track.getSettings?.().deviceId ?? '', label: track.label || 'Default microphone'});
    if (typeof context.createAnalyser === 'function') {
      const analyser = context.createAnalyser(); analyser.fftSize = 512; context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const meter = setInterval(() => { if (state.current.stream !== stream) { clearInterval(meter); return; } analyser.getFloatTimeDomainData(samples); let sum = 0; for (const v of samples) sum += v * v; onLevel(Math.min(1, Math.sqrt(sum / samples.length) * 4)); }, 80);
    }
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined);
    state.current.recorder = recorder;
    const chunks: Blob[] = []; let size = 0;
    recorder.ondataavailable = event => {
      if (token !== state.current.generation) return;
      size += event.data.size;
      if (size > 10 * 1024 * 1024) { cancel(); setMessage('Recording is too large. Record a shorter message or type it.'); return; }
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => { cancel(); setMessage('Recording failed. Try again or type your message.'); };
    recorder.onstop = () => {
      releaseMicrophone(false); state.current.recorder = null; setLevel(0);
      if (token !== state.current.generation) return;
      transition('transcribing');
      void (async () => {
        try {
          const recorded = new Blob(chunks, {type: recorder.mimeType});
          if (!recorded.size) throw new Error('No speech recorded. Try again or type your message.');
          const decoded = await context.decodeAudioData(await recorded.arrayBuffer());
          if (token !== state.current.generation) return;
          if (decoded.duration < 0.1) throw new Error('No speech recorded. Try again or type your message.');
          const wav = encodeVoiceWav(decoded); state.current.retry = wav;
          chunks.length = 0;
          void context.close().catch(() => {}); state.current.context = null;
          await upload(wav, token);
        } catch (error) {
          if (token === state.current.generation) { if (presentation !== 'popup') releaseVoiceInput(state.current.owner);transition('idle'); setMessage(error instanceof Error ? error.message : 'Recording failed. Try again or type your message.'); setPopupOpen(presentation === 'popup'); }
        } finally {
          void context.close().catch(() => {});
          if (state.current.context === context) state.current.context = null;
        }
      })();
    };
    recorder.start(250); transition('recording'); startTicker(); state.current.listening = true;
    state.current.timer = setTimeout(stop, 60000);
  }

  async function start(deviceOverride?: string) {
    if (state.current.busy || disabled || !active) return;
    if (blockReason) {
      if (state.current.checking) return;
      state.current.checking = true; const generation = state.current.generation;
      const fresh = await voiceStatus(true).finally(() => { state.current.checking = false; });
      // Unmounted, closed or re-keyed while checking: never open the microphone afterwards.
      if (!mounted.current || generation !== state.current.generation) return;
      setStatus(fresh);
      const reason = statusBlockReason(fresh);
      if (reason) { setMessage(reason); setPopupOpen(presentation === 'popup'); return; }
      if (state.current.busy || !allowed.current.active || allowed.current.disabled) return;
    }
    onBeforeStart?.();
    cancel(); const token = state.current.generation;
    setPopupOpen(presentation==='popup');
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setMessage('Voice input is not supported in this browser. You can type your message.'); return;
    }
    transition('connecting');
    if (prepareGreeting && presentation === 'popup') {
      const spoken = new AbortController(); state.current.request = spoken; setGreeting(true);
      try { await prepareGreeting(spoken.signal, state.current.owner); } catch { /* the greeting is optional; listening continues */ }
      finally { setGreeting(false); }
      if (token !== state.current.generation) return;
      if (state.current.request === spoken) state.current.request = null;
    }
    try {
      // Wait (bounded) until the header wake-word listener has really released the microphone.
      await acquireVoiceInputAsync(state.current.owner);
      if (token !== state.current.generation) return;
      if (presentation !== 'popup') { await record(token); return; }
      const request = new AbortController(); state.current.request = request;
      try {
        const live = await startRealtimeVoice(request.signal, {
          partial:text=>{if(token===state.current.generation){setLiveText(text);state.current.heard=Date.now();setHint('');}},
          level:onLevel,
          device:info=>{if(token===state.current.generation){setDevice({id:info.deviceId,label:info.label});void listDevices();}},
          ready:()=>{if(token!==state.current.generation)return;state.current.liveReady=true;state.current.listening=true;state.current.heard=0;transition('recording');startTicker();},
          final:text=>{
            if(token!==state.current.generation)return;
            state.current.live=null;state.current.request=null;releaseMicrophone();transition('idle');setPopupOpen(false);setLiveText('');setMessage('');setLevel(0);setHint('');
            if(!callbacks.current.onTranscript(text)){acquireVoiceInput(state.current.owner);setMessage('Your question is too long. Please ask a shorter question.');setPopupOpen(true);}
          },
          error:(text,stage)=>{
            if(token!==state.current.generation)return;
            // Live streaming blocked (proxy/firewall) before any words: switch to a recorded attempt automatically.
            // Only when the live session never started (blocked socket), never after it was ready (e.g. silence).
            if(stage&&fallbackStages.has(stage)&&!state.current.liveReady){void recordFallback(token);return;}
            fail(new VoiceStageError(stage??'connection',text),token);
          },
        }, {deviceId: deviceOverride ?? savedDevice()});
        if(token===state.current.generation)state.current.live=live;else live.cancel();
      } catch (error) {
        if (request.signal.aborted || token !== state.current.generation) return;
        if (error instanceof VoiceStageError && fallbackStages.has(error.stage)) { await recordFallback(token); return; }
        throw error;
      }
    } catch (error) {
      fail(error, token);
    }
  }
  async function recordFallback(token: number) {
    if (token !== state.current.generation) return;
    // Release the live session completely (tracks, context, socket) before opening the recorder: never two captures at once.
    state.current.request?.abort(); state.current.request = null; state.current.live?.cancel(); state.current.live = null;
    releaseMicrophone(false); clearInterval(state.current.ticker); setLiveText(''); setFallback(true);
    state.current.heard = 0; state.current.listening = false; state.current.liveReady = false;
    const next = ++state.current.generation; acquireVoiceInput(state.current.owner);
    try { await record(next); } catch (error) { fail(error, next); }
  }
  function changeDevice(id: string) {
    saveDevice(id);
    if (!state.current.busy) return;
    // During the recorded fallback, stay in recording mode on the new microphone instead of retrying the blocked live connection.
    if (fallback) { cancel(true, true); setFallback(true); setPopupOpen(true); const token = state.current.generation; acquireVoiceInput(state.current.owner); void record(token).catch(error => fail(error, token)); return; }
    cancel(true, true); void start(id);
  }

  const statusLine = phase === 'recording' ? `${fallback ? 'Recording' : 'Listening'} ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')} / 1:00` : '';
  const micTooltip = blockReason || 'Speak in English or Hindi';
  return <Box sx={{display: 'contents'}}><Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0}}>
    {phase === 'idle' || presentation==='popup' ? <Tooltip title={micTooltip}><span><IconButton ref={trigger} size="small" aria-label={blockReason ? `Voice input unavailable: ${blockReason}` : 'Start voice input'} color={phase==='recording'?'error':'default'} disabled={disabled||!active||phase!=='idle'} onClick={() => void start()}><Mic size={19}/></IconButton></span></Tooltip>
      : <><Typography variant="caption" role="status" sx={{color: phase === 'recording' ? 'error.main' : 'text.secondary', whiteSpace: 'nowrap'}}>
        {phase === 'recording' ? `Recording ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')} / 1:00` : phase === 'connecting' ? 'Allow microphone…' : 'Transcribing…'}
      </Typography>{phase === 'recording' ? <IconButton size="small" color="error" aria-label="Stop recording" onClick={stop}><Square size={16}/></IconButton> : <CircularProgress size={16} aria-label="Voice input in progress"/>}
      <IconButton size="small" aria-label="Cancel voice input" onClick={() => closeSession()}><X size={16}/></IconButton></>}
    </Box>{phase === 'idle' && message && !popupOpen && <Box sx={{flexBasis: '100%', width: '100%', order: 3}}><Typography variant="caption" role="status" sx={{color: 'text.secondary'}}>{message}</Typography>
      {state.current.retry && <Button size="small" disabled={disabled} startIcon={<RotateCcw size={12}/>} onClick={() => { if (state.current.retry) void upload(state.current.retry, state.current.generation); }}>Retry</Button>}</Box>}
    {presentation==='popup'&&popupOpen&&<VoicePopup
      title={phase==='connecting'?(greeting&&greetingText?greetingText:'What would you like to do today?'):phase==='recording'?(fallback?'Recording':'Listening'):phase==='transcribing'?'Understanding your question':'Voice input'} liveText={liveText}
      message={phase==='connecting'?(greeting?'Speaking… the microphone opens right after.':'Starting the microphone…'):phase==='recording'?(fallback?`Live voice is blocked on this network, so we are recording instead. Tap Stop when you finish. ${statusLine}`:statusLine):phase==='transcribing'?'Preparing your words…':message}
      state={phase==='recording'?'listening':phase==='transcribing'||phase==='connecting'?'processing':'error'}
      level={phase==='recording'?level:undefined} hint={phase==='recording'?hint:undefined}
      device={device&&phase!=='idle'?{label:device.label,options:devices,onChange:changeDevice,disabled:phase!=='recording'}:null}
      onClose={()=>{closeSession();onSessionClose?.();trigger.current?.focus();}}>
      {phase==='connecting'||phase==='transcribing'?<CircularProgress size={20} aria-label="Voice input in progress"/>:null}
      {phase==='recording'&&fallback&&<Button color="error" startIcon={<Square size={14}/>} onClick={stop}>Stop</Button>}
      {phase==='idle'&&<>
        <Button variant="contained" startIcon={<RotateCcw size={14}/>} onClick={()=>{if(!blockReason&&state.current.retry)void upload(state.current.retry,state.current.generation);else void start();}}>{blockReason?'Check again':'Retry'}</Button>
        {onTypeInstead&&<Button startIcon={<Keyboard size={14}/>} onClick={()=>{closeSession();onSessionClose?.();onTypeInstead();}}>Type instead</Button>}
      </>}
    </VoicePopup>}
  </Box>;
}

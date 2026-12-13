import {afterEach,expect,it,vi} from 'vitest';
import {createVoicePlayback,type PlaybackState} from './voicePlayback';
import {abortVoiceRecognition,isCurrentVoiceRecognition,acquireVoiceInput,currentVoiceOwner,releaseVoiceInput} from '../../components/common/voiceInputOwnership';

afterEach(()=>{const owner=currentVoiceOwner();if(owner)releaseVoiceInput(owner);vi.useRealTimers();});
const mp3=new Blob(['ID3synthetic-test-audio'],{type:'audio/mpeg'});
class AudioDouble {
  src='';onended:(()=>void)|null=null;onerror:(()=>void)|null=null;
  play=vi.fn<()=>Promise<void>>().mockResolvedValue();pause=vi.fn();load=vi.fn();removeAttribute=vi.fn();
}
function setup(){
  const audio=new AudioDouble(),speech=vi.fn().mockResolvedValue(mp3),revoke=vi.fn(),states:PlaybackState[]=[];
  const player=createVoicePlayback(state=>states.push(state),{speech,audio:()=>audio as unknown as HTMLAudioElement,url:()=> 'blob:voice-test',revoke});
  return {player,audio,speech,revoke,states};
}

it('recognizer is invalidated before abort can synchronously emit an error',()=>{
  let errors=0;const recognition={abort(){if(isCurrentVoiceRecognition(ref.current,recognition))errors++;}};
  const ref:{current:typeof recognition|null}={current:recognition};
  abortVoiceRecognition(ref);expect(ref.current).toBeNull();expect(errors).toBe(0);
});
it('late old recognizer callbacks cannot clear a replacement or run while the assistant owns audio',()=>{
  const old={},replacement={};expect(isCurrentVoiceRecognition(replacement,old)).toBe(false);
  expect(isCurrentVoiceRecognition(replacement,replacement)).toBe(true);
  acquireVoiceInput('capture');expect(isCurrentVoiceRecognition(replacement,replacement)).toBe(false);
  releaseVoiceInput('capture');expect(isCurrentVoiceRecognition(replacement,replacement)).toBe(true);
});
it('spoken reply owns audio, completes, revokes URL and releases playback resources',async()=>{
  const t=setup();const finished=t.player.play('Actual answer');
  await vi.waitFor(()=>expect(t.audio.play).toHaveBeenCalledOnce());
  expect(currentVoiceOwner()).toMatch(/^voice-reply-/);expect(t.states.some(s=>s.phase==='speaking')).toBe(true);
  t.audio.onended?.();await finished;
  expect(t.audio.pause).toHaveBeenCalled();expect(t.audio.removeAttribute).toHaveBeenCalledWith('src');
  expect(t.revoke).toHaveBeenCalledWith('blob:voice-test');expect(currentVoiceOwner()).toBeNull();
  expect(t.states.at(-1)?.phase).toBe('idle');t.player.dispose();
});
it('cancel during speech generation rejects late results without starting audio',async()=>{
  let deliver!:(blob:Blob)=>void;let signal:AbortSignal|undefined;const audio=new AudioDouble();
  const player=createVoicePlayback(()=>{},{audio:()=>audio as unknown as HTMLAudioElement,speech:(_text,s)=>{signal=s;return new Promise(resolve=>{deliver=resolve;});}});
  const result=player.play('Actual answer').catch(error=>error);player.stop();deliver(mp3);
  expect((await result).name).toBe('AbortError');expect(signal?.aborted).toBe(true);expect(audio.play).not.toHaveBeenCalled();expect(currentVoiceOwner()).toBeNull();player.dispose();
});
it('starting a new recording interrupts playback without releasing the new owner',async()=>{
  const t=setup();const result=t.player.play('Answer').catch(error=>error);
  await vi.waitFor(()=>expect(t.audio.play).toHaveBeenCalledOnce());acquireVoiceInput('new-capture');
  expect((await result).name).toBe('AbortError');expect(t.audio.pause).toHaveBeenCalled();expect(currentVoiceOwner()).toBe('new-capture');t.player.dispose();
});
it('greeting uses the capture owner and leaves it held for recording',async()=>{
  const t=setup();acquireVoiceInput('capture');const finished=t.player.play('What would you like to do today?',{owner:'capture',quiet:true});
  await vi.waitFor(()=>expect(t.audio.play).toHaveBeenCalledOnce());t.audio.onended?.();await finished;
  expect(currentVoiceOwner()).toBe('capture');expect(t.states).toEqual([]);t.player.dispose();
});
it('browser autoplay refusal offers Play and reuses the same audio on user retry',async()=>{
  const t=setup();t.audio.play.mockRejectedValueOnce(new DOMException('Blocked','NotAllowedError'));
  await expect(t.player.play('Answer')).rejects.toThrow('Blocked');expect(t.states.at(-1)?.phase).toBe('blocked');
  const finished=t.player.play('Answer');await vi.waitFor(()=>expect(t.audio.play).toHaveBeenCalledTimes(2));t.audio.onended?.();await finished;
  expect(t.speech).toHaveBeenCalledOnce();expect(t.revoke).toHaveBeenCalledTimes(2);t.player.dispose();
});
it('closing the conversation during playback aborts audio and suppresses later state updates',async()=>{
  const t=setup();const result=t.player.play('Answer').catch(error=>error);
  await vi.waitFor(()=>expect(t.audio.play).toHaveBeenCalledOnce());const count=t.states.length;t.player.dispose();
  expect((await result).name).toBe('AbortError');expect(t.states).toHaveLength(count);expect(t.revoke).toHaveBeenCalledOnce();expect(currentVoiceOwner()).toBeNull();
});
it('cancelling a greeting via the capture signal cannot start recording audio playback later',async()=>{
  const t=setup(),controller=new AbortController();acquireVoiceInput('capture');
  const result=t.player.play('Greeting',{signal:controller.signal,owner:'capture',quiet:true}).catch(error=>error);
  controller.abort();expect((await result).name).toBe('AbortError');expect(t.audio.play).not.toHaveBeenCalled();t.player.dispose();
});

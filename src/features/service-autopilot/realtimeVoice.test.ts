import {afterEach,expect,it,vi} from 'vitest';
import {createRealtimeSession,realtimeVoiceUrl,startRealtimeVoice} from './realtimeVoice';
afterEach(()=>vi.useRealTimers());
class SocketDouble {
  readyState=1;bufferedAmount=0;onmessage:((event:{data:string})=>void)|null=null;onclose:(()=>void)|null=null;onerror:(()=>void)|null=null;
  close=vi.fn();send=vi.fn();event(data:unknown){this.onmessage?.({data:JSON.stringify(data)});}
}
function setup(){const socket=new SocketDouble(),partial=vi.fn(),final=vi.fn(),error=vi.fn(),ready=vi.fn();const session=createRealtimeSession('sutkn_test_token',16000,{partial,final,error,ready},()=>socket as unknown as WebSocket);return {socket,partial,final,error,ready,session};}
it('realtime uses a single-use token and automatic silence detection, never the server API key',()=>{
 const url=new URL(realtimeVoiceUrl('sutkn_test_token'));expect(url.protocol).toBe('wss:');expect(url.hostname).toBe('api.elevenlabs.io');
 expect(url.searchParams.get('model_id')).toBe('scribe_v2_realtime');expect(url.searchParams.get('commit_strategy')).toBe('vad');expect(url.searchParams.has('xi-api-key')).toBe(false);expect(url.searchParams.has('language_code')).toBe(false);
});
it('live words update without running an instruction; only one stable completed question is submitted',()=>{
 const t=setup();t.socket.event({message_type:'session_started'});t.socket.event({message_type:'partial_transcript',text:'My current'});t.socket.event({message_type:'partial_transcript',text:'My current business is 10,000 rupees'});
 expect(t.partial.mock.calls.map(c=>c[0])).toEqual(['My current','My current business is 10,000 rupees']);expect(t.final).not.toHaveBeenCalled();
 t.socket.event({message_type:'committed_transcript',text:'My current business is 10,000 rupees. Help me achieve one lakh this month.'});
 t.socket.event({message_type:'committed_transcript',text:'duplicate'});expect(t.final).toHaveBeenCalledOnce();expect(t.socket.close).toHaveBeenCalledOnce();expect(t.error).not.toHaveBeenCalled();
});
it('cancel ignores delayed partial and final transcripts',()=>{
 const t=setup(),late=t.socket.onmessage!;t.session.cancel();late({data:JSON.stringify({message_type:'committed_transcript',text:'not a reviewed instruction'})});expect(t.final).not.toHaveBeenCalled();expect(t.partial).not.toHaveBeenCalled();
});
it('malformed, oversized and provider error events fail safely without sending an instruction',()=>{
 for(const event of [{message_type:'auth_error',error:'provider secret'},{message_type:'committed_transcript',text:123},{message_type:'partial_transcript',text:'x'.repeat(1001)}]){const t=setup();t.socket.event(event);expect(t.error).toHaveBeenCalledOnce();expect(t.error.mock.calls[0]![0]).not.toContain('secret');expect(t.final).not.toHaveBeenCalled();}
});
it('unavailable connections time out and buffered audio stays bounded',()=>{
 vi.useFakeTimers();const t=setup();vi.advanceTimersByTime(10000);expect(t.error).toHaveBeenCalledOnce();
 const slow=setup();slow.socket.event({message_type:'session_started'});slow.socket.bufferedAmount=262145;slow.session.send(new Uint8Array(3200));expect(slow.error).toHaveBeenCalledOnce();expect(slow.socket.send).not.toHaveBeenCalled();
 const long=setup();long.socket.event({message_type:'session_started'});long.session.send(new Uint8Array(16000*2*60+1));expect(long.error).toHaveBeenCalledOnce();
});
it('empty committed events never execute an instruction; PCM frames and a final commit use the official protocol',()=>{
 const t=setup();t.socket.event({message_type:'session_started'});t.socket.event({message_type:'committed_transcript',text:''});expect(t.final).not.toHaveBeenCalled();
 t.session.send(new Uint8Array([0,1,2,3]));const frame=JSON.parse(t.socket.send.mock.calls[0]![0]);expect(frame).toEqual({message_type:'input_audio_chunk',audio_base_64:'AAECAw==',sample_rate:16000});
 t.session.commit();expect(JSON.parse(t.socket.send.mock.calls[1]![0]).commit).toBe(true);t.session.cancel();
});
function captureSetup(){
 const track={stop:vi.fn()},stream={getTracks:()=>[track]} as unknown as MediaStream;
 const source={connect:vi.fn(),disconnect:vi.fn()},gain={gain:{value:1},connect:vi.fn(),disconnect:vi.fn()},node={port:{onmessage:null as unknown},connect:vi.fn(),disconnect:vi.fn()};
 const context={sampleRate:16000,audioWorklet:{addModule:vi.fn().mockResolvedValue(undefined)},close:vi.fn().mockResolvedValue(undefined),resume:vi.fn().mockResolvedValue(undefined),createMediaStreamSource:()=>source,createGain:()=>gain,destination:{}};
 const socket=new SocketDouble(),controller=new AbortController(),final=vi.fn(),error=vi.fn(),partial=vi.fn();
 const dependencies={token:vi.fn().mockResolvedValue('sutkn_test_token'),media:vi.fn().mockResolvedValue(stream),context:()=>context as unknown as AudioContext,worklet:()=>node as unknown as AudioWorkletNode,socket:()=>socket as unknown as WebSocket};
 return {track,stream,source,gain,node,context,socket,controller,final,error,partial,dependencies};
}
it('cancelling while microphone permission is pending stops a stream that arrives late',async()=>{
 const t=captureSetup();let grant!:(stream:MediaStream)=>void;t.dependencies.media.mockImplementation(()=>new Promise(resolve=>{grant=resolve;}));
 const result=startRealtimeVoice(t.controller.signal,{partial:t.partial,final:t.final,error:t.error},t.dependencies).catch(error=>error);
 await vi.waitFor(()=>expect(t.dependencies.media).toHaveBeenCalledOnce());t.controller.abort();grant(t.stream);
 expect((await result).name).toBe('AbortError');expect(t.track.stop).toHaveBeenCalledOnce();expect(t.context.close).toHaveBeenCalledOnce();expect(t.final).not.toHaveBeenCalled();
});
it('silence completion releases microphone, audio graph and socket before handing the instruction to Claude',async()=>{
 const t=captureSetup();await startRealtimeVoice(t.controller.signal,{partial:t.partial,final:text=>{expect(t.track.stop).toHaveBeenCalled();t.final(text);},error:t.error},t.dependencies);
 t.socket.event({message_type:'session_started'});t.socket.event({message_type:'partial_transcript',text:'कौन से ग्राहक ड्यू हैं?'});expect(t.partial).toHaveBeenCalledOnce();
 t.socket.event({message_type:'committed_transcript',text:'कौन से ग्राहक ड्यू हैं?'});expect(t.final).toHaveBeenCalledWith('कौन से ग्राहक ड्यू हैं?');expect(t.source.disconnect).toHaveBeenCalled();expect(t.node.disconnect).toHaveBeenCalled();expect(t.context.close).toHaveBeenCalledOnce();expect(t.node.port.onmessage).toBeNull();
});
it('a silent microphone session ends at the recording bound without automatically submitting guessed text',async()=>{
 vi.useFakeTimers();const t=captureSetup();await startRealtimeVoice(t.controller.signal,{partial:t.partial,final:t.final,error:t.error},t.dependencies);t.socket.event({message_type:'session_started'});
 vi.advanceTimersByTime(59000);expect(t.track.stop).toHaveBeenCalled();expect(t.final).not.toHaveBeenCalled();vi.advanceTimersByTime(5000);expect(t.error).toHaveBeenCalledOnce();expect(t.error.mock.calls[0]![1]).toBe('no-speech');expect(t.final).not.toHaveBeenCalled();
});

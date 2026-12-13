// Synthetic roleplay only. Exercises the running app without booking, saving or sending messages.
import assert from 'node:assert/strict';
const base=process.env.VOICE_APP_URL??'http://127.0.0.1:5198/api/service-autopilot/v1';
const scenarios=[
  {name:'English',text:'My current business is ten thousand rupees. Help me achieve one lakh this month.'},
  {name:'Hindi',text:'मेरे कौन से ग्राहक पेड सर्विस के लिए ड्यू हैं?'},
  {name:'Marathi',text:'उद्या सर्व्हिससाठी कोणत्या वेळा उपलब्ध आहेत?'},
  {name:'Hinglish',text:'Customer Saturday ko paid service ke liye aayega, lekin RSA nahi chahiye.'},
];
for(const scenario of scenarios){
  if(process.env.VOICE_LIVE_SCENARIO&&scenario.name!==process.env.VOICE_LIVE_SCENARIO)continue;
  const speech=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}?output_format=pcm_16000`,{
    method:'POST',headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({text:scenario.text,model_id:process.env.ELEVENLABS_TTS_MODEL||'eleven_v3'}),signal:AbortSignal.timeout(30000),
  });
  assert.equal(speech.status,200,'Synthetic speech permission');const pcm=Buffer.from(await speech.arrayBuffer());assert.ok(pcm.length<=16000*2*60);
  const credentials=await fetch(`${base}/voice/realtime-token`,{method:'POST',signal:AbortSignal.timeout(15000)});assert.equal(credentials.status,200,'App token endpoint');const {token}=await credentials.json();assert.equal(typeof token,'string');
  const query=new URLSearchParams({token,model_id:'scribe_v2_realtime',audio_format:'pcm_16000',commit_strategy:'vad',vad_silence_threshold_secs:'1.5',min_speech_duration_ms:'150',min_silence_duration_ms:'150'});
  let partials=0;
  const transcript=await new Promise((resolve,reject)=>{
    const socket=new WebSocket(`wss://api.elevenlabs.io/v1/speech-to-text/realtime?${query}`);let interval,done=false,offset=0;
    const audio=Buffer.concat([pcm,Buffer.alloc(16000*2*3)]);
    const timer=setTimeout(()=>finish(new Error('Realtime transcription timed out')),45000);
    function finish(error,text){if(done)return;done=true;clearTimeout(timer);clearInterval(interval);socket.onmessage=null;socket.onclose=null;socket.onerror=null;socket.close();error?reject(error):resolve(text);}
    socket.onerror=()=>finish(new Error('Realtime provider connection failed'));socket.onclose=()=>finish(new Error('Realtime provider closed before a final transcript'));
    socket.onmessage=event=>{
      const data=JSON.parse(event.data);
      if(data.message_type==='session_started'){
        interval=setInterval(()=>{if(done||socket.readyState!==1)return;if(offset>=audio.length){clearInterval(interval);return;}const frame=audio.subarray(offset,offset+3200);offset+=frame.length;socket.send(JSON.stringify({message_type:'input_audio_chunk',audio_base_64:frame.toString('base64'),sample_rate:16000}));},100);
      }else if(data.message_type==='partial_transcript'){if(data.text?.trim())partials++;}
      else if(data.message_type==='committed_transcript'&&data.text?.trim())finish(null,data.text.trim());
      else if(!['warning','committed_transcript_with_timestamps','committed_transcript','partial_transcript'].includes(data.message_type))finish(new Error(`Realtime provider event: ${data.message_type}`));
    };
  });
  assert.ok(partials>0,'Provider must emit actual live words before committing');
  if(scenario.name==='English'){assert.match(transcript,/10,?000|ten thousand/i);assert.match(transcript,/lakh|100,?000/i);}
  if(scenario.name==='Hindi'){assert.match(transcript,/ग्राहक/);assert.match(transcript,/पेड|paid/i);assert.match(transcript,/ड्यू|due/i);}
  if(scenario.name==='Hinglish'){assert.match(transcript,/RSA|आर\s*एस\s*ए/i);assert.match(transcript,/नहीं|नही|nahi|not/i);assert.doesNotMatch(transcript,/2\s*PM|14:00|दो बजे/i);}
  console.log(JSON.stringify({scenario:scenario.name,realtime:'passed',partialEvents:partials,transcript}));
  if(scenario.name==='Hinglish')continue;
  const request={dealerId:'demo-dealer',outletId:'demo-outlet',actorId:'demo-cre-2',mode:'business',businessScope:'selected_cre',customerId:null,vehicleId:null,opportunityIds:[],objective:'',question:transcript,response:'',recentContext:[],language:scenario.name==='Marathi'?'Marathi':scenario.name==='Hindi'?'Hindi':'English',channel:'call',purpose:'service',classification:'outbound'};
  const agent=await fetch(`${base}/ai/runs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(65000)});assert.equal(agent.status,200);const run=await agent.json();
  assert.equal(run.status,'completed',`Claude result: ${run.errorCode??run.status}`);assert.equal(run.provider.liveToolUseVerified,true);
  const answer=run.proposal.answer?.trim()||run.proposal.output.reason.trim();assert.ok(answer.length&&answer.length<=4000);
  if(scenario.name==='Hindi')assert.match(answer,/[\u0900-\u097f]/,'Hindi question with Hindi response selection must receive a Hindi answer');
  assert.doesNotMatch(answer,/\u20b9[\d,.]+\s+paise/i);
  const reply=await fetch(`${base}/voice/speech`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:answer}),signal:AbortSignal.timeout(50000)});assert.equal(reply.status,200);assert.match(reply.headers.get('content-type'),/audio\/mpeg/);const bytes=(await reply.arrayBuffer()).byteLength;assert.ok(bytes>100);
  console.log(JSON.stringify({scenario:scenario.name,claude:'completed',model:run.provider.model,spokenReply:'passed',audioBytes:bytes,answerPreview:answer.slice(0,160)}));
}

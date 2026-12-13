// Browser AudioWorklet: mono PCM, in 100 ms frames. Never plays the microphone.
class ServiceVoiceProcessor extends AudioWorkletProcessor {
  constructor() {
    super(); this.size = Math.round(sampleRate / 10); this.position = 0; this.total = 0;
    this.bytes = new ArrayBuffer(this.size * 2); this.view = new DataView(this.bytes);
    this.port.onmessage = event => { if (event.data === 'flush' && this.position) this.flush(); };
  }
  flush() {
    const bytes = this.bytes.slice(0, this.position * 2);
    this.port.postMessage({type:'audio',bytes},[bytes]); this.position = 0;
  }
  process(inputs) {
    const channels = inputs[0]; if (!channels?.[0]) return true;
    for (let i = 0; i < channels[0].length; i++) {
      if (this.total >= sampleRate * 60) return true;
      let value = 0; for (const channel of channels) value += channel[i] || 0;
      value = Math.max(-1,Math.min(1,value / channels.length));
      this.view.setInt16(this.position++ * 2,Math.round(value * (value < 0 ? 32768 : 32767)),true); this.total++;
      if (this.position === this.size) this.flush();
    }
    return true;
  }
}
registerProcessor('service-autopilot-voice',ServiceVoiceProcessor);

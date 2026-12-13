// Canonical WAV keeps server validation independent of browser container metadata.
export function encodeVoiceWav(buffer: AudioBuffer): Blob {
  const rate = 16000, count = Math.min(Math.floor(buffer.duration * rate), 60 * rate);
  const bytes = new ArrayBuffer(44 + count * 2), view = new DataView(bytes);
  const label = (offset: number, text: string) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  label(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true); label(8, 'WAVE'); label(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); label(36, 'data'); view.setUint32(40, count * 2, true);
  const channels = Array.from({length: buffer.numberOfChannels}, (_, channel) => buffer.getChannelData(channel));
  for (let i = 0; i < count; i++) {
    // Average each source interval when downsampling, mixing channels to mono.
    const start = Math.floor(i * buffer.sampleRate / rate), end = Math.min(buffer.length, Math.max(start + 1, Math.floor((i + 1) * buffer.sampleRate / rate)));
    let sample = 0;
    for (const channel of channels) for (let j = start; j < end; j++) sample += channel[j] ?? 0;
    sample = Math.max(-1, Math.min(1, sample / ((end - start) * channels.length)));
    view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return new Blob([bytes], {type: 'audio/wav'});
}

export function appendVoiceTranscript(current: string, transcript: string, maximum: number): string | null {
  const result = [current, transcript].filter(Boolean).join(' ');
  return result.length <= maximum ? result : null;
}

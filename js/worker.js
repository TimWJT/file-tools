// Background worker for heavy, synchronous jobs so the page never freezes.
// Runs only local code: fflate from ../vendor, no network use.
importScripts('../vendor/fflate.min.js');

onmessage = ({ data: { id, type, payload } }) => {
  try {
    let result, transfer = [];
    if (type === 'zip') {
      result = fflate.zipSync(payload.files, { level: payload.level });
      transfer = [result.buffer];
    } else if (type === 'unzip') {
      const all = fflate.unzipSync(payload.data);
      result = {};
      // Entries may share one buffer, so copy each into its own.
      for (const [name, bytes] of Object.entries(all)) {
        if (name.endsWith('/')) continue;
        result[name] = bytes.slice();
        transfer.push(result[name].buffer);
      }
    } else if (type === 'wav') {
      result = encodeWav(payload.channels, payload.rate, payload.fade);
      transfer = [result];
    } else throw new Error('Unknown job ' + type);
    postMessage({ id, result }, transfer);
  } catch (e) {
    postMessage({ id, error: e.message || String(e) });
  }
};

// 16-bit PCM WAV from Float32 channel data, with an optional 0.5 s fade in/out.
function encodeWav(chans, rate, fade) {
  const ch = chans.length, len = chans[0].length;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, t) => { for (let i = 0; i < t.length; i++) data.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, rate, true); data.setUint32(28, rate * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true);
  str(36, 'data'); data.setUint32(40, len * ch * 2, true);
  const fadeLen = fade ? Math.min(Math.floor(rate * 0.5), Math.floor(len / 2)) : 0;
  let o = 44;
  for (let i = 0; i < len; i++) {
    const g = fadeLen ? Math.min(1, i / fadeLen, (len - 1 - i) / fadeLen) : 1;
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i] * g));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return data.buffer;
}

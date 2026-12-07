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
    } else if (type === 'gif') {
      result = encodeGif(payload.frames, payload.width, payload.height, payload.delay, payload.loop);
      transfer = [result.buffer];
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


// ---- Animated GIF89a encoder (median-cut 256-colour per-frame palette + LZW) ----

function encodeGif(frames, width, height, delayCs, loop) {
  const out = [];
  const push = (...b) => { for (let i = 0; i < b.length; i++) out.push(b[i]); };
  const u16 = (v) => out.push(v & 0xff, (v >> 8) & 0xff);

  // Header + Logical Screen Descriptor (no global palette; each frame gets a 256-colour local palette)
  push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61); // GIF89a
  u16(width); u16(height);
  push(0x70, 0x00, 0x00);

  if (loop) {
    // NETSCAPE2.0 loop forever extension
    push(0x21, 0xff, 0x0b, 0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30, 0x03, 0x01, 0x00, 0x00, 0x00);
  }

  const delay = Math.max(2, Math.round(delayCs));
  const totalPixels = width * height;
  const indexed = new Uint8Array(totalPixels);

  for (let f = 0; f < frames.length; f++) {
    const rgba = new Uint8Array(frames[f]);
    const pal = medianCutPalette(rgba, totalPixels);
    mapToPalette(rgba, totalPixels, pal, indexed);

    // Graphic Control Extension
    push(0x21, 0xf9, 0x04, 0x04);
    u16(delay);
    push(0x00, 0x00);

    // Image Descriptor (local color table: 256 entries)
    push(0x2c);
    u16(0); u16(0); u16(width); u16(height);
    push(0x87);

    // Local Color Table (768 bytes)
    for (let i = 0; i < 768; i++) out.push(pal[i]);

    // LZW Image Data (min code size = 8)
    out.push(8);
    lzwWrite(indexed, out);
    out.push(0x00);
  }

  out.push(0x3b); // GIF trailer
  return new Uint8Array(out);
}

function medianCutPalette(rgba, count) {
  // Sample up to ~16k pixels for fast, accurate colour boxes
  const step = Math.max(1, Math.floor(count / 16384));
  const pts = [];
  for (let i = 0; i < count; i += step) {
    const o = i * 4;
    pts.push([rgba[o], rgba[o + 1], rgba[o + 2]]);
  }
  const boxes = [pts];
  while (boxes.length < 256) {
    let bestIdx = -1, bestSpan = -1, bestCh = 0;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.length < 2) continue;
      let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0;
      for (let j = 0; j < b.length; j++) {
        const p = b[j];
        if (p[0] < r0) r0 = p[0]; if (p[0] > r1) r1 = p[0];
        if (p[1] < g0) g0 = p[1]; if (p[1] > g1) g1 = p[1];
        if (p[2] < b0) b0 = p[2]; if (p[2] > b1) b1 = p[2];
      }
      const sr = r1 - r0, sg = g1 - g0, sb = b1 - b0;
      const span = Math.max(sr, sg, sb);
      if (span > bestSpan) {
        bestSpan = span; bestIdx = i;
        bestCh = sr >= sg && sr >= sb ? 0 : sg >= sb ? 1 : 2;
      }
    }
    if (bestIdx < 0 || bestSpan === 0) break;
    const box = boxes[bestIdx];
    box.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = box.length >> 1;
    boxes.splice(bestIdx, 1, box.slice(0, mid), box.slice(mid));
  }

  const pal = new Uint8Array(768);
  for (let i = 0; i < boxes.length && i < 256; i++) {
    const b = boxes[i];
    let r = 0, g = 0, bl = 0;
    for (let j = 0; j < b.length; j++) { r += b[j][0]; g += b[j][1]; bl += b[j][2]; }
    const n = b.length || 1;
    pal[i * 3] = Math.round(r / n);
    pal[i * 3 + 1] = Math.round(g / n);
    pal[i * 3 + 2] = Math.round(bl / n);
  }
  return pal;
}

function mapToPalette(rgba, count, pal, out) {
  // 5-bit-per-channel cache (32,768 entries) makes nearest-colour lookup O(1)
  const lut = new Int16Array(32768).fill(-1);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let idx = lut[key];
    if (idx < 0) {
      let best = 0, bestD = 1e9;
      for (let p = 0; p < 256; p++) {
        const dr = r - pal[p * 3], dg = g - pal[p * 3 + 1], db = b - pal[p * 3 + 2];
        const d = dr * dr * 2 + dg * dg * 4 + db * db;
        if (d < bestD) { bestD = d; best = p; if (d === 0) break; }
      }
      idx = lut[key] = best;
    }
    out[i] = idx;
  }
}

function lzwWrite(indexed, out) {
  const CLEAR = 256, EOI = 257;
  const block = new Uint8Array(255);
  let blockLen = 0, bitBuf = 0, bitCount = 0;

  const flushBlock = () => {
    if (!blockLen) return;
    out.push(blockLen);
    for (let i = 0; i < blockLen; i++) out.push(block[i]);
    blockLen = 0;
  };
  const emit = (code, bits) => {
    bitBuf |= code << bitCount;
    bitCount += bits;
    while (bitCount >= 8) {
      block[blockLen++] = bitBuf & 0xff;
      if (blockLen === 255) flushBlock();
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  let codeBits = 9, nextCode = 258;
  // Open-addressed hash table (size 8192) for fast prefix+symbol -> code lookup
  const TAB = 8192, MASK = TAB - 1;
  const keys = new Int32Array(TAB).fill(-1);
  const vals = new Int16Array(TAB);
  const reset = () => { keys.fill(-1); codeBits = 9; nextCode = 258; };

  emit(CLEAR, codeBits);
  let prefix = indexed[0];
  for (let i = 1; i < indexed.length; i++) {
    const sym = indexed[i];
    const k = (prefix << 8) | sym;
    let h = ((k * 2654435761) >>> 19) & MASK;
    let found = -1;
    while (keys[h] !== -1) {
      if (keys[h] === k) { found = vals[h]; break; }
      h = (h + 1) & MASK;
    }
    if (found !== -1) {
      prefix = found;
    } else {
      emit(prefix, codeBits);
      if (nextCode < 4095) {
        keys[h] = k;
        vals[h] = nextCode++;
        if (nextCode > (1 << codeBits) && codeBits < 12) codeBits++;
      } else {
        emit(CLEAR, codeBits);
        reset();
      }
      prefix = sym;
    }
  }
  emit(prefix, codeBits);
  emit(EOI, codeBits);
  if (bitCount > 0) {
    block[blockLen++] = bitBuf & 0xff;
  }
  flushBlock();
}

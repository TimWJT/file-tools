import { h, field, msg, fmtBytes, download, dropzone, baseName } from '../ui.js';

const G = 'Files';

export const imageCompress = {
  id: 'image-compress', group: G, name: 'Compress images',
  desc: 'Shrink photos to JPEG or WebP, optionally smaller in size.',
  keywords: 'photo resize jpg png webp',
  render(root) {
    const format = h('select', {}, h('option', { value: 'image/jpeg' }, 'JPEG'), h('option', { value: 'image/webp' }, 'WebP'));
    const quality = h('input', { type: 'range', min: 10, max: 100, value: 75 });
    const qLabel = h('span', {}, '75%');
    quality.addEventListener('input', () => (qLabel.textContent = quality.value + '%'));
    const maxW = h('input', { type: 'number', min: 0, placeholder: 'Keep original', value: '' });
    const status = msg();
    const results = h('div', { class: 'thumbs' });
    let outputs = [];
    const allBtn = h('button', { type: 'button', class: 'ghost', disabled: true }, 'Download all as ZIP');
    allBtn.addEventListener('click', () => {
      const files = {};
      for (const o of outputs) files[o.name] = new Uint8Array(o.buf);
      download(fflate.zipSync(files, { level: 0 }), 'compressed-images.zip', 'application/zip');
    });

    async function run(files) {
      results.replaceChildren();
      outputs = [];
      allBtn.disabled = true;
      let before = 0, after = 0;
      for (const [i, f] of files.entries()) {
        status.set(`Working on ${i + 1} of ${files.length}…`);
        try {
          const blob = await compress(f, format.value, quality.value / 100, +maxW.value || 0);
          const ext = format.value === 'image/webp' ? '.webp' : '.jpg';
          let name = baseName(f.name) + ext;
          while (outputs.some((o) => o.name === name)) name = baseName(name) + '-1' + ext;
          outputs.push({ name, buf: await blob.arrayBuffer() });
          before += f.size; after += blob.size;
          const url = URL.createObjectURL(blob);
          const pct = Math.round((1 - blob.size / f.size) * 100);
          results.append(h('figure', {},
            h('img', { src: url, alt: '' }),
            h('div', {}, name),
            h('div', { class: 'msg' }, `${fmtBytes(f.size)} → ${fmtBytes(blob.size)} (${pct >= 0 ? '−' + pct : '+' + -pct}%)`),
            h('button', { type: 'button', class: 'small', onclick: () => download(blob, name) }, 'Download')));
        } catch (e) {
          results.append(h('figure', {}, h('div', {}, f.name), h('div', { class: 'msg error' }, 'Could not read this image.')));
        }
      }
      allBtn.disabled = outputs.length < 2;
      status.set(`Done. ${fmtBytes(before)} → ${fmtBytes(after)} in total.`, 'ok');
    }

    root.classList.add('stack');
    root.append(
      h('div', { class: 'row' }, field('Format', format), field(h('span', {}, 'Quality ', qLabel), quality), field('Max width (px)', maxW)),
      dropzone({ accept: 'image/*', multiple: true, hint: 'JPEG, PNG, WebP, GIF, BMP', onFiles: run }),
      status, results, allBtn);
  },
};

async function compress(file, type, q, maxW) {
  const bmp = await createImageBitmap(file);
  let w = bmp.width, hgt = bmp.height;
  if (maxW && w > maxW) { hgt = Math.round(hgt * maxW / w); w = maxW; }
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  const ctx = c.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hgt); }
  ctx.drawImage(bmp, 0, 0, w, hgt);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), type, q));
}

export const pdfMerge = {
  id: 'pdf-merge', group: G, name: 'Merge PDFs',
  desc: 'Join several PDFs into one, in the order you choose.',
  keywords: 'combine join',
  render(root) {
    let files = [];
    const list = h('ul', { class: 'files' });
    const status = msg();
    const go = h('button', { type: 'button', disabled: true }, 'Merge and download');
    const draw = () => {
      list.replaceChildren(...files.map((f, i) => h('li', {},
        h('span', { class: 'name' }, `${i + 1}. ${f.name}`),
        h('span', { class: 'size' }, fmtBytes(f.size)),
        h('button', { type: 'button', class: 'ghost small', disabled: i === 0, 'aria-label': 'Move up', onclick: () => { [files[i - 1], files[i]] = [files[i], files[i - 1]]; draw(); } }, '↑'),
        h('button', { type: 'button', class: 'ghost small', disabled: i === files.length - 1, 'aria-label': 'Move down', onclick: () => { [files[i + 1], files[i]] = [files[i], files[i + 1]]; draw(); } }, '↓'),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': 'Remove', onclick: () => { files.splice(i, 1); draw(); } }, '✕'))));
      go.disabled = files.length < 2;
    };
    go.addEventListener('click', async () => {
      go.disabled = true;
      status.set('Merging…');
      try {
        const out = await PDFLib.PDFDocument.create();
        for (const f of files) {
          const doc = await PDFLib.PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const pages = await out.copyPages(doc, doc.getPageIndices());
          pages.forEach((p) => out.addPage(p));
        }
        const bytes = await out.save();
        download(bytes, 'merged.pdf', 'application/pdf');
        status.set(`Merged ${files.length} files, ${out.getPageCount()} pages (${fmtBytes(bytes.length)}).`, 'ok');
      } catch (e) {
        status.set('Could not merge: ' + e.message, 'error');
      }
      go.disabled = false;
    });
    root.classList.add('stack');
    root.append(dropzone({ accept: '.pdf,application/pdf', multiple: true, title: 'Add PDFs or drop them here', onFiles: (f) => { files.push(...f); draw(); } }), list, go, status);
  },
};

export const pdfSplit = {
  id: 'pdf-split', group: G, name: 'Split PDF',
  desc: 'Pull out page ranges, or split every page into its own file.',
  keywords: 'extract pages',
  render(root) {
    let doc = null, file = null;
    const info = msg();
    const ranges = h('input', { type: 'text', placeholder: 'e.g. 1-3, 5, 8-10' });
    const mode = h('select', {},
      h('option', { value: 'one' }, 'One PDF with these pages'),
      h('option', { value: 'each' }, 'Each range as its own PDF (ZIP)'),
      h('option', { value: 'every' }, 'Every page as its own PDF (ZIP)'));
    const go = h('button', { type: 'button', disabled: true }, 'Split and download');
    const status = msg();
    mode.addEventListener('change', () => (ranges.disabled = mode.value === 'every'));
    go.addEventListener('click', async () => {
      status.set('');
      const n = doc.getPageCount();
      let groups;
      if (mode.value === 'every') groups = [...Array(n)].map((_, i) => [i]);
      else {
        groups = parseRanges(ranges.value, n);
        if (!groups) return status.set(`Use page numbers from 1 to ${n}, like 1-3, 5.`, 'error');
      }
      try {
        const make = async (idx) => {
          const out = await PDFLib.PDFDocument.create();
          (await out.copyPages(doc, idx)).forEach((p) => out.addPage(p));
          return out.save();
        };
        const base = baseName(file.name);
        if (mode.value === 'one') {
          download(await make(groups.flat()), `${base}-pages.pdf`, 'application/pdf');
        } else {
          const z = {};
          for (const g of groups) {
            const label = g.length === 1 ? `${g[0] + 1}` : `${g[0] + 1}-${g[g.length - 1] + 1}`;
            z[`${base}-p${label}.pdf`] = await make(g);
          }
          download(fflate.zipSync(z, { level: 0 }), `${base}-split.zip`, 'application/zip');
        }
        status.set('Done.', 'ok');
      } catch (e) {
        status.set('Could not split: ' + e.message, 'error');
      }
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: '.pdf,application/pdf', title: 'Choose a PDF or drop it here', onFiles: async ([f]) => {
        try {
          file = f;
          doc = await PDFLib.PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          info.set(`${f.name}: ${doc.getPageCount()} pages`, 'ok');
          go.disabled = false;
        } catch (e) { info.set('Could not read that PDF.', 'error'); go.disabled = true; }
      } }),
      info,
      h('div', { class: 'row' }, field('Pages', ranges), field('Output', mode)),
      go, status);
  },
};

export function parseRanges(text, n) {
  const groups = [];
  for (const part of text.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) return null;
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b > n || a > b) return null;
    groups.push([...Array(b - a + 1)].map((_, i) => a - 1 + i));
  }
  return groups.length ? groups : null;
}

export const zip = {
  id: 'zip', group: G, name: 'Zip and unzip',
  desc: 'Pack files into a ZIP, or open a ZIP and save what is inside.',
  keywords: 'archive compress extract unzip',
  render(root) {
    let files = [];
    const list = h('ul', { class: 'files' });
    const name = h('input', { type: 'text', value: 'files.zip' });
    const go = h('button', { type: 'button', disabled: true }, 'Create ZIP');
    const status = msg();
    const inside = h('ul', { class: 'files' });
    const status2 = msg();
    const draw = () => {
      list.replaceChildren(...files.map((f, i) => h('li', {}, h('span', { class: 'name' }, f.name), h('span', { class: 'size' }, fmtBytes(f.size)),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': 'Remove', onclick: () => { files.splice(i, 1); draw(); } }, '✕'))));
      go.disabled = !files.length;
    };
    go.addEventListener('click', async () => {
      const z = {};
      for (const f of files) {
        let n = f.name, k = 1;
        while (z[n]) n = baseName(f.name) + `-${k++}` + (f.name.match(/\.[^.]+$/) || [''])[0];
        z[n] = new Uint8Array(await f.arrayBuffer());
      }
      const out = fflate.zipSync(z, { level: 6 });
      let fname = name.value.trim() || 'files.zip';
      if (!fname.toLowerCase().endsWith('.zip')) fname += '.zip';
      download(out, fname, 'application/zip');
      status.set(`Made ${fname} (${fmtBytes(out.length)}).`, 'ok');
    });
    root.classList.add('stack');
    root.append(
      h('h2', {}, 'Make a ZIP'),
      dropzone({ multiple: true, title: 'Add files or drop them here', onFiles: (f) => { files.push(...f); draw(); } }),
      list, h('div', { class: 'row' }, field('ZIP name', name), go), status,
      h('h2', {}, 'Open a ZIP'),
      dropzone({ accept: '.zip,application/zip', title: 'Choose a ZIP or drop it here', onFiles: async ([f]) => {
        try {
          const entries = fflate.unzipSync(new Uint8Array(await f.arrayBuffer()));
          const names = Object.keys(entries).filter((n) => !n.endsWith('/'));
          inside.replaceChildren(...names.map((n) => h('li', {},
            h('span', { class: 'name' }, n), h('span', { class: 'size' }, fmtBytes(entries[n].length)),
            h('button', { type: 'button', class: 'small', onclick: () => download(entries[n], n.split('/').pop()) }, 'Save'))));
          status2.set(`${names.length} files inside ${f.name}.`, 'ok');
        } catch (e) { status2.set('Could not open that ZIP: ' + e.message, 'error'); }
      } }),
      status2, inside);
  },
};

export const audioTrim = {
  id: 'audio-trim', group: G, name: 'Trim audio',
  desc: 'Cut a clip out of an audio file and save it as WAV.',
  keywords: 'mp3 wav cut clip sound',
  render(root) {
    let buffer = null, file = null, previewUrl = null;
    const player = h('audio', { controls: true });
    const start = h('input', { type: 'number', min: 0, step: 0.1, value: 0 });
    const end = h('input', { type: 'number', min: 0, step: 0.1, value: 0 });
    const fade = h('input', { type: 'checkbox' });
    const setStart = h('button', { type: 'button', class: 'ghost small', onclick: () => (start.value = player.currentTime.toFixed(1)) }, 'Use current time');
    const setEnd = h('button', { type: 'button', class: 'ghost small', onclick: () => (end.value = player.currentTime.toFixed(1)) }, 'Use current time');
    const go = h('button', { type: 'button', disabled: true }, 'Trim and download WAV');
    const status = msg();
    const editor = h('div', { class: 'stack', hidden: true },
      player,
      h('div', { class: 'row' }, field('Start (seconds)', start), setStart, field('End (seconds)', end), setEnd),
      h('label', { class: 'check' }, fade, 'Fade in and out (0.5 s)'),
      go);
    go.addEventListener('click', () => {
      const s = Math.max(0, +start.value), e = Math.min(buffer.duration, +end.value);
      if (!(e > s)) return status.set('End must be after start.', 'error');
      const wav = encodeWav(buffer, s, e, fade.checked);
      download(wav, baseName(file.name) + '-trim.wav', 'audio/wav');
      status.set(`Saved ${(e - s).toFixed(1)} s (${fmtBytes(wav.size)}).`, 'ok');
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: 'audio/*', title: 'Choose an audio file or drop it here', hint: 'MP3, WAV, OGG, M4A, FLAC', onFiles: async ([f]) => {
        status.set('Reading…');
        try {
          file = f;
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          buffer = await ctx.decodeAudioData(await f.arrayBuffer());
          ctx.close();
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          previewUrl = URL.createObjectURL(f);
          player.src = previewUrl;
          start.value = 0; end.value = buffer.duration.toFixed(1);
          start.max = end.max = buffer.duration;
          editor.hidden = false; go.disabled = false;
          status.set(`${f.name}: ${buffer.duration.toFixed(1)} s, ${buffer.numberOfChannels} channel(s), ${buffer.sampleRate} Hz`, 'ok');
        } catch (e) { status.set('Could not read that audio file.', 'error'); }
      } }),
      status, editor);
  },
};

function encodeWav(buf, s, e, fade) {
  const rate = buf.sampleRate, ch = buf.numberOfChannels;
  const from = Math.floor(s * rate), to = Math.floor(e * rate), len = to - from;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, t) => [...t].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, rate, true); data.setUint32(28, rate * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true);
  str(36, 'data'); data.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  const fadeLen = fade ? Math.min(Math.floor(rate * 0.5), Math.floor(len / 2)) : 0;
  let o = 44;
  for (let i = 0; i < len; i++) {
    let g = 1;
    if (fadeLen) g = Math.min(1, i / fadeLen, (len - 1 - i) / fadeLen);
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][from + i] * g));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([data], { type: 'audio/wav' });
}

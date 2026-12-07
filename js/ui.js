// Small helpers shared by every tool.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function field(label, input) {
  return h('label', {}, label, input);
}

export function msg() {
  const el = h('p', { class: 'msg', role: 'status' });
  el.set = (text, kind = '') => { el.textContent = text; el.className = 'msg ' + kind; };
  return el;
}

export function fmtBytes(n) {
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
  return n.toFixed(n < 10 ? 1 : 0) + ' ' + u[i];
}

export function download(data, filename, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function copy(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const old = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(() => (btn.textContent = old), 1200);
    }
  } catch { /* clipboard blocked: user can still select the text */ }
}

export function copyButton(getText, label = 'Copy') {
  const b = h('button', { class: 'ghost small', type: 'button' }, label);
  b.addEventListener('click', () => copy(getText(), b));
  return b;
}

// A click-or-drop file picker. onFiles gets an array of File.
export function dropzone({ accept = '', multiple = false, title, hint = '', onFiles }) {
  const input = h('input', { type: 'file', accept, multiple });
  const zone = h('label', { class: 'drop' },
    input,
    h('strong', {}, title || (multiple ? 'Choose files or drop them here' : 'Choose a file or drop it here')),
    hint && h('span', {}, hint),
  );
  const pass = (list) => {
    const files = [...list].filter((f) => !accept || matches(f, accept));
    if (files.length) onFiles(multiple ? files : [files[0]]);
  };
  input.addEventListener('change', () => { pass(input.files); input.value = ''; });
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('over');
    pass(e.dataTransfer.files);
  });
  zone._pass = pass;
  zone._accept = accept;
  return zone;
}

function matches(file, accept) {
  return accept.split(',').map((s) => s.trim().toLowerCase()).some((a) =>
    a.startsWith('.') ? file.name.toLowerCase().endsWith(a)
      : a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1))
        : file.type === a);
}

export function baseName(name) {
  return name.replace(/\.[^.]+$/, '');
}

// ---- Lazy-loaded libraries --------------------------------------------------
// Tools list what they need in `vendor: [...]`; app.js loads it before render.
const VENDOR = { 'pdf-lib': 'vendor/pdf-lib.min.js', qrcode: 'vendor/qrcode.js' };
const loaded = {};
export function loadVendor(name) {
  if (!loaded[name]) {
    loaded[name] = new Promise((resolve, reject) => {
      const s = h('script', { src: VENDOR[name] });
      s.onload = resolve;
      s.onerror = () => { delete loaded[name]; reject(new Error(`Could not load ${name}. Are you offline?`)); };
      document.head.append(s);
    });
  }
  return loaded[name];
}

// ---- Background workers ----------------------------------------------------
// Each worker answers {id, result} or {id, error}. Calls are matched by id.
function workerPool(url, options) {
  let w = null, next = 0;
  const waiting = new Map();
  return (type, payload, transfer = []) => {
    if (!w) {
      w = new Worker(url, options);
      w.onmessage = ({ data }) => {
        const p = waiting.get(data.id);
        if (!p) return;
        waiting.delete(data.id);
        data.error ? p.reject(new Error(data.error)) : p.resolve(data.result);
      };
      w.onerror = (e) => {
        e.preventDefault();
        for (const p of waiting.values()) p.reject(new Error(e.message || 'Background worker failed'));
        waiting.clear();
        w.terminate();
        w = null;
      };
    }
    const id = ++next;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      w.postMessage({ id, type, payload }, transfer);
    });
  };
}

// ZIP, unzip and WAV encoding (js/worker.js, uses fflate).
export const work = workerPool(new URL('./worker.js', import.meta.url));
// Squoosh image encoders: MozJPEG, WebP, OxiPNG (js/codec-worker.js).
export const codec = workerPool(new URL('./codec-worker.js', import.meta.url), { type: 'module' });

// Zip a {name: Uint8Array} map in the background; returns a Uint8Array.
// Inputs are copied (not transferred) so callers can zip the same data again.
export function zipFiles(files, level = 6) {
  return work('zip', { files, level });
}

// Encode an image to 'jpeg' | 'webp' | 'png'. `source` is a File/Blob or ImageData.
// Returns a Blob. maxW scales down (File sources only).
export async function encodeImage(source, format, quality = 75, maxW = 0) {
  const payload = { format, quality, maxW };
  const transfer = [];
  if (source instanceof ImageData) { payload.imageData = source; transfer.push(source.data.buffer); }
  else payload.file = source;
  const { buffer, width, height } = await codec('encode', payload, transfer);
  const blob = new Blob([buffer], { type: 'image/' + format });
  blob.width = width; blob.height = height;
  return blob;
}

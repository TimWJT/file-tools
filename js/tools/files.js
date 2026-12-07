import { h, field, msg, fmtBytes, download, dropzone, baseName, work, zipFiles, encodeImage } from '../ui.js';

const G = 'Files';
const EXT = { jpeg: '.jpg', webp: '.webp', png: '.png' };

export const imageCompress = {
  id: 'image-compress', group: G, name: 'Compress images',
  desc: 'Shrink photos with the same encoders as Squoosh (MozJPEG, WebP, OxiPNG).',
  keywords: 'photo resize jpg png webp tinypng squoosh',
  render(root) {
    const format = h('select', {},
      h('option', { value: 'jpeg' }, 'JPEG (MozJPEG) — photos'),
      h('option', { value: 'webp' }, 'WebP — smallest, modern'),
      h('option', { value: 'png' }, 'PNG (OxiPNG) — lossless, screenshots'));
    const savedQ = Math.min(100, Math.max(10, +(localStorage.getItem('ft_quality') || 75)));
    const quality = h('input', { type: 'range', min: 10, max: 100, value: savedQ });
    const qLabel = h('span', {}, savedQ + '%');
    const qField = field(h('span', {}, 'Quality ', qLabel), quality);
    quality.addEventListener('input', () => (qLabel.textContent = quality.value + '%'));
    format.addEventListener('change', () => (qField.hidden = format.value === 'png'));
    const maxW = h('input', { type: 'number', min: 0, placeholder: 'Keep original', value: '' });
    const status = msg();
    const results = h('div', { class: 'thumbs' });
    let outputs = [], previewUrls = [];
    const allBtn = h('button', { type: 'button', class: 'ghost', disabled: true }, 'Download all as ZIP');
    allBtn.addEventListener('click', async () => {
      const files = {};
      for (const o of outputs) files[o.name] = new Uint8Array(await o.blob.arrayBuffer());
      download(await zipFiles(files, 0), 'compressed-images.zip', 'application/zip');
    });

    let runId = 0;
    async function run(files) {
      const me = ++runId;   // a newer drop cancels this run's remaining work
      previewUrls.forEach((u) => URL.revokeObjectURL(u));
      previewUrls = [];
      results.replaceChildren();
      outputs = [];
      allBtn.disabled = true;
      let before = 0, after = 0;
      const fmt = format.value;
      for (const [i, f] of files.entries()) {
        status.set(`Working on ${i + 1} of ${files.length}…`);
        try {
          const blob = isSvg(f)
            ? await encodeImage(await svgPixels(f, fmt, +maxW.value || 0), fmt, +quality.value)
            : await encodeImage(f, fmt, +quality.value, +maxW.value || 0);
          if (me !== runId) return;
          let name = baseName(f.name) + EXT[fmt];
          while (outputs.some((o) => o.name === name)) name = baseName(name) + '-1' + EXT[fmt];
          outputs.push({ name, blob });
          before += f.size; after += blob.size;
          const pct = Math.round((1 - blob.size / f.size) * 100);
          const url = URL.createObjectURL(blob);
          previewUrls.push(url);
          results.append(h('figure', {},
            h('img', { src: url, alt: '' }),
            h('div', {}, name),
            h('div', { class: 'msg' }, `${blob.width}×${blob.height} · ${fmtBytes(f.size)} → ${fmtBytes(blob.size)} (${pct >= 0 ? '−' + pct : '+' + -pct}%)`),
            pct < 0 && h('div', { class: 'msg error' }, 'Bigger than the original: keep your original.'),
            h('button', { type: 'button', class: 'small', onclick: () => download(blob, name) }, 'Download')));
        } catch (e) {
          if (me !== runId) return;
          results.append(h('figure', {}, h('div', {}, f.name), h('div', { class: 'msg error' }, 'Could not compress this image: ' + e.message)));
        }
      }
      allBtn.disabled = outputs.length < 2;
      status.set(`Done. ${fmtBytes(before)} → ${fmtBytes(after)} in total.`, 'ok');
    }

    root.classList.add('stack');
    root.append(
      h('div', { class: 'row' }, field('Format', format), qField, field('Max width (px)', maxW)),
      dropzone({ accept: 'image/*,.svg', multiple: true, hint: 'JPEG, PNG, WebP, GIF, BMP, SVG', onFiles: run }),
      status, results, allBtn);
  },
};

// ---- Edit image: rotate, flip, crop, resize, convert ------------------------

export const imageEdit = {
  id: 'image-edit', group: G, name: 'Edit image',
  desc: 'Crop, rotate, flip, resize and convert to PNG, JPEG or WebP.',
  keywords: 'crop rotate resize convert svg png jpg webp flip',
  render(root) {
    let src = null, file = null;           // src: ImageBitmap or HTMLImageElement
    let rot = 0, flipX = false, flipY = false;
    let crop = null;                        // {x,y,w,h} in rotated-image pixels
    const view = h('canvas', { style: { maxWidth: '100%', cursor: 'crosshair', touchAction: 'none', display: 'block', margin: '0 auto' } });
    const info = msg();
    const status = msg();
    const outW = h('input', { type: 'number', min: 1 });
    const outH = h('input', { type: 'number', min: 1 });
    const lock = h('input', { type: 'checkbox', checked: true });
    const format = h('select', {}, h('option', { value: 'png' }, 'PNG'), h('option', { value: 'jpeg' }, 'JPEG'), h('option', { value: 'webp' }, 'WebP'));
    const quality = h('input', { type: 'range', min: 10, max: 100, value: 85 });
    const qLabel = h('span', {}, '85%');
    const qField = field(h('span', {}, 'Quality ', qLabel), quality);
    qField.hidden = true;
    quality.addEventListener('input', () => (qLabel.textContent = quality.value + '%'));
    format.addEventListener('change', () => (qField.hidden = format.value === 'png'));

    const size = () => {
      const w = src.width, hh = src.height;
      return rot % 180 ? [hh, w] : [w, hh];
    };
    const area = () => crop || { x: 0, y: 0, w: size()[0], h: size()[1] };

    // Draw the rotated/flipped full image into ctx at scale s.
    const drawFull = (ctx, s) => {
      const [W, H] = size();
      ctx.save();
      ctx.translate(W * s / 2, H * s / 2);
      ctx.rotate(rot * Math.PI / 180);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(src, -src.width * s / 2, -src.height * s / 2, src.width * s, src.height * s);
      ctx.restore();
    };

    let scale = 1;
    const redraw = () => {
      const [W, H] = size();
      scale = Math.min(1, 900 / W, 520 / H);
      view.width = Math.round(W * scale); view.height = Math.round(H * scale);
      const ctx = view.getContext('2d');
      ctx.clearRect(0, 0, view.width, view.height);
      drawFull(ctx, scale);
      if (crop) {
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        const c = { x: crop.x * scale, y: crop.y * scale, w: crop.w * scale, h: crop.h * scale };
        ctx.fillRect(0, 0, view.width, c.y);
        ctx.fillRect(0, c.y + c.h, view.width, view.height - c.y - c.h);
        ctx.fillRect(0, c.y, c.x, c.h);
        ctx.fillRect(c.x + c.w, c.y, view.width - c.x - c.w, c.h);
        ctx.strokeStyle = '#fff'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
        ctx.strokeRect(c.x + .5, c.y + .5, c.w - 1, c.h - 1);
      }
      const a = area();
      info.set(`Original ${src.width}×${src.height}${crop ? ` · crop ${a.w}×${a.h}` : ''} — drag on the picture to crop.`);
    };
    const resetSize = () => { const a = area(); outW.value = a.w; outH.value = a.h; };

    // Drag to crop.
    let start = null;
    const pt = (e) => {
      const r = view.getBoundingClientRect();
      const [W, H] = size();
      return [Math.max(0, Math.min(W, (e.clientX - r.left) / r.width * W)), Math.max(0, Math.min(H, (e.clientY - r.top) / r.height * H))];
    };
    view.addEventListener('pointerdown', (e) => { if (!src) return; start = pt(e); view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', (e) => {
      if (!start) return;
      if (!e.buttons) { start = null; resetSize(); return; }
      const [x, y] = pt(e);
      const c = { x: Math.round(Math.min(x, start[0])), y: Math.round(Math.min(y, start[1])), w: Math.round(Math.abs(x - start[0])), h: Math.round(Math.abs(y - start[1])) };
      crop = c.w > 2 && c.h > 2 ? c : null;
      redraw();
    });
    const endDrag = () => { if (start) { start = null; resetSize(); } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => view.addEventListener(t, endDrag));

    outW.addEventListener('input', () => { if (lock.checked && +outW.value) { const a = area(); outH.value = Math.max(1, Math.round(+outW.value * a.h / a.w)); } });
    outH.addEventListener('input', () => { if (lock.checked && +outH.value) { const a = area(); outW.value = Math.max(1, Math.round(+outH.value * a.w / a.h)); } });

    const act = (fn) => () => { if (!src) return; fn(); crop = null; redraw(); resetSize(); };
    const tools = h('div', { class: 'row' },
      h('button', { type: 'button', class: 'ghost', onclick: act(() => (rot = (rot + 270) % 360)) }, '⟲ Rotate left'),
      h('button', { type: 'button', class: 'ghost', onclick: act(() => (rot = (rot + 90) % 360)) }, '⟳ Rotate right'),
      h('button', { type: 'button', class: 'ghost', onclick: act(() => (rot % 180 ? (flipY = !flipY) : (flipX = !flipX))) }, '⇋ Flip across'),
      h('button', { type: 'button', class: 'ghost', onclick: act(() => (rot % 180 ? (flipX = !flipX) : (flipY = !flipY))) }, '⇵ Flip down'),
      h('button', { type: 'button', class: 'ghost', onclick: act(() => {}) }, 'Clear crop'));

    const save = h('button', { type: 'button' }, 'Save image');
    save.addEventListener('click', async () => {
      const w = Math.round(+outW.value), hh = Math.round(+outH.value);
      if (!(w > 0 && hh > 0)) return status.set('Enter a width and height.', 'error');
      if (w * hh > 100e6) return status.set('That size is too big (over 100 megapixels).', 'error');
      save.disabled = true;
      status.set('Saving…');
      try {
        const [W, H] = size();
        const full = document.createElement('canvas');
        full.width = W; full.height = H;
        drawFull(full.getContext('2d'), 1);
        const a = area();
        const out = document.createElement('canvas');
        out.width = w; out.height = hh;
        const ctx = out.getContext('2d');
        if (format.value === 'jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh); }
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(full, a.x, a.y, a.w, a.h, 0, 0, w, hh);
        const blob = await encodeImage(ctx.getImageData(0, 0, w, hh), format.value, +quality.value);
        download(blob, baseName(file.name) + '-edited' + EXT[format.value]);
        status.set(`Saved ${w}×${hh}, ${fmtBytes(blob.size)}.`, 'ok');
      } catch (e) {
        status.set('Could not save: ' + e.message, 'error');
      }
      save.disabled = false;
    });

    const editor = h('div', { class: 'stack', hidden: true },
      tools, view, info,
      h('div', { class: 'row' }, field('Width (px)', outW), field('Height (px)', outH), h('label', { class: 'check' }, lock, 'Keep shape'),
        h('button', { type: 'button', class: 'ghost small', onclick: () => src && resetSize() }, 'Reset size')),
      h('div', { class: 'row' }, field('Save as', format), qField),
      save, status);

    const openErr = msg();
    root.classList.add('stack');
    root.append(
      dropzone({ accept: 'image/*,.svg', title: 'Choose an image or drop it here', hint: 'JPEG, PNG, WebP, GIF, BMP, SVG', onFiles: async ([f]) => {
        try {
          const next = await openImage(f);
          src?.close?.();
          src = next;
          file = f; rot = 0; flipX = flipY = false; crop = null;
          editor.hidden = false;
          redraw(); resetSize();
          openErr.set('');
          status.set('');
        } catch (e) { openErr.set('Could not open that image.', 'error'); }
      } }),
      openErr,
      editor);
  },
};

const isSvg = (f) => f.type === 'image/svg+xml' || /\.svg$/i.test(f.name);

// Opens any image the browser can show, including SVG (which createImageBitmap
// can't read directly). SVGs are drawn at their stated size, or 512×512 if they
// don't state one.
async function openImage(file) {
  if (!isSvg(file)) return createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 512, hh = img.naturalHeight || 512;
    const c = document.createElement('canvas');
    c.width = w; c.height = hh;
    c.getContext('2d').drawImage(img, 0, 0, w, hh);
    return createImageBitmap(c);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// SVG → ImageData for the encoder (the encoder worker can't open SVG itself).
async function svgPixels(file, fmt, maxW) {
  const bmp = await openImage(file);
  let w = bmp.width, hh = bmp.height;
  if (maxW && w > maxW) { hh = Math.max(1, Math.round(hh * maxW / w)); w = maxW; }
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const ctx = c.getContext('2d');
  if (fmt === 'jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, hh);
  bmp.close();
  return ctx.getImageData(0, 0, w, hh);
}

// ---- PDFs ------------------------------------------------------------------

async function loadPdf(file) {
  let bytes;
  try { bytes = await file.arrayBuffer(); } catch { throw new Error(`Could not read ${file.name}.`); }
  try {
    const doc = await PDFLib.PDFDocument.load(bytes);
    if (!doc.getPageCount()) throw new Error('no pages');
    return doc;
  } catch (e) {
    if (e instanceof PDFLib.EncryptedPDFError || /encrypt/i.test(e.message)) {
      throw new Error(`${file.name} is password-protected. Remove the password first (open it, then Print → Save as PDF), then try again.`);
    }
    throw new Error(`${file.name} isn't a PDF this tool can read.`);
  }
}

export const pdfMerge = {
  id: 'pdf-merge', group: G, name: 'Merge PDFs', vendor: ['pdf-lib'],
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
          const doc = await loadPdf(f);
          const pages = await out.copyPages(doc, doc.getPageIndices());
          pages.forEach((p) => out.addPage(p));
        }
        const bytes = await out.save();
        download(bytes, 'merged.pdf', 'application/pdf');
        status.set(`Merged ${files.length} files, ${out.getPageCount()} pages (${fmtBytes(bytes.length)}).`, 'ok');
      } catch (e) {
        status.set(e.message, 'error');
      }
      go.disabled = files.length < 2;
    });
    root.classList.add('stack');
    root.append(dropzone({ accept: '.pdf,application/pdf', multiple: true, title: 'Add PDFs or drop them here', onFiles: (f) => { files.push(...f); draw(); } }), list, go, status);
  },
};

export const pdfSplit = {
  id: 'pdf-split', group: G, name: 'Split PDF', vendor: ['pdf-lib'],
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
      const doc0 = doc, file0 = file;   // a new file dropped mid-split mustn't mix in
      const n = doc0.getPageCount();
      let groups;
      if (mode.value === 'every') groups = [...Array(n)].map((_, i) => [i]);
      else {
        groups = parseRanges(ranges.value, n);
        if (!groups) return status.set(`Use page numbers from 1 to ${n}, like 1-3, 5.`, 'error');
      }
      go.disabled = true;
      status.set('Splitting…');
      try {
        const make = async (idx) => {
          const out = await PDFLib.PDFDocument.create();
          (await out.copyPages(doc0, idx)).forEach((p) => out.addPage(p));
          return out.save();
        };
        const base = baseName(file0.name);
        if (mode.value === 'one') {
          download(await make(groups.flat()), `${base}-pages.pdf`, 'application/pdf');
        } else {
          const z = {};
          for (const g of groups) {
            const label = g.length === 1 ? `${g[0] + 1}` : `${g[0] + 1}-${g[g.length - 1] + 1}`;
            let name = `${base}-p${label}.pdf`, k = 2;
            while (z[name]) name = `${base}-p${label}-${k++}.pdf`;
            z[name] = await make(g);
          }
          download(await zipFiles(z, 0), `${base}-split.zip`, 'application/zip');
        }
        status.set('Done.', 'ok');
      } catch (e) {
        status.set('Could not split: ' + e.message, 'error');
      }
      go.disabled = false;
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: '.pdf,application/pdf', title: 'Choose a PDF or drop it here', onFiles: async ([f]) => {
        try {
          file = f;
          doc = await loadPdf(f);
          info.set(`${f.name}: ${doc.getPageCount()} pages`, 'ok');
          go.disabled = false;
        } catch (e) { info.set(e.message, 'error'); go.disabled = true; }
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

export const pdfPages = {
  id: 'pdf-pages', group: G, name: 'Rotate & reorder PDF pages', vendor: ['pdf-lib'],
  desc: 'Rotate, move or delete pages in a PDF and save a new copy.',
  keywords: 'rotate reorder delete remove pages organise organize',
  render(root) {
    let doc = null, file = null, pages = [];   // pages: {index, turn, w, h}
    const list = h('ul', { class: 'files' });
    const info = msg();
    const status = msg();
    const save = h('button', { type: 'button', disabled: true }, 'Save new PDF');
    const all = h('div', { class: 'row', hidden: true },
      h('button', { type: 'button', class: 'ghost small', onclick: () => { pages.forEach((p) => (p.turn = (p.turn + 270) % 360)); draw(); } }, '⟲ Rotate all left'),
      h('button', { type: 'button', class: 'ghost small', onclick: () => { pages.forEach((p) => (p.turn = (p.turn + 90) % 360)); draw(); } }, '⟳ Rotate all right'),
      h('button', { type: 'button', class: 'ghost small', onclick: () => { pages.reverse(); draw(); } }, 'Reverse order'));
    const shape = (p) => {
      const turned = p.turn % 180 ? [p.h, p.w] : [p.w, p.h];
      return `${Math.round(turned[0] * 0.3528)}×${Math.round(turned[1] * 0.3528)} mm, ${turned[0] > turned[1] ? 'landscape' : 'portrait'}`;
    };
    const draw = () => {
      list.replaceChildren(...pages.map((p, i) => h('li', {},
        h('span', { class: 'name' }, `Page ${p.index + 1}`, p.turn ? ` · turned ${p.turn}°` : ''),
        h('span', { class: 'size' }, shape(p)),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': `Rotate page ${p.index + 1} left`, onclick: () => { p.turn = (p.turn + 270) % 360; draw(); } }, '⟲'),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': `Rotate page ${p.index + 1} right`, onclick: () => { p.turn = (p.turn + 90) % 360; draw(); } }, '⟳'),
        h('button', { type: 'button', class: 'ghost small', disabled: i === 0, 'aria-label': 'Move up', onclick: () => { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; draw(); } }, '↑'),
        h('button', { type: 'button', class: 'ghost small', disabled: i === pages.length - 1, 'aria-label': 'Move down', onclick: () => { [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; draw(); } }, '↓'),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': `Delete page ${p.index + 1}`, onclick: () => { pages.splice(i, 1); draw(); } }, '✕'))));
      save.disabled = !pages.length;
      if (doc) info.set(`${file.name}: ${pages.length} of ${doc.getPageCount()} pages kept.`, 'ok');
    };
    save.addEventListener('click', async () => {
      save.disabled = true;
      status.set('Saving…');
      const doc0 = doc, file0 = file, plan = pages.map((p) => ({ ...p }));   // snapshot
      try {
        const out = await PDFLib.PDFDocument.create();
        const copied = await out.copyPages(doc0, plan.map((p) => p.index));
        copied.forEach((pg, i) => {
          const now = pg.getRotation().angle;
          pg.setRotation(PDFLib.degrees((((now + plan[i].turn) % 360) + 360) % 360));
          out.addPage(pg);
        });
        const bytes = await out.save();
        download(bytes, baseName(file0.name) + '-edited.pdf', 'application/pdf');
        status.set(`Saved ${plan.length} pages (${fmtBytes(bytes.length)}).`, 'ok');
      } catch (e) { status.set('Could not save: ' + e.message, 'error'); }
      save.disabled = false;
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: '.pdf,application/pdf', title: 'Choose a PDF or drop it here', onFiles: async ([f]) => {
        try {
          file = f;
          doc = await loadPdf(f);
          pages = doc.getPages().map((pg, index) => {
            const { width, height } = pg.getSize();
            const r = pg.getRotation().angle % 180;
            return { index, turn: 0, w: r ? height : width, h: r ? width : height };
          });
          all.hidden = false;
          status.set('');
          draw();
        } catch (e) { info.set(e.message, 'error'); doc = null; pages = []; all.hidden = true; draw(); }
      } }),
      info, all, list, save, status);
  },
};

const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] };

export const imagesToPdf = {
  id: 'images-to-pdf', group: G, name: 'Images to PDF', vendor: ['pdf-lib'],
  desc: 'Turn photos or scans into one PDF, one image per page.',
  keywords: 'jpg png photo scan convert pdf',
  render(root) {
    let files = [];
    const list = h('ul', { class: 'files' });
    const sizeSel = h('select', {}, h('option', { value: 'fit' }, 'Same size as each image'), h('option', { value: 'a4' }, 'A4'), h('option', { value: 'letter' }, 'US Letter'));
    const margin = h('select', {}, h('option', { value: '0' }, 'None'), h('option', { value: '18', selected: true }, 'Small'), h('option', { value: '42' }, 'Large'));
    const status = msg();
    const go = h('button', { type: 'button', disabled: true }, 'Make PDF');
    const draw = () => {
      list.replaceChildren(...files.map((f, i) => h('li', {},
        h('span', { class: 'name' }, `${i + 1}. ${f.name}`),
        h('span', { class: 'size' }, fmtBytes(f.size)),
        h('button', { type: 'button', class: 'ghost small', disabled: i === 0, 'aria-label': 'Move up', onclick: () => { [files[i - 1], files[i]] = [files[i], files[i - 1]]; draw(); } }, '↑'),
        h('button', { type: 'button', class: 'ghost small', disabled: i === files.length - 1, 'aria-label': 'Move down', onclick: () => { [files[i + 1], files[i]] = [files[i], files[i + 1]]; draw(); } }, '↓'),
        h('button', { type: 'button', class: 'ghost small', 'aria-label': 'Remove', onclick: () => { files.splice(i, 1); draw(); } }, '✕'))));
      go.disabled = !files.length;
    };
    go.addEventListener('click', async () => {
      go.disabled = true;
      try {
        const pdf = await PDFLib.PDFDocument.create();
        const m = +margin.value;
        for (const [i, f] of files.entries()) {
          status.set(`Adding image ${i + 1} of ${files.length}…`);
          // Redraw through a canvas so phone photos come out the right way up
          // (EXIF rotation) and every format becomes JPEG or PNG for the PDF.
          const bmp = await openImage(f);
          const c = document.createElement('canvas');
          const png = /png|gif|webp|svg/i.test(f.type) || /\.(png|gif|webp|svg)$/i.test(f.name);
          try {
            c.width = bmp.width; c.height = bmp.height;
            const ctx = c.getContext('2d');
            if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
            ctx.drawImage(bmp, 0, 0);
          } finally {
            bmp.close?.();
          }
          const blob = await new Promise((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.92));
          if (!blob) throw new Error('Could not encode ' + f.name);
          const bytes = await blob.arrayBuffer();
          const img = png ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
          let pw, ph;
          if (sizeSel.value === 'fit') { pw = img.width * 0.75 + m * 2; ph = img.height * 0.75 + m * 2; }
          else {
            [pw, ph] = PAGE_SIZES[sizeSel.value];
            if (img.width > img.height) [pw, ph] = [ph, pw];
          }
          const s = Math.min((pw - m * 2) / img.width, (ph - m * 2) / img.height);
          const w = img.width * s, hh = img.height * s;
          pdf.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
        }
        const out = await pdf.save();
        download(out, files.length === 1 ? baseName(files[0].name) + '.pdf' : 'images.pdf', 'application/pdf');
        status.set(`Made a ${files.length}-page PDF (${fmtBytes(out.length)}).`, 'ok');
      } catch (e) {
        status.set('Could not make the PDF: ' + e.message, 'error');
      }
      go.disabled = !files.length;
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: 'image/*,.svg', multiple: true, title: 'Add images or drop them here', hint: 'JPEG, PNG, WebP, GIF, BMP, SVG', onFiles: (f) => { files.push(...f); draw(); } }),
      list, h('div', { class: 'row' }, field('Page size', sizeSel), field('Margin', margin)), go, status);
  },
};

// ---- ZIP and audio -----------------------------------------------------------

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
      go.disabled = true;
      status.set('Zipping…');
      try {
        const z = {};
        for (const f of files) {
          let n = f.name, k = 1;
          while (z[n]) n = baseName(f.name) + `-${k++}` + (f.name.match(/\.[^.]+$/) || [''])[0];
          z[n] = new Uint8Array(await f.arrayBuffer());
        }
        const out = await zipFiles(z, 6);
        let fname = name.value.trim() || 'files.zip';
        if (!fname.toLowerCase().endsWith('.zip')) fname += '.zip';
        download(out, fname, 'application/zip');
        status.set(`Made ${fname} (${fmtBytes(out.length)}).`, 'ok');
      } catch (e) { status.set('Could not make the ZIP: ' + e.message, 'error'); }
      go.disabled = !files.length;
    });
    root.classList.add('stack');
    root.append(
      h('h2', {}, 'Make a ZIP'),
      dropzone({ multiple: true, title: 'Add files or drop them here', onFiles: (f) => { files.push(...f); draw(); } }),
      list, h('div', { class: 'row' }, field('ZIP name', name), go), status,
      h('h2', {}, 'Open a ZIP'),
      dropzone({ accept: '.zip,application/zip', title: 'Choose a ZIP or drop it here', onFiles: async ([f]) => {
        status2.set('Opening…');
        inside.replaceChildren();
        try {
          const data = new Uint8Array(await f.arrayBuffer());
          const entries = await work('unzip', { data }, [data.buffer]);
          const names = Object.keys(entries);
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
    go.addEventListener('click', async () => {
      const s = Math.max(0, +start.value), e = Math.min(buffer.duration, +end.value);
      if (!(e > s)) return status.set('End must be after start.', 'error');
      go.disabled = true;
      status.set('Saving…');
      try {
        const from = Math.floor(s * buffer.sampleRate), to = Math.floor(e * buffer.sampleRate);
        const channels = [...Array(buffer.numberOfChannels)].map((_, c) => buffer.getChannelData(c).slice(from, to));
        const wav = await work('wav', { channels, rate: buffer.sampleRate, fade: fade.checked }, channels.map((c) => c.buffer));
        download(wav, baseName(file.name) + '-trim.wav', 'audio/wav');
        status.set(`Saved ${(e - s).toFixed(1)} s (${fmtBytes(wav.byteLength)}).`, 'ok');
      } catch (err) { status.set('Could not save: ' + err.message, 'error'); }
      go.disabled = false;
    });
    root.classList.add('stack');
    root.append(
      dropzone({ accept: 'audio/*', title: 'Choose an audio file or drop it here', hint: 'MP3, WAV, OGG, M4A, FLAC', onFiles: async ([f]) => {
        status.set('Reading…');
        try {
          file = f;
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          try { buffer = await ctx.decodeAudioData(await f.arrayBuffer()); }
          finally { ctx.close(); }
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


export const videoToGif = {
  id: 'video-gif', group: G, name: 'Video to GIF',
  desc: 'Turn a video clip into an animated GIF.',
  keywords: 'mp4 webm mov clip animate convert gif',
  render(root) {
    let file = null, videoUrl = null, gifUrl = null, gifBlob = null;
    const video = h('video', { controls: true, muted: true, playsinline: true, style: { width: '100%', maxHeight: '340px', borderRadius: '10px', background: '#000' } });
    const start = h('input', { type: 'number', min: 0, step: 0.1, value: 0 });
    const end = h('input', { type: 'number', min: 0, step: 0.1, value: 5 });
    const fps = h('select', {},
      h('option', { value: '8' }, '8 fps — smallest'),
      h('option', { value: '12', selected: true }, '12 fps — balanced'),
      h('option', { value: '15' }, '15 fps — smooth'),
      h('option', { value: '20' }, '20 fps — very smooth'));
    const widthSel = h('select', {},
      h('option', { value: '320' }, '320 px'),
      h('option', { value: '480', selected: true }, '480 px'),
      h('option', { value: '640' }, '640 px'),
      h('option', { value: '0' }, 'Original size'));
    const loop = h('input', { type: 'checkbox', checked: true });
    const setStart = h('button', { type: 'button', class: 'ghost small', onclick: () => (start.value = video.currentTime.toFixed(1)) }, 'Use current');
    const setEnd = h('button', { type: 'button', class: 'ghost small', onclick: () => (end.value = video.currentTime.toFixed(1)) }, 'Use current');
    const go = h('button', { type: 'button', disabled: true }, 'Make GIF');
    const status = msg();
    const outImg = h('img', { alt: 'Generated GIF preview', style: { maxWidth: '100%', maxHeight: '340px', borderRadius: '10px', display: 'block', margin: '0 auto' } });
    const dlBtn = h('button', { type: 'button', onclick: () => gifBlob && download(gifBlob, baseName(file.name) + '.gif', 'image/gif') }, 'Download GIF');
    const resultBox = h('div', { class: 'stack', hidden: true }, outImg, h('div', { class: 'row' }, dlBtn));
    const editor = h('div', { class: 'stack', hidden: true },
      video,
      h('div', { class: 'row' }, field('Start (s)', start), setStart, field('End (s)', end), setEnd),
      h('div', { class: 'row' }, field('Frame rate', fps), field('Width', widthSel), h('label', { class: 'check' }, loop, 'Loop forever')),
      go, resultBox);

    const seekTo = (t) => new Promise((resolve, reject) => {
      const onSeeked = () => { cleanup(); resolve(); };
      const onErr = () => { cleanup(); reject(new Error('Could not read video frame.')); };
      const cleanup = () => { video.removeEventListener('seeked', onSeeked); video.removeEventListener('error', onErr); };
      video.addEventListener('seeked', onSeeked, { once: true });
      video.addEventListener('error', onErr, { once: true });
      video.currentTime = t;
    });

    go.addEventListener('click', async () => {
      const s = Math.max(0, +start.value);
      const e = Math.min(video.duration || 0, +end.value);
      if (!(e > s)) return status.set('End must be after start.', 'error');
      const rate = +fps.value;
      const total = Math.max(1, Math.round((e - s) * rate));
      if (total > 300) return status.set(`That would be ${total} frames (max 300). Shorten the clip or lower the FPS.`, 'error');

      go.disabled = true;
      resultBox.hidden = true;
      video.pause();
      try {
        const maxW = +widthSel.value;
        let w = video.videoWidth, hh = video.videoHeight;
        if (maxW && w > maxW) { hh = Math.max(1, Math.round(hh * maxW / w)); w = maxW; }
        const c = document.createElement('canvas');
        c.width = w; c.height = hh;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const frames = [];
        for (let i = 0; i < total; i++) {
          status.set(`Capturing frame ${i + 1} of ${total}…`);
          await seekTo(Math.min(e, s + i / rate));
          ctx.drawImage(video, 0, 0, w, hh);
          frames.push(ctx.getImageData(0, 0, w, hh).data.buffer);
        }
        status.set(`Encoding ${total} frames (${w}×${hh})…`);
        const bytes = await work('gif', { frames, width: w, height: hh, delay: Math.round(100 / rate), loop: loop.checked }, frames);
        gifBlob = new Blob([bytes], { type: 'image/gif' });
        if (gifUrl) URL.revokeObjectURL(gifUrl);
        gifUrl = URL.createObjectURL(gifBlob);
        outImg.src = gifUrl;
        resultBox.hidden = false;
        status.set(`Ready: ${w}×${hh}, ${total} frames (${fmtBytes(gifBlob.size)}).`, 'ok');
      } catch (err) {
        status.set('Could not make GIF: ' + err.message, 'error');
      }
      go.disabled = false;
    });

    root.classList.add('stack');
    root.append(
      dropzone({ accept: 'video/*,.mp4,.webm,.mov,.m4v', title: 'Choose a video or drop it here', hint: 'MP4, WebM, MOV (best for short clips up to ~15 s)', onFiles: async ([f]) => {
        status.set('Loading video…');
        resultBox.hidden = true;
        try {
          file = f;
          if (videoUrl) URL.revokeObjectURL(videoUrl);
          videoUrl = URL.createObjectURL(f);
          await new Promise((resolve, reject) => {
            video.onloadedmetadata = resolve;
            video.onerror = () => reject(new Error('unsupported format'));
            video.src = videoUrl;
          });
          const dur = video.duration || 0;
          start.value = 0;
          end.value = Math.min(dur, 10).toFixed(1);
          start.max = end.max = dur;
          editor.hidden = false;
          go.disabled = false;
          status.set(`${f.name}: ${video.videoWidth}×${video.videoHeight}, ${dur.toFixed(1)} s`, 'ok');
        } catch {
          status.set('Could not play that video in this browser.', 'error');
        }
      } }),
      status, editor);
  },
};

// Image encoder worker: Squoosh's MozJPEG, WebP and OxiPNG compiled to WebAssembly.
// Each codec is loaded the first time it is needed. The only network use is
// loading the codec's own .wasm file from this site (../vendor/squoosh/).
import { defaultOptions as jpegDefaults } from '../vendor/squoosh/mozjpeg_options.js';
import { defaultOptions as webpDefaults } from '../vendor/squoosh/webp_options.js';

const cache = {};
function once(key, make) {
  if (!cache[key]) cache[key] = make().catch((e) => { delete cache[key]; throw e; });
  return cache[key];
}

const jpegModule = () => once('jpeg', async () =>
  (await import('../vendor/squoosh/mozjpeg_enc.js')).default({ noInitialRun: true }));

const webpModule = () => once('webp', async () => {
  try {
    return await (await import('../vendor/squoosh/webp_enc_simd.js')).default({ noInitialRun: true });
  } catch {
    return (await import('../vendor/squoosh/webp_enc.js')).default({ noInitialRun: true });
  }
});

const pngModule = () => once('png', async () => {
  const m = await import('../vendor/squoosh/squoosh_oxipng.js');
  await m.default();
  return m;
});

async function pixels({ file, imageData, maxW, format }) {
  if (imageData) return imageData;
  const bmp = await createImageBitmap(file);
  let w = bmp.width, h = bmp.height;
  if (maxW && w > maxW) { h = Math.max(1, Math.round(h * maxW / w)); w = maxW; }
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  if (format === 'jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return ctx.getImageData(0, 0, w, h);
}

async function encode(p) {
  const img = await pixels(p);
  const { data, width, height } = img;
  let out;
  if (p.format === 'jpeg') {
    const m = await jpegModule();
    out = m.encode(data, width, height, { ...jpegDefaults, quality: p.quality });
  } else if (p.format === 'webp') {
    const m = await webpModule();
    out = m.encode(data, width, height, { ...webpDefaults, quality: p.quality });
    if (!out) throw new Error('WebP encoding failed');
  } else if (p.format === 'png') {
    const m = await pngModule();
    // level 2 = Squoosh's default effort; good size for the time it takes.
    out = m.optimise_raw(data, width, height, 2, false, true);
  } else throw new Error('Unknown format ' + p.format);
  const buffer = new Uint8Array(out).slice().buffer;
  return { buffer, width, height };
}

onmessage = async ({ data: { id, type, payload } }) => {
  try {
    if (type !== 'encode') throw new Error('Unknown job ' + type);
    const result = await encode(payload);
    postMessage({ id, result }, [result.buffer]);
  } catch (e) {
    postMessage({ id, error: e.message || String(e) });
  }
};

import { h, field, msg, copyButton } from '../ui.js';

const G = 'Design';

export function parseColor(str) {
  // Canvas ignores colours it can't read, so set two different starting
  // colours: if both end up the same, the input was a real colour.
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const read = (start) => { c.fillStyle = start; c.fillStyle = str.trim(); return c.fillStyle; };
  const a = read('#000000'), b = read('#ffffff');
  if (!str.trim() || a !== b) return null;
  c.clearRect(0, 0, 1, 1);
  c.fillRect(0, 0, 1, 1);
  const [r, g, bl, al] = c.getImageData(0, 0, 1, 1).data;
  return { r, g, b: bl, a: +(al / 255).toFixed(2) };
}

const hex2 = (n) => n.toString(16).padStart(2, '0');
function toHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let hh = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60;
  }
  return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)];
}
function luminance({ r, g, b }) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export const color = {
  id: 'color', group: G, name: 'Colour converter',
  desc: 'Convert HEX, RGB and HSL, and check text contrast.',
  keywords: 'color hex rgb hsl contrast wcag picker',
  render(root) {
    const input = h('input', { type: 'text', value: '#2f6f5e' });
    const pick = h('input', { type: 'color', value: '#2f6f5e', 'aria-label': 'Pick a colour' });
    const swatch = h('div', { class: 'preview-box', style: { minHeight: '120px' } });
    const out = h('dl', { class: 'kv' });
    const status = msg();
    const contrast = h('div', { class: 'stat-row' });
    const draw = () => {
      const c = parseColor(input.value);
      if (!c) return status.set('Could not read that colour. Try #ff8800, rgb(255 136 0) or a name like teal.', 'error');
      status.set('');
      const hex = '#' + hex2(c.r) + hex2(c.g) + hex2(c.b) + (c.a < 1 ? hex2(Math.round(c.a * 255)) : '');
      const [hh, s, l] = toHsl(c);
      pick.value = hex.slice(0, 7);
      swatch.style.background = hex;
      const rows = [
        ['HEX', hex],
        ['RGB', c.a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})` : `rgb(${c.r}, ${c.g}, ${c.b})`],
        ['HSL', c.a < 1 ? `hsla(${hh}, ${s}%, ${l}%, ${c.a})` : `hsl(${hh}, ${s}%, ${l}%)`],
      ];
      out.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v), copyButton(() => v)]));
      const L = luminance(c);
      contrast.replaceChildren(...[['white', 1], ['black', 0]].map(([name, lum]) => {
        const ratio = (Math.max(L, lum) + 0.05) / (Math.min(L, lum) + 0.05);
        const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large text only' : 'Fails';
        return h('div', { class: 'stat', style: { background: hex, color: name } },
          h('b', {}, ratio.toFixed(2) + ':1'), h('span', { style: { color: name } }, `${name} text: ${grade}`));
      }));
    };
    input.addEventListener('input', draw);
    pick.addEventListener('input', () => { input.value = pick.value; draw(); });
    root.classList.add('stack');
    root.append(h('div', { class: 'row' }, field('Colour', input), pick), status, swatch, out, h('h2', {}, 'Contrast'), contrast);
    draw();
  },
};

export const gradient = {
  id: 'gradient', group: G, name: 'CSS gradient',
  desc: 'Build a linear or radial gradient and copy the CSS.',
  keywords: 'background css linear radial',
  render(root) {
    const type = h('select', {}, h('option', { value: 'linear' }, 'Linear'), h('option', { value: 'radial' }, 'Radial'));
    const angle = h('input', { type: 'range', min: 0, max: 360, value: 135 });
    const angleLabel = h('span', {}, '135°');
    const stopsBox = h('div', { class: 'stack' });
    let stops = [{ c: '#6cc3a8', p: 0 }, { c: '#2f4f8f', p: 100 }];
    const preview = h('div', { class: 'preview-box', style: { minHeight: '220px' } });
    const code = h('div', { class: 'out' });
    const css = () => {
      const list = [...stops].sort((a, b) => a.p - b.p).map((s) => `${s.c} ${s.p}%`).join(', ');
      return type.value === 'linear' ? `linear-gradient(${angle.value}deg, ${list})` : `radial-gradient(circle, ${list})`;
    };
    const draw = () => {
      angleLabel.textContent = angle.value + '°';
      angle.disabled = type.value !== 'linear';
      preview.style.background = css();
      code.textContent = `background: ${css()};`;
    };
    const drawStops = () => {
      stopsBox.replaceChildren(...stops.map((s, i) => {
        const c = h('input', { type: 'color', value: s.c, 'aria-label': `Colour ${i + 1}` });
        const p = h('input', { type: 'range', min: 0, max: 100, value: s.p, 'aria-label': `Position ${i + 1}` });
        c.addEventListener('input', () => { s.c = c.value; draw(); });
        p.addEventListener('input', () => { s.p = +p.value; draw(); });
        return h('div', { class: 'row', style: { alignItems: 'center' } }, c, h('div', { style: { flex: '1' } }, p),
          h('button', { type: 'button', class: 'ghost small', disabled: stops.length <= 2, 'aria-label': 'Remove colour', onclick: () => { stops.splice(i, 1); drawStops(); } }, '✕'));
      }));
      draw();
    };
    type.addEventListener('change', draw);
    angle.addEventListener('input', draw);
    root.classList.add('stack');
    root.append(preview,
      h('div', { class: 'row' }, field('Type', type), field(h('span', {}, 'Angle ', angleLabel), angle)),
      h('h2', {}, 'Colours'), stopsBox,
      h('button', { type: 'button', class: 'ghost', onclick: () => { stops.push({ c: '#f4c06b', p: 50 }); drawStops(); } }, 'Add a colour'),
      code, copyButton(() => code.textContent, 'Copy CSS'));
    drawStops();
  },
};

export const boxShadow = {
  id: 'box-shadow', group: G, name: 'CSS box shadow',
  desc: 'Adjust a shadow with sliders and copy the CSS.',
  keywords: 'shadow css drop',
  render(root) {
    const vals = { x: 0, y: 12, blur: 32, spread: -8, alpha: 30 };
    const col = h('input', { type: 'color', value: '#000000', 'aria-label': 'Shadow colour' });
    const inset = h('input', { type: 'checkbox' });
    const box = h('div', { style: { width: '160px', height: '110px', borderRadius: '14px', background: 'var(--panel)', border: '1px solid var(--line)' } });
    const preview = h('div', { class: 'preview-box', style: { minHeight: '240px', background: 'var(--bg)' } }, box);
    const code = h('div', { class: 'out' });
    const draw = () => {
      const hex = col.value;
      const rgba = `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${vals.alpha / 100})`;
      const v = `${inset.checked ? 'inset ' : ''}${vals.x}px ${vals.y}px ${vals.blur}px ${vals.spread}px ${rgba}`;
      box.style.boxShadow = v;
      code.textContent = `box-shadow: ${v};`;
    };
    const slider = (key, label, min, max, unit = 'px') => {
      const r = h('input', { type: 'range', min, max, value: vals[key] });
      const l = h('span', {}, vals[key] + unit);
      r.addEventListener('input', () => { vals[key] = +r.value; l.textContent = r.value + unit; draw(); });
      return field(h('span', {}, label + ' ', l), r);
    };
    col.addEventListener('input', draw);
    inset.addEventListener('change', draw);
    root.classList.add('stack');
    root.append(preview,
      h('div', { class: 'row' }, slider('x', 'Across', -50, 50), slider('y', 'Down', -50, 50), slider('blur', 'Blur', 0, 100)),
      h('div', { class: 'row' }, slider('spread', 'Spread', -50, 50), slider('alpha', 'Opacity', 0, 100, '%'), field('Colour', col)),
      h('label', { class: 'check' }, inset, 'Inside the box (inset)'),
      code, copyButton(() => code.textContent, 'Copy CSS'));
    draw();
  },
};

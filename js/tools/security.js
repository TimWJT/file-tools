import { h, field, msg, download, copyButton, dropzone, fmtBytes } from '../ui.js';

const G = 'Security & codes';

export const password = {
  id: 'password', group: G, name: 'Password generator',
  desc: 'Make strong random passwords or passphrases.',
  keywords: 'random secure generate passphrase',
  render(root) {
    const len = h('input', { type: 'range', min: 8, max: 64, value: 20 });
    const lenLabel = h('span', {}, '20');
    const opts = { upper: true, lower: true, digits: true, symbols: true, similar: false };
    const boxes = Object.fromEntries(Object.keys(opts).map((k) => [k, h('input', { type: 'checkbox', checked: opts[k] })]));
    const out = h('div', { class: 'out', style: { fontSize: '1.2rem', minHeight: '3em' } });
    const strength = msg();
    const make = () => {
      lenLabel.textContent = len.value;
      let pool = '';
      if (boxes.upper.checked) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      if (boxes.lower.checked) pool += 'abcdefghijklmnopqrstuvwxyz';
      if (boxes.digits.checked) pool += '0123456789';
      if (boxes.symbols.checked) pool += '!@#$%^&*()-_=+[]{};:,.?/~';
      if (boxes.similar.checked) pool = pool.replace(/[Il1O0o]/g, '');
      if (!pool) { out.textContent = ''; return strength.set('Tick at least one kind of character.', 'error'); }
      out.textContent = [...Array(+len.value)].map(() => pool[randInt(pool.length)]).join('');
      const bits = Math.round(+len.value * Math.log2(pool.length));
      strength.set(`About ${bits} bits of randomness — ${bits >= 100 ? 'very strong' : bits >= 70 ? 'strong' : bits >= 50 ? 'okay' : 'weak'}.`, bits >= 70 ? 'ok' : '');
    };
    len.addEventListener('input', make);
    Object.values(boxes).forEach((b) => b.addEventListener('change', make));
    const labels = { upper: 'A–Z', lower: 'a–z', digits: '0–9', symbols: 'Symbols', similar: 'Skip look-alikes (I l 1 O 0)' };
    root.classList.add('stack');
    root.append(out,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: make }, 'New password'), copyButton(() => out.textContent)),
      strength,
      field(h('span', {}, 'Length ', lenLabel), len),
      h('div', { class: 'row' }, ...Object.keys(opts).map((k) => h('label', { class: 'check' }, boxes[k], labels[k]))));
    make();
  },
};

function randInt(n) {
  // Unbiased random integer below n using the browser's secure generator.
  const max = Math.floor(0x100000000 / n) * n;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}

export const hash = {
  id: 'hash', group: G, name: 'Hash text or files',
  desc: 'Get SHA-256, SHA-1, SHA-384 or SHA-512 of text or a file.',
  keywords: 'sha256 checksum digest verify',
  render(root) {
    const text = h('textarea', { placeholder: 'Type text to hash…', style: { minHeight: '120px' } });
    const out = h('dl', { class: 'kv' });
    const status = msg();
    const compare = h('input', { type: 'text', placeholder: 'Paste a hash to compare (optional)' });
    let last = {};
    const algos = ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512'];
    const run = async (bytes, label) => {
      last = {};
      for (const a of algos) last[a] = [...new Uint8Array(await crypto.subtle.digest(a, bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
      out.replaceChildren(...algos.flatMap((a) => [h('dt', {}, a), h('dd', {}, last[a]), copyButton(() => last[a])]));
      status.set(label);
      check();
    };
    const check = () => {
      const c = compare.value.trim().toLowerCase();
      if (!c) return;
      const hit = algos.find((a) => last[a] === c);
      status.set(hit ? `Match: it is the ${hit} hash.` : 'No match with any of these hashes.', hit ? 'ok' : 'error');
    };
    text.addEventListener('input', () => run(new TextEncoder().encode(text.value), 'Hashes of the text above.'));
    compare.addEventListener('input', check);
    root.classList.add('stack');
    root.append(text,
      dropzone({ title: 'Or choose a file to hash', onFiles: async ([f]) => run(await f.arrayBuffer(), `Hashes of ${f.name} (${fmtBytes(f.size)}).`) }),
      compare, status, out);
    run(new TextEncoder().encode(''), 'Hashes of empty text.');
  },
};

export const qr = {
  id: 'qr', group: G, name: 'QR code', vendor: ['qrcode'],
  desc: 'Make a QR code for a link, text or Wi-Fi network.',
  keywords: 'qrcode barcode wifi',
  render(root) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const kind = h('select', {}, h('option', { value: 'text' }, 'Link or text'), h('option', { value: 'wifi' }, 'Wi-Fi network'));
    const text = h('textarea', { placeholder: 'https://…', style: { minHeight: '90px', fontFamily: 'inherit' } }, '');
    const ssid = h('input', { type: 'text' });
    const pass = h('input', { type: 'text' });
    const sec = h('select', {}, h('option', { value: 'WPA' }, 'WPA/WPA2/WPA3'), h('option', { value: 'WEP' }, 'WEP'), h('option', { value: 'nopass' }, 'No password'));
    const wifi = h('div', { class: 'row', hidden: true }, field('Network name', ssid), field('Password', pass), field('Security', sec));
    const ecc = h('select', {}, h('option', { value: 'L' }, 'Low'), h('option', { value: 'M', selected: true }, 'Medium'), h('option', { value: 'Q' }, 'High'), h('option', { value: 'H' }, 'Highest'));
    const size = h('input', { type: 'range', min: 4, max: 16, value: 8 });
    const canvas = h('canvas');
    const box = h('div', { class: 'qr-box', style: { textAlign: 'center' } }, canvas);
    const status = msg();
    const esc = (s) => s.replace(/([\\;,":])/g, '\\$1');
    const content = () => kind.value === 'wifi'
      ? `WIFI:T:${sec.value};S:${esc(ssid.value)};${sec.value === 'nopass' ? '' : `P:${esc(pass.value)};`};`
      : text.value;
    const draw = () => {
      wifi.hidden = kind.value !== 'wifi';
      text.parentElement.hidden = kind.value === 'wifi';
      const data = content();
      if (!data || (kind.value === 'wifi' && !ssid.value)) { canvas.width = canvas.height = 0; return status.set('Enter something to encode.'); }
      try {
        const q = qrcode(0, ecc.value);
        q.addData(data);
        q.make();
        const n = q.getModuleCount(), s = +size.value, pad = 4 * s;
        canvas.width = canvas.height = n * s + pad * 2;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#000';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(pad + c * s, pad + r * s, s, s);
        status.set(`${canvas.width} × ${canvas.width} px`);
      } catch (e) {
        canvas.width = canvas.height = 0;
        status.set('Too much text for one QR code.', 'error');
      }
    };
    [kind, ecc, sec].forEach((x) => x.addEventListener('change', draw));
    [text, ssid, pass, size].forEach((x) => x.addEventListener('input', draw));
    root.classList.add('stack');
    root.append(field('Type', kind), field('Content', text), wifi,
      h('div', { class: 'row' }, field('Error correction', ecc), field('Size', size)),
      box, status,
      h('button', { type: 'button', onclick: () => canvas.width && canvas.toBlob((b) => download(b, 'qr-code.png')) }, 'Download PNG'));
    draw();
  },
};

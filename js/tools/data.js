import { h, field, msg, download, copyButton, dropzone, baseName } from '../ui.js';

const G = 'Data';

// Two text boxes with a convert action in between.
function twoBoxes(root, { inLabel, outLabel, inPlaceholder, buttons, outName }) {
  const input = h('textarea', { placeholder: inPlaceholder, spellcheck: false });
  const output = h('textarea', { readonly: true, spellcheck: false });
  const status = msg();
  const run = (fn) => {
    try { output.value = fn(input.value); status.set(''); }
    catch (e) { output.value = ''; status.set(e.message, 'error'); }
  };
  root.classList.add('stack');
  root.append(
    h('div', { class: 'cols' }, field(inLabel, input), field(outLabel, output)),
    h('div', { class: 'row' },
      ...buttons.map(([label, fn]) => h('button', { type: 'button', onclick: () => run(fn) }, label)),
      copyButton(() => output.value, 'Copy result'),
      outName && h('button', { type: 'button', class: 'ghost', onclick: () => output.value && download(output.value, outName(), 'text/plain') }, 'Download')),
    status);
  return { input, output, status, run };
}

export const jsonFormat = {
  id: 'json-format', group: G, name: 'Format JSON',
  desc: 'Pretty-print, minify and check JSON for errors.',
  keywords: 'beautify validate lint minify',
  render(root) {
    const indent = h('select', {}, h('option', { value: '2' }, '2 spaces'), h('option', { value: '4' }, '4 spaces'), h('option', { value: 'tab' }, 'Tabs'));
    const sort = h('input', { type: 'checkbox' });
    const parse = (t) => {
      try { return JSON.parse(t); }
      catch (e) { throw new Error('Not valid JSON: ' + e.message); }
    };
    const sorted = (v) => Array.isArray(v) ? v.map(sorted)
      : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
    const prep = (t) => (sort.checked ? sorted(parse(t)) : parse(t));
    const ui = twoBoxes(root, {
      inLabel: 'JSON', outLabel: 'Result', inPlaceholder: '{"paste": "your JSON here"}',
      outName: () => 'formatted.json',
      buttons: [
        ['Format', (t) => JSON.stringify(prep(t), null, indent.value === 'tab' ? '\t' : +indent.value)],
        ['Minify', (t) => JSON.stringify(prep(t))],
      ],
    });
    root.prepend(h('div', { class: 'row' }, field('Indent', indent), h('label', { class: 'check' }, sort, 'Sort keys A–Z')));
    ui.input.addEventListener('input', () => {
      if (!ui.input.value.trim()) return ui.status.set('');
      try { JSON.parse(ui.input.value); ui.status.set('Valid JSON', 'ok'); }
      catch (e) { ui.status.set(e.message, 'error'); }
    });
  },
};

export function parseCsv(text, delim) {
  if (!delim) {
    const first = text.split('\n')[0];
    delim = [',', ';', '\t', '|'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  }
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

function toCsv(data) {
  if (!Array.isArray(data)) data = [data];
  const cols = [...new Set(data.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])))];
  const esc = (v) => {
    if (v == null) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.map(esc).join(','), ...data.map((r) => cols.map((c) => esc(r?.[c])).join(','))].join('\n');
}

export const csvJson = {
  id: 'csv-json', group: G, name: 'CSV ↔ JSON',
  desc: 'Turn spreadsheet CSV into JSON, or JSON back into CSV.',
  keywords: 'spreadsheet excel convert table',
  render(root) {
    const header = h('input', { type: 'checkbox', checked: true });
    const types = h('input', { type: 'checkbox', checked: true });
    const guess = (v) => {
      if (!types.checked) return v;
      if (/^-?\d+(\.\d+)?$/.test(v)) return +v;
      if (v === 'true' || v === 'false') return v === 'true';
      return v === '' ? null : v;
    };
    const ui = twoBoxes(root, {
      inLabel: 'Input', outLabel: 'Result', inPlaceholder: 'name,age\nAda,36\nAlan,41',
      outName: () => (ui.output.value.trim().startsWith('[') || ui.output.value.trim().startsWith('{') ? 'data.json' : 'data.csv'),
      buttons: [
        ['CSV → JSON', (t) => {
          const rows = parseCsv(t);
          if (!rows.length) throw new Error('No CSV rows found.');
          if (!header.checked) return JSON.stringify(rows.map((r) => r.map(guess)), null, 2);
          const [head, ...body] = rows;
          return JSON.stringify(body.map((r) => Object.fromEntries(head.map((k, i) => [k, guess(r[i] ?? '')]))), null, 2);
        }],
        ['JSON → CSV', (t) => {
          let d;
          try { d = JSON.parse(t); } catch (e) { throw new Error('Not valid JSON: ' + e.message); }
          return toCsv(d);
        }],
      ],
    });
    root.prepend(
      dropzone({ accept: '.csv,.json,.tsv,.txt', title: 'Open a .csv or .json file (or paste below)', onFiles: async ([f]) => (ui.input.value = await f.text()) }),
      h('div', { class: 'row' }, h('label', { class: 'check' }, header, 'First row is column names'), h('label', { class: 'check' }, types, 'Turn numbers and true/false into real values')));
  },
};

export const urlCode = {
  id: 'url-encode', group: G, name: 'URL encode / decode',
  desc: 'Encode or decode links, and see a URL split into its parts.',
  keywords: 'percent escape query string',
  render(root) {
    const ui = twoBoxes(root, {
      inLabel: 'Text or URL', outLabel: 'Result', inPlaceholder: 'https://example.com/search?q=hello%20world',
      buttons: [
        ['Decode', (t) => { try { return decodeURIComponent(t.replace(/\+/g, ' ')); } catch { throw new Error('That text has a broken % code.'); } }],
        ['Encode', (t) => encodeURIComponent(t)],
        ['Split into parts', (t) => {
          let u;
          try { u = new URL(t.trim()); } catch { throw new Error('Not a full URL (it needs https:// at the start).'); }
          const lines = [`Protocol: ${u.protocol}`, `Host: ${u.host}`, `Path: ${decodeURIComponent(u.pathname)}`];
          if (u.hash) lines.push(`Hash: ${decodeURIComponent(u.hash)}`);
          if ([...u.searchParams].length) {
            lines.push('', 'Query:');
            for (const [k, v] of u.searchParams) lines.push(`  ${k} = ${v}`);
          }
          return lines.join('\n');
        }],
      ],
    });
    ui.input.style.minHeight = ui.output.style.minHeight = '160px';
  },
};

export const base64 = {
  id: 'base64', group: G, name: 'Base64',
  desc: 'Encode text or files to Base64, or decode it back.',
  keywords: 'encode decode data uri',
  render(root) {
    const enc = (t) => { const b = new TextEncoder().encode(t); let s = ''; b.forEach((x) => (s += String.fromCharCode(x))); return btoa(s); };
    const dec = (t) => {
      let s;
      try { s = atob(t.trim().replace(/^data:[^,]*,/, '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '')); }
      catch { throw new Error('Not valid Base64.'); }
      return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
    };
    const ui = twoBoxes(root, { inLabel: 'Input', outLabel: 'Result', buttons: [['Encode', enc], ['Decode', dec]] });
    root.append(dropzone({ title: 'Or turn a file into a Base64 data URL', onFiles: ([f]) => {
      const r = new FileReader();
      r.onload = () => { ui.output.value = r.result; ui.status.set(`${f.name} encoded.`, 'ok'); };
      r.readAsDataURL(f);
    } }));
  },
};

export const timestamp = {
  id: 'timestamp', group: G, name: 'Timestamps',
  desc: 'Convert Unix timestamps to dates and back, in local time and UTC.',
  keywords: 'epoch unix date time iso',
  render(root) {
    const input = h('input', { type: 'text', placeholder: '1733500000 or 2026-12-07 14:30' });
    const picker = h('input', { type: 'datetime-local', step: 1 });
    const out = h('dl', { class: 'kv' });
    const status = msg();
    const show = (d) => {
      if (isNaN(d)) { out.replaceChildren(); return status.set('Could not read that as a date or timestamp.', 'error'); }
      status.set('');
      const rows = [
        ['Unix seconds', Math.floor(d / 1000)],
        ['Unix milliseconds', d.getTime()],
        ['Local', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })],
        ['UTC', d.toUTCString()],
        ['ISO 8601', d.toISOString()],
        ['Relative', relative(d)],
      ];
      out.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v)), copyButton(() => String(v))]));
    };
    const read = () => {
      const t = input.value.trim();
      if (!t) return;
      if (/^-?\d+(\.\d+)?$/.test(t)) {
        const n = +t;
        show(new Date(Math.abs(n) < 1e11 ? n * 1000 : n));
      } else show(new Date(t));
    };
    input.addEventListener('input', read);
    picker.addEventListener('input', () => { input.value = ''; show(new Date(picker.value)); });
    root.classList.add('stack');
    root.append(
      h('div', { class: 'row' }, field('Timestamp or date', input), field('Or pick a date', picker),
        h('button', { type: 'button', class: 'ghost', onclick: () => { input.value = Math.floor(Date.now() / 1000); read(); } }, 'Now')),
      status, out);
    input.value = Math.floor(Date.now() / 1000);
    read();
  },
};

function relative(d) {
  const s = (d - Date.now()) / 1000;
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
  const [u, n] = units.find(([, n]) => Math.abs(s) >= n) || ['second', 1];
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(Math.round(s / n), u);
}

export const wordCount = {
  id: 'word-count', group: G, name: 'Word counter',
  desc: 'Count words, characters, sentences and reading time.',
  keywords: 'characters letters text length',
  render(root) {
    const text = h('textarea', { placeholder: 'Type or paste text…', style: { minHeight: '280px', fontFamily: 'inherit', fontSize: '1rem' } });
    const stats = h('div', { class: 'stat-row' });
    const draw = () => {
      const t = text.value;
      const words = (t.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
      const vals = [
        [words, 'words'],
        [t.length, 'characters'],
        [t.replace(/\s/g, '').length, 'without spaces'],
        [(t.match(/[^.!?…]+[.!?…]+/g) || []).length || (t.trim() ? 1 : 0), 'sentences'],
        [t.split(/\n\s*\n/).filter((p) => p.trim()).length, 'paragraphs'],
        [Math.max(words ? 1 : 0, Math.round(words / 238)) + ' min', 'reading time'],
      ];
      stats.replaceChildren(...vals.map(([n, l]) => h('div', { class: 'stat' }, h('b', {}, String(n)), h('span', {}, l))));
    };
    text.addEventListener('input', draw);
    draw();
    root.classList.add('stack');
    root.append(stats, text);
  },
};

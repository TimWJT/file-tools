// Tool metadata (icons, solid colours, accepted file tags) + saved preferences.

export const ACCENTS = [
  { name: 'Emerald', hex: '#34d399', hover: '#4adeab', soft: '#132e24', fg: '#051b12' },
  { name: 'Coral',   hex: '#fb7185', hover: '#fda4af', soft: '#33151c', fg: '#24070d' },
  { name: 'Amber',   hex: '#fbbf24', hover: '#fcd34d', soft: '#30250c', fg: '#1f1503' },
  { name: 'Sky',     hex: '#38bdf8', hover: '#7dd3fc', soft: '#0f2736', fg: '#061a24' },
  { name: 'Violet',  hex: '#a78bfa', hover: '#c4b5fd', soft: '#221a38', fg: '#140c29' },
  { name: 'Pink',    hex: '#f472b6', hover: '#f9a8d4', soft: '#331426', fg: '#230816' },
];

export const GROUP_COLORS = {
  All: '#f4f4f5',
  Files: '#fb7185',
  Data: '#34d399',
  Design: '#f472b6',
  'Security & codes': '#38bdf8',
  Numbers: '#fbbf24',
};

export const ICONS = {
  compress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  crop:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>',
  merge:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/><rect x="8" y="3" width="13" height="13" rx="2"/></svg>',
  split:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.17-2.83L3 3"/><path d="m15 9 6-6"/></svg>',
  rotate:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
  imgpdf:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
  zip:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>',
  video:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polygon points="10 9 15 12 10 15 10 9"/></svg>',
  audio:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/></svg>',
  json:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/></svg>',
  table:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/></svg>',
  link:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  binary:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  clock:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
  text:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>',
  palette:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2 1.7 1.7 0 0 1 1.7-1.7H18a4 4 0 0 0 4-4.3A10 10 0 0 0 12 2z"/></svg>',
  grad:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 15 15 3"/><path d="M9 21 21 9"/></svg>',
  shadow:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="13" height="13" rx="2"/><path d="M8 21h11a2 2 0 0 0 2-2V8"/></svg>',
  key:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
  hash:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>',
  qr:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7h-6"/></svg>',
  ruler:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 8.7 8.7 21.3c-1 1-2.5 1-3.4 0l-2.6-2.6c-1-1-1-2.5 0-3.4L15.3 2.7c1-1 2.5-1 3.4 0l2.6 2.6c1 1 1 2.5 0 3.4Z"/><path d="m7.5 10.5 2 2"/><path d="m10.5 7.5 2 2"/><path d="m13.5 4.5 2 2"/></svg>',
  pct:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
  star:     '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
};

export const TOOL_META = {
  'image-compress': { ico: 'compress', c: '#38bdf8', accept: ['image'] },
  'image-edit':     { ico: 'crop',     c: '#2dd4bf', accept: ['image', 'svg'] },
  'pdf-merge':      { ico: 'merge',    c: '#fb7185', accept: ['pdf'] },
  'pdf-split':      { ico: 'split',    c: '#f97316', accept: ['pdf'] },
  'pdf-pages':      { ico: 'rotate',   c: '#f43f5e', accept: ['pdf'] },
  'images-to-pdf':  { ico: 'imgpdf',   c: '#fb923c', accept: ['image', 'svg'] },
  'zip':            { ico: 'zip',      c: '#facc15', accept: ['zip', 'any'] },
  'video-gif':      { ico: 'video',    c: '#f472b6', accept: ['video'] },
  'audio-trim':     { ico: 'audio',    c: '#c084fc', accept: ['audio'] },
  'json-format':    { ico: 'json',     c: '#34d399', accept: ['json'] },
  'csv-json':       { ico: 'table',    c: '#2dd4bf', accept: ['csv', 'json'] },
  'url-encode':     { ico: 'link',     c: '#60a5fa', accept: [] },
  'base64':         { ico: 'binary',   c: '#818cf8', accept: ['any'] },
  'timestamp':      { ico: 'clock',    c: '#fbbf24', accept: [] },
  'word-count':     { ico: 'text',     c: '#a3e635', accept: ['text'] },
  'color':          { ico: 'palette',  c: '#f472b6', accept: [] },
  'gradient':       { ico: 'grad',     c: '#e879f9', accept: [] },
  'box-shadow':     { ico: 'shadow',   c: '#a78bfa', accept: [] },
  'password':       { ico: 'key',      c: '#4ade80', accept: [] },
  'hash':           { ico: 'hash',     c: '#22d3ee', accept: ['any'] },
  'qr':             { ico: 'qr',       c: '#818cf8', accept: [] },
  'units':          { ico: 'ruler',    c: '#fb923c', accept: [] },
  'percent':        { ico: 'pct',      c: '#facc15', accept: [] },
};

export function metaFor(id) {
  return TOOL_META[id] || { ico: 'compress', c: '#34d399', accept: [] };
}

export function fileTags(file) {
  const n = file.name.toLowerCase(), t = (file.type || '').toLowerCase();
  const tags = [];
  if (t === 'image/svg+xml' || n.endsWith('.svg')) tags.push('svg');
  else if (t.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/.test(n)) tags.push('image');
  if (t === 'application/pdf' || n.endsWith('.pdf')) tags.push('pdf');
  if (t.includes('zip') || n.endsWith('.zip')) tags.push('zip');
  if (t.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/.test(n)) tags.push('video');
  if (t.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/.test(n)) tags.push('audio');
  if (t === 'application/json' || n.endsWith('.json')) tags.push('json');
  if (t === 'text/csv' || n.endsWith('.csv')) tags.push('csv');
  if (t.startsWith('text/') || /\.(txt|md|log)$/.test(n)) tags.push('text');
  return tags;
}

const DEFAULT_PINS = ['image-compress', 'pdf-merge', 'video-gif'];

export function loadPrefs() {
  const theme = localStorage.getItem('ft_theme') || 'dark';
  const accentName = localStorage.getItem('ft_accent') || ACCENTS[0].name;
  const accent = ACCENTS.find((a) => a.name === accentName) || ACCENTS[0];
  const quality = Math.min(100, Math.max(10, +(localStorage.getItem('ft_quality') || 75)));
  let pinned;
  try {
    const raw = JSON.parse(localStorage.getItem('ft_pins'));
    pinned = new Set(Array.isArray(raw) ? raw : DEFAULT_PINS);
  } catch {
    pinned = new Set(DEFAULT_PINS);
  }
  return { theme, accent, quality, pinned };
}

export function applyTheme(theme) {
  localStorage.setItem('ft_theme', theme);
  document.documentElement.dataset.theme = theme === 'light' ? 'light' : '';
}

export function applyAccent(a) {
  localStorage.setItem('ft_accent', a.name);
  const r = document.documentElement.style;
  r.setProperty('--accent', a.hex);
  r.setProperty('--accent-hover', a.hover);
  r.setProperty('--accent-soft', a.soft);
  r.setProperty('--accent-fg', a.fg);
}

export function savePins(set) {
  localStorage.setItem('ft_pins', JSON.stringify([...set]));
}

export function resetPins() {
  const s = new Set(DEFAULT_PINS);
  savePins(s);
  return s;
}

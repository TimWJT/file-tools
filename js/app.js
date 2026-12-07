import { h, loadVendor, fmtBytes } from './ui.js';
import { tools, groups } from './tools/index.js';
import {
  ACCENTS, GROUP_COLORS, ICONS, metaFor, fileTags,
  loadPrefs, applyTheme, applyAccent, savePins, resetPins,
} from './meta.js';

const $ = (id) => document.getElementById(id);
const app = $('app');

const prefs = loadPrefs();
applyTheme(prefs.theme);
applyAccent(prefs.accent);

let activeGroup = 'All';
let query = '';
let pendingFiles = [];
let droppedFiles = [];
let view = 'home'; // 'home' | 'tool' | 'file' | 'settings'
let activeToolId = null;
let shown = 0;

// Show "Offline" pill next to logo only when actually offline.
const syncOnline = () => { $('offlinePill').hidden = navigator.onLine; };
window.addEventListener('online', syncOnline);
window.addEventListener('offline', syncOnline);
syncOnline();

function iconSpan(cls, svg, color) {
  const el = document.createElement('span');
  el.className = cls;
  if (color) el.style.setProperty('--c', color);
  el.innerHTML = svg;
  return el;
}

function renderSidebar() {
  const catNav = $('catNav');
  catNav.replaceChildren();
  const allCats = ['All', ...groups];
  for (const g of allCats) {
    const count = g === 'All' ? tools.length : tools.filter((t) => t.group === g).length;
    const sel = view === 'home' && activeGroup === g;
    const btn = h('button', {
      type: 'button',
      class: 'nav-item',
      'aria-selected': String(sel),
      style: { '--item-color': GROUP_COLORS[g] || '#f4f4f5' },
      onclick: () => {
        activeGroup = g;
        droppedFiles = [];
        if (location.hash && location.hash !== '#/' && location.hash !== '#') location.hash = '#/';
        else renderHome();
      },
    },
      h('span', { class: 'cat-dot' }),
      h('span', {}, g === 'All' ? 'All tools' : g),
      h('span', { class: 'nav-count' }, count));
    catNav.append(btn);
  }

  const pTools = tools.filter((t) => prefs.pinned.has(t.id));
  $('pinnedSec').hidden = !pTools.length;
  const pNav = $('pinnedNav');
  pNav.replaceChildren();
  for (const t of pTools) {
    const m = metaFor(t.id);
    const a = h('a', {
      class: 'nav-item',
      href: '#/' + t.id,
      'aria-selected': String(view === 'tool' && activeToolId === t.id),
      style: { '--item-color': m.c },
    },
      iconSpan('nav-mini-ico', ICONS[m.ico], m.c),
      h('span', {}, t.name));
    pNav.append(a);
  }

  $('settingsNav').setAttribute('aria-selected', String(view === 'settings'));
}

function toolCard(t, onSelect) {
  const m = metaFor(t.id);
  const isPinned = prefs.pinned.has(t.id);
  const pinBtn = h('button', {
    type: 'button',
    class: 'pin-btn',
    'aria-pressed': String(isPinned),
    title: isPinned ? 'Unpin from sidebar' : 'Pin to sidebar',
    onclick: (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (prefs.pinned.has(t.id)) prefs.pinned.delete(t.id);
      else prefs.pinned.add(t.id);
      savePins(prefs.pinned);
      renderSidebar();
      if (view === 'home') renderHome();
      else if (view === 'file') renderFilePicker(droppedFiles);
    },
  });
  pinBtn.innerHTML = ICONS.star;

  const card = h('a', {
    class: 'tool-card',
    href: '#/' + t.id,
    style: { '--c': m.c },
    onclick: onSelect ? (e) => { e.preventDefault(); onSelect(t); } : null,
  },
    iconSpan('tool-ico', ICONS[m.ico], m.c),
    h('div', { class: 'tool-meta' },
      h('div', { class: 'tool-title' }, t.name),
      h('div', { class: 'tool-desc' }, t.desc)),
    pinBtn);
  return card;
}

function renderHome() {
  view = 'home';
  activeToolId = null;
  document.title = 'File Tools';
  renderSidebar();

  $('topHome').hidden = false;
  $('topTitleWrap').hidden = true;
  $('topActions').replaceChildren();
  $('homeTitle').textContent = activeGroup === 'All' ? 'All tools' : activeGroup;
  $('mainSearch').placeholder = activeGroup === 'All' ? 'Search tools…' : `Search ${activeGroup.toLowerCase()}…`;

  const q = query.trim().toLowerCase();
  const visibleGroups = activeGroup === 'All' ? groups : [activeGroup];
  const wrap = h('div', { class: 'home-wrap' });

  for (const g of visibleGroups) {
    const items = tools.filter((t) => t.group === g &&
      (!q || (t.name + ' ' + t.desc + ' ' + (t.keywords || '')).toLowerCase().includes(q)));
    if (!items.length) continue;
    wrap.append(
      h('section', { class: 'group-block' },
        h('div', { class: 'group-head' },
          h('span', { class: 'group-pill', style: { '--gc': GROUP_COLORS[g] || '#f4f4f5' } }),
          h('h2', {}, g),
          h('span', { class: 'group-count' }, items.length)),
        h('div', { class: 'tool-grid' }, ...items.map((t) => toolCard(t)))));
  }
  if (!wrap.children.length) {
    wrap.append(h('div', { class: 'panel' }, h('p', { class: 'msg' }, 'No tool matches that.')));
  }
  app.replaceChildren(wrap);
}

function renderFilePicker(files) {
  view = 'file';
  activeToolId = null;
  droppedFiles = files;
  document.title = 'Choose an action · File Tools';
  renderSidebar();

  $('topHome').hidden = true;
  $('topTitleWrap').hidden = false;
  $('headIco').hidden = true;
  $('pageTitle').textContent = 'Choose an action';
  $('pageSub').hidden = true;
  $('topActions').replaceChildren(
    h('button', { type: 'button', class: 'ghost small', onclick: () => $('anyFileInput').click() }, 'Upload file'));

  const first = files[0];
  const ext = (first.name.match(/\.([^.]+)$/)?.[1] || 'FILE').slice(0, 5);
  const allTags = new Set(files.flatMap(fileTags));

  const primary = tools.filter((t) => metaFor(t.id).accept.some((a) => allTags.has(a)));
  const general = tools.filter((t) => !primary.includes(t) && metaFor(t.id).accept.includes('any'));

  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const title = files.length === 1 ? first.name : `${files.length} files (${first.name}, …)`;

  const openWith = (t) => {
    pendingFiles = files;
    location.hash = '#/' + t.id;
  };

  const wrap = h('div', { class: 'home-wrap' },
    h('div', { class: 'file-banner' },
      h('div', { class: 'file-ext' }, ext),
      h('div', { class: 'file-info' },
        h('div', { class: 'file-name' }, title),
        h('div', { class: 'file-meta' }, `${fmtBytes(totalSize)} · ${first.type || 'File'}`)),
      h('button', { type: 'button', class: 'ghost small', onclick: () => { droppedFiles = []; location.hash = '#/'; renderHome(); } }, 'Cancel')));

  if (primary.length) {
    wrap.append(h('section', { class: 'group-block' },
      h('div', { class: 'group-head' },
        h('span', { class: 'group-pill', style: { '--gc': 'var(--accent)' } }),
        h('h2', {}, 'Best matches'),
        h('span', { class: 'group-count' }, primary.length)),
      h('div', { class: 'tool-grid' }, ...primary.map((t) => toolCard(t, openWith)))));
  }
  if (general.length) {
    wrap.append(h('section', { class: 'group-block' },
      h('div', { class: 'group-head' },
        h('span', { class: 'group-pill', style: { '--gc': 'var(--text-3)' } }),
        h('h2', {}, 'Works with any file'),
        h('span', { class: 'group-count' }, general.length)),
      h('div', { class: 'tool-grid' }, ...general.map((t) => toolCard(t, openWith)))));
  }

  app.replaceChildren(wrap);
}

function renderSettings() {
  view = 'settings';
  activeToolId = null;
  document.title = 'Settings · File Tools';
  renderSidebar();

  $('topHome').hidden = true;
  $('topTitleWrap').hidden = false;
  $('headIco').hidden = true;
  $('pageTitle').textContent = 'Settings';
  $('pageSub').hidden = true;
  $('topActions').replaceChildren();

  const themeSeg = h('div', { class: 'seg' },
    h('button', {
      type: 'button', class: 'seg-btn', 'aria-selected': String(prefs.theme !== 'light'),
      onclick: () => { prefs.theme = 'dark'; applyTheme('dark'); renderSettings(); },
    }, 'Matte black'),
    h('button', {
      type: 'button', class: 'seg-btn', 'aria-selected': String(prefs.theme === 'light'),
      onclick: () => { prefs.theme = 'light'; applyTheme('light'); renderSettings(); },
    }, 'Light'));

  const swatches = h('div', { class: 'accent-swatches' },
    ...ACCENTS.map((a) => h('button', {
      type: 'button', class: 'accent-dot', title: a.name,
      'aria-pressed': String(a.name === prefs.accent.name),
      style: { background: a.hex },
      onclick: () => { prefs.accent = a; applyAccent(a); renderSettings(); },
    })));

  const qVal = h('b', { style: { fontFamily: 'var(--mono)', minWidth: '38px', textAlign: 'right' } }, prefs.quality + '%');
  const qRange = h('input', {
    type: 'range', min: 10, max: 100, value: prefs.quality,
    oninput: (e) => {
      prefs.quality = +e.target.value;
      localStorage.setItem('ft_quality', String(prefs.quality));
      qVal.textContent = prefs.quality + '%';
    },
  });

  const wrap = h('div', { class: 'settings-wrap' },
    h('div', { class: 'setting-row' },
      h('div', { class: 'setting-info' },
        h('div', { class: 'setting-title' }, 'Appearance'),
        h('div', { class: 'setting-desc' }, 'Switch between matte black and light mode.')),
      themeSeg),
    h('div', { class: 'setting-row' },
      h('div', { class: 'setting-info' },
        h('div', { class: 'setting-title' }, 'Accent colour'),
        h('div', { class: 'setting-desc' }, 'Used for primary buttons, sliders and focus rings.')),
      swatches),
    h('div', { class: 'setting-row' },
      h('div', { class: 'setting-info' },
        h('div', { class: 'setting-title' }, 'Default image compression quality'),
        h('div', { class: 'setting-desc' }, 'Starting slider value for MozJPEG and WebP.')),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', width: '210px' } }, qRange, qVal)),
    h('div', { class: 'setting-row' },
      h('div', { class: 'setting-info' },
        h('div', { class: 'setting-title' }, 'Pinned tools'),
        h('div', { class: 'setting-desc' }, `${prefs.pinned.size} pinned in your sidebar.`)),
      h('button', {
        type: 'button', class: 'ghost small',
        onclick: () => { prefs.pinned = resetPins(); renderSidebar(); renderSettings(); },
      }, 'Reset pins')),
    h('div', { class: 'setting-row' },
      h('div', { class: 'setting-info' },
        h('div', { class: 'setting-title' }, 'Privacy & offline cache'),
        h('div', { class: 'setting-desc' }, 'Runs 100% locally in your browser. Nothing is uploaded.')),
      h('span', { class: 'save-pill' }, 'Offline ready')));

  app.replaceChildren(wrap);
}

async function feedFilesToTool(body, tool, files) {
  if (!files?.length) return;
  const drops = [...body.querySelectorAll('.drop')].filter((d) => typeof d._pass === 'function');
  if (tool.id === 'zip' && drops.length >= 2) {
    const isZip = files.length === 1 && (/\.zip$/i.test(files[0].name) || (files[0].type || '').includes('zip'));
    drops[isZip ? 1 : 0]._pass(files);
    return;
  }
  if (drops.length) {
    drops[0]._pass(files);
    return;
  }
  const ta = body.querySelector('textarea:not([readonly])');
  if (ta) {
    try {
      ta.value = await files[0].text();
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    } catch { /* non-text file */ }
  }
}

async function renderTool(tool) {
  const me = ++shown;
  const files = pendingFiles;
  pendingFiles = [];
  view = 'tool';
  activeToolId = tool.id;
  document.title = tool.name + ' · File Tools';
  renderSidebar();

  const m = metaFor(tool.id);
  $('topHome').hidden = true;
  $('topTitleWrap').hidden = false;
  $('headIco').hidden = false;
  $('headIco').style.setProperty('--c', m.c);
  $('headIco').innerHTML = ICONS[m.ico];
  $('pageTitle').textContent = tool.name;
  $('pageSub').textContent = tool.desc;
  $('pageSub').hidden = false;

  const drawPinAction = () => {
    const isPinned = prefs.pinned.has(tool.id);
    $('topActions').replaceChildren(
      h('button', {
        type: 'button', class: 'ghost small',
        onclick: () => {
          if (prefs.pinned.has(tool.id)) prefs.pinned.delete(tool.id);
          else prefs.pinned.add(tool.id);
          savePins(prefs.pinned);
          renderSidebar();
          drawPinAction();
        },
      }, isPinned ? '★ Pinned' : '☆ Pin'));
  };
  drawPinAction();

  const body = h('div', { class: 'panel' });
  app.replaceChildren(body);
  try {
    if (tool.vendor?.length) {
      body.append(h('p', { class: 'msg' }, 'Loading…'));
      await Promise.all(tool.vendor.map(loadVendor));
      if (me !== shown) return;
      body.replaceChildren();
    }
    tool.render(body);
    if (files.length) feedFilesToTool(body, tool, files);
  } catch (err) {
    body.replaceChildren(h('p', { class: 'msg error' }, 'This tool failed to load: ' + err.message));
  }
}

function route() {
  const id = location.hash.replace(/^#\/?/, '');
  if (id === 'settings') {
    shown++;
    renderSettings();
    app.scrollTop = 0;
    return;
  }
  const tool = tools.find((t) => t.id === id);
  if (tool) {
    renderTool(tool);
    app.scrollTop = 0;
  } else {
    shown++;
    renderHome();
    app.scrollTop = 0;
  }
}

// Topbar & Brand controls
$('brandBtn').addEventListener('click', (e) => {
  activeGroup = 'All';
  query = '';
  $('mainSearch').value = '';
  droppedFiles = [];
  if (!location.hash || location.hash === '#/' || location.hash === '#') {
    e.preventDefault();
    renderHome();
  }
});
$('mainSearch').addEventListener('input', (e) => {
  query = e.target.value;
  if (view === 'home') renderHome();
});
$('pickAnyBtn').addEventListener('click', () => $('anyFileInput').click());
$('anyFileInput').addEventListener('change', (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (files.length) renderFilePicker(files);
});

// Global drag-and-drop anywhere on screen at any time
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  if (e.target.closest?.('.drop')) return;
  e.preventDefault();
  dragDepth++;
  $('globalDrop').hidden = false;
});
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
});
window.addEventListener('dragleave', (e) => {
  if (e.target.closest?.('.drop')) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) $('globalDrop').hidden = true;
});
window.addEventListener('drop', (e) => {
  dragDepth = 0;
  $('globalDrop').hidden = true;
  if (e.target.closest?.('.drop')) return; // let the tool's own dropzone handle it
  e.preventDefault();
  const files = [...(e.dataTransfer?.files || [])];
  if (files.length) renderFilePicker(files);
});

// Command Palette (Ctrl+K)
function openPalette() {
  $('paletteWrap').hidden = false;
  $('paletteInput').value = '';
  drawPalette('');
  $('paletteInput').focus();
}
function closePalette() { $('paletteWrap').hidden = true; }
function drawPalette(q) {
  const items = tools.filter((t) =>
    (t.name + ' ' + t.group + ' ' + t.desc + ' ' + (t.keywords || '')).toLowerCase().includes(q.toLowerCase()));
  const list = $('paletteList');
  list.replaceChildren(...items.map((t) => {
    const m = metaFor(t.id);
    return h('button', {
      type: 'button', class: 'palette-item',
      onclick: () => { closePalette(); location.hash = '#/' + t.id; },
    },
      iconSpan('nav-mini-ico', ICONS[m.ico], m.c),
      h('span', {}, t.name),
      h('small', {}, t.group));
  }));
}
$('paletteWrap').addEventListener('click', (e) => { if (e.target === $('paletteWrap')) closePalette(); });
$('paletteInput').addEventListener('input', (e) => drawPalette(e.target.value));
$('paletteInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('paletteList').querySelector('button')?.click();
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openPalette();
  } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    if (view !== 'home') {
      location.hash = '#/';
      renderHome();
    }
    $('mainSearch').focus();
  } else if (e.key === 'Escape' && !$('paletteWrap').hidden) {
    closePalette();
  }
});

window.addEventListener('hashchange', route);
route();

// Offline support: the service worker keeps a copy of the site.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

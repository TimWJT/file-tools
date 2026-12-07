import { h } from './ui.js';
import { tools, groups } from './tools/index.js';

const app = document.getElementById('app');
let query = '';

function home() {
  document.title = 'Pocket Tools';
  const search = h('input', {
    type: 'search', class: 'search', placeholder: 'Find a tool…',
    'aria-label': 'Find a tool', value: query,
  });
  const list = h('div');
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    query = search.value;
    list.replaceChildren();
    for (const g of groups) {
      const items = tools.filter((t) => t.group === g &&
        (!q || (t.name + ' ' + t.desc + ' ' + (t.keywords || '')).toLowerCase().includes(q)));
      if (!items.length) continue;
      list.append(
        h('h2', { class: 'group-title' }, g),
        h('div', { class: 'grid' }, items.map((t) =>
          h('a', { class: 'card', href: '#/' + t.id }, h('strong', {}, t.name), h('span', {}, t.desc)))),
      );
    }
    if (!list.children.length) list.append(h('p', { class: 'msg' }, 'No tool matches that.'));
  };
  search.addEventListener('input', draw);
  draw();
  app.replaceChildren(search, list);
  return search;
}

function toolPage(tool) {
  document.title = tool.name + ' · Pocket Tools';
  const body = h('div', { class: 'panel' });
  app.replaceChildren(
    h('a', { class: 'back', href: '#/' }, '← All tools'),
    h('h1', {}, tool.name),
    h('p', { class: 'lead' }, tool.desc),
    body,
  );
  try {
    tool.render(body);
  } catch (err) {
    body.append(h('p', { class: 'msg error' }, 'This tool failed to load: ' + err.message));
  }
}

function route() {
  const id = location.hash.replace(/^#\/?/, '');
  const tool = tools.find((t) => t.id === id);
  if (tool) {
    toolPage(tool);
    window.scrollTo(0, 0);
  } else {
    const s = home();
    if (!id) s.focus({ preventScroll: true });
  }
}

window.addEventListener('hashchange', route);
route();

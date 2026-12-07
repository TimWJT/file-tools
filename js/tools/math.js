import { h, field, copyButton } from '../ui.js';

const G = 'Numbers';

// Each unit is a factor to the base unit. Temperature is handled separately.
const UNITS = {
  Length: { base: 'm', u: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, 'nautical mi': 1852 } },
  Weight: { u: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237, st: 6.35029318 } },
  Volume: { u: { ml: 0.001, l: 1, 'm³': 1000, tsp: 0.00492892159375, tbsp: 0.01478676478125, 'fl oz (US)': 0.0295735295625, cup: 0.2365882365, 'pint (US)': 0.473176473, 'gal (US)': 3.785411784, 'gal (UK)': 4.54609 } },
  Area: { u: { 'cm²': 1e-4, 'm²': 1, ha: 1e4, 'km²': 1e6, 'ft²': 0.09290304, acre: 4046.8564224, 'mi²': 2589988.110336 } },
  Speed: { u: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444 } },
  Time: { u: { ms: 0.001, s: 1, min: 60, h: 3600, day: 86400, week: 604800, year: 31557600 } },
  Data: { u: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776, bit: 0.125 } },
  Temperature: { u: { '°C': 'C', '°F': 'F', K: 'K' } },
};

function convert(kind, v, from, to) {
  if (kind === 'Temperature') {
    const c = from === '°C' ? v : from === '°F' ? (v - 32) * 5 / 9 : v - 273.15;
    return to === '°C' ? c : to === '°F' ? c * 9 / 5 + 32 : c + 273.15;
  }
  const u = UNITS[kind].u;
  return v * u[from] / u[to];
}

const fmt = (n) => (!isFinite(n) ? '—' : Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-6 && n !== 0) ? n.toExponential(6) : +n.toPrecision(10) + '');

export const units = {
  id: 'units', group: G, name: 'Unit converter',
  desc: 'Length, weight, volume, area, speed, time, data and temperature.',
  keywords: 'convert metric imperial cooking',
  render(root) {
    const kind = h('select', {}, ...Object.keys(UNITS).map((k) => h('option', {}, k)));
    const value = h('input', { type: 'number', value: 1, step: 'any' });
    const from = h('select');
    const table = h('dl', { class: 'kv' });
    const fill = () => {
      const keys = Object.keys(UNITS[kind.value].u);
      from.replaceChildren(...keys.map((k) => h('option', {}, k)));
      from.value = { Length: 'm', Weight: 'kg', Volume: 'l', Area: 'm²', Speed: 'km/h', Time: 'h', Data: 'MB', Temperature: '°C' }[kind.value];
      draw();
    };
    const draw = () => {
      const v = parseFloat(value.value);
      const keys = Object.keys(UNITS[kind.value].u).filter((k) => k !== from.value);
      table.replaceChildren(...keys.flatMap((k) => {
        const r = isNaN(v) ? '—' : fmt(convert(kind.value, v, from.value, k));
        return [h('dt', {}, k), h('dd', {}, r), copyButton(() => r)];
      }));
    };
    kind.addEventListener('change', fill);
    from.addEventListener('change', draw);
    value.addEventListener('input', draw);
    root.classList.add('stack');
    root.append(h('div', { class: 'row' }, field('What', kind), field('Amount', value), field('From', from)), table);
    fill();
  },
};

export const percent = {
  id: 'percent', group: G, name: 'Percentage calculator',
  desc: 'X% of Y, what percent X is of Y, and percent change.',
  keywords: 'percent discount increase decrease',
  render(root) {
    const line = (parts, calc) => {
      const a = h('input', { type: 'number', step: 'any', style: { width: '110px' } });
      const b = h('input', { type: 'number', step: 'any', style: { width: '110px' } });
      const out = h('strong', {}, '—');
      const run = () => {
        const x = parseFloat(a.value), y = parseFloat(b.value);
        out.textContent = isNaN(x) || isNaN(y) ? '—' : calc(x, y);
      };
      a.addEventListener('input', run);
      b.addEventListener('input', run);
      return h('div', { class: 'row', style: { alignItems: 'center' } }, parts[0], a, parts[1], b, '=', out);
    };
    root.classList.add('stack');
    root.append(
      line(['What is', '% of'], (x, y) => fmt(x / 100 * y)),
      line(['', 'is what % of'], (x, y) => (y ? fmt(x / y * 100) + '%' : '—')),
      line(['Change from', 'to'], (x, y) => { if (!x) return '—'; const p = (y - x) / Math.abs(x) * 100; return (p > 0 ? '+' : '') + fmt(p) + '%'; }),
      line(['Add', '% to'], (x, y) => fmt(y * (1 + x / 100))),
      line(['Take', '% off'], (x, y) => fmt(y * (1 - x / 100))));
  },
};

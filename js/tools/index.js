import * as files from './files.js';
import * as data from './data.js';
import * as design from './design.js';
import * as security from './security.js';
import * as math from './math.js';

const isTool = (x) => x && typeof x === 'object' && x.id && x.render;

export const tools = [files, data, design, security, math].flatMap((m) => Object.values(m).filter(isTool));
export const groups = [...new Set(tools.map((t) => t.group))];

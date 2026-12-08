'use strict';
/* 生成「生活动线」图解：2:1 等测剖切插画风格，复用 index.html 的真实户型与家具数据 */
const fs = require('fs');
const DBG = process.env.DBG === '1';
const DIR = 'D:/GitHub/floorplan-3d';
const html = fs.readFileSync(DIR + '/index.html', 'utf8');

/* ---------------- 数据抽取 ---------------- */
function cut(a, b) {
  const i = html.indexOf(a); const j = html.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('缺少标记 ' + a);
  return html.slice(i, j);
}
const D = new Function(cut('const WALLS = [', 'const LIB = [') +
  ';return {WALLS,WINS,OPENINGS,DOORS,ROOMS,MATS};')();

const blocks = [...html.matchAll(/<script(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = blocks[blocks.length - 1];
const libSrc = code.slice(code.indexOf('const LIB = '),
  code.indexOf('];}', code.indexOf('function defaultFurniture(){')) + 3)
  .replace(/const F = [^\n]*\n/, '')
  .replace(/let _n = 1;\n/, '')
  .replace(/const uid = [^\n]*\n/, '');
const F = (type, name, cx, cy, w, d, rot = 0, color, ex) => ({ type, name, cx, cy, w, d, rot, color, ex });
const FURN = new Function('F', libSrc + '; return defaultFurniture();')(F);
console.log('家具', FURN.length, '件 / 墙', D.WALLS.length, '段 / 房间', D.ROOMS.length);

/* ---------------- 投影（dimetric） ---------------- */
const VW = 1800, VH = 1000, PAD_T = 112, PAD_B = 24, PAD_X = 40;
const K = 1;
let V = 0.42;
let S = 0.08, OX = 0, OY = 0;
const raw = (x, y, z) => [(x - y) * K, (x + y) * V - (z || 0)];
const px = (x, y, z) => { const r = raw(x, y, z); return [r[0] * S + OX, r[1] * S + OY]; };
const f1 = n => Math.round(n * 10) / 10;

/* ---------------- 颜色 ---------------- */
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hx = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hx(A.map((v, i) => v + (B[i] - v) * t)); };
const light = (c, t) => mix(c, '#fffdf4', t);
const dark = (c, t) => mix(c, '#4a3a26', t);
const sat = (c, t) => mix(c, '#c9a06a', t);

let INK = '#3d372d', INK2 = '#7a6f5e';
let STROKE = ' stroke="' + INK + '" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".88"';
let STROKE_T = ' stroke="' + INK + '" stroke-width=".7" stroke-linejoin="round" stroke-opacity=".28"';
const NS = ' stroke="none"';

/* ---- 参考图风格：平涂 + 深褐墙顶剖切线 ---- */
let REFM = false;
const REF = {
  ink: '#403a30', ink2: '#8a8172',
  paper: '#f6f3ec', wall: '#fbf9f4', wallNear: '#f4f1e9', wallTop: '#3a352e',
  floor: '#c29874', plank: '#a87a55', glass: '#e4ece4', frame: '#fbf9f4',
  floor: null,
  fc: {
    bed:'#f1ece2', sofa:'#e7e3da', armchair:'#b4673d', chair:'#d8cbb5', pianostool:'#71685b',
    table:'#c49a70', coffeetable:'#ded1b9', sidetable:'#c49a70',
    nightstand:'#caa57b', desk:'#caa57b', standdesk:'#caa57b', officechair:'#71685b',
    wardrobe:'#f0ebe1', opencloset:'#efe9dd', dresser:'#caa57b', bookshelf:'#c49a70',
    cabinet:'#f0ebe1', shoecab:'#f0ebe1', tvstand:'#c9a274', winecab:'#a8805c',
    counter:'#f2eee5', island:'#f2eee5', ksink:'#e0e8e5', stove:'#5c574e',
    fridge:'#f5f3ec', washtower:'#f1f0e9', toilet:'#faf8f2', vanity:'#f2eee5',
    shower:'#dbe6df', rug:'#dcc7a8', plant:'#8b9e78', aquarium:'#dbe6df', pegboard:'#d9c2a0',
    bayseat:'#e0d1b8', hangrail:'#caa57b', hamper:'#dac8aa', wallcab:'#f1ede4',
    mugshelf:'#d9c2a0', coffeemaker:'#837e74', dpiano:'#544f49'
  },
  floorMap: { wood:'#c29874', walnut:'#c29874', tile800:'#c29874', tile600:'#c29874', antislip:'#c29874', marble:'#c29874' },
  wallMap: { b:'#faf8f2', e:'#faf8f2', n:'#faf8f2', low:'#faf8f2' }
};
REF.floor = '#c29874';
const STD = { ready: false };
function setRef(on) {
  if (!STD.ready) {
    STD.ready = true;
    STD.INK = INK; STD.INK2 = INK2; STD.STROKE = STROKE; STD.STROKE_T = STROKE_T;
    STD.FC = Object.assign({}, FC); STD.FLOOR = Object.assign({}, FLOOR); STD.WALL = Object.assign({}, WALL_COL);
  }
  REFM = on;
  if (on) {
    INK = REF.ink; INK2 = REF.ink2;
    STROKE = ' stroke="' + INK + '" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".8"';
    STROKE_T = ' stroke="' + INK + '" stroke-width=".8" stroke-linejoin="round" stroke-opacity=".38"';
    Object.assign(FC, REF.fc); Object.assign(FLOOR, REF.floorMap); Object.assign(WALL_COL, REF.wallMap);
  } else {
    INK = STD.INK; INK2 = STD.INK2; STROKE = STD.STROKE; STROKE_T = STD.STROKE_T;
    Object.assign(FC, STD.FC); Object.assign(FLOOR, STD.FLOOR); Object.assign(WALL_COL, STD.WALL);
  }
}

const poly = (pts, fill, st) => '<polygon points="' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" fill="' + fill + '"' + (st === undefined ? STROKE : (st || NS)) + '/>';
const line = (a, b, col, w, dash, op) => '<line x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '" stroke="' + (col || INK) + '" stroke-width="' + (w || .8) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + (op !== undefined ? ' stroke-opacity="' + op + '"' : '') + ' stroke-linecap="round"/>';
const ell = (c, rx, ry, fill, st) => '<ellipse cx="' + f1(c[0]) + '" cy="' + f1(c[1]) + '" rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + fill + '"' + (st === undefined ? STROKE : (st || NS)) + '/>';

function rpath(pts, r) {
  let d = '';
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const v1 = [a[0] - p[0], a[1] - p[1]], v2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1, l2 = Math.hypot(v2[0], v2[1]) || 1;
    const rr = Math.min(r, l1 / 3.2, l2 / 3.2);
    const q1 = [p[0] + v1[0] / l1 * rr, p[1] + v1[1] / l1 * rr];
    const q2 = [p[0] + v2[0] / l2 * rr, p[1] + v2[1] / l2 * rr];
    d += (i ? 'L' : 'M') + f1(q1[0]) + ' ' + f1(q1[1]);
    d += ' Q' + f1(p[0]) + ' ' + f1(p[1]) + ' ' + f1(q2[0]) + ' ' + f1(q2[1]);
  }
  return d + 'Z';
}
const rpoly = (pts, fill, r, st) => '<path d="' + rpath(pts, r) + '" fill="' + fill + '"' + (st === undefined ? STROKE : (st || NS)) + '/>';

/* 局部坐标 → 世界坐标 */
const AT = (f, u, v) => {
  const r = f.rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
  return [f.cx + u * co - v * si, f.cy + u * si + v * co];
};
const quadOf = (cx, cy, rot, w, d) => {
  const r = rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), hw = w / 2, hd = d / 2;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [cx + u * co - v * si, cy + u * si + v * co]);
};
const Q = (f, u, v, w, d) => { const p = AT(f, u, v); return quadOf(p[0], p[1], f.rot, w, d); };

/* 四边形挤出体：只画朝向观察者的两面（+u / +v）+ 顶面 */
function extrude(corners, z0, z1, col, opt) {
  const o = opt || {};
  let cx = 0, cy = 0;
  for (const c of corners) { cx += c[0] / 4; cy += c[1] / 4; }
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    const near = ((a[0] + b[0]) / 2 - cx) + ((a[1] + b[1]) / 2 - cy);
    if (near <= 0) continue;
    faces.push({ i, near, pts: [px(a[0], a[1], z0), px(b[0], b[1], z0), px(b[0], b[1], z1), px(a[0], a[1], z1)] });
  }
  faces.sort((p, q) => p.near - q.near);
  let s = '';
  if (!o.noShadow && !REFM) {
    const sh = corners.map(c => { const p = px(c[0], c[1], z0); return [p[0] + 4, p[1] + 5]; });
    s += '<polygon points="' + sh.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" fill="#7d6b50" opacity="' + (REFM ? .085 : (o.soft ? .08 : .2)) + '" filter="url(#sb)" stroke="none"/>';
  }
  const sh = (c2, t) => (typeof c2 === 'string' && c2[0] === '#') ? dark(c2, t) : c2;
  const st = o.soft ? STROKE_T : undefined;
  const sd = REFM ? (o.side === undefined ? .055 : Math.min(o.side * .35, .09)) : (o.side === undefined ? .12 : o.side);
  for (const fc of faces) s += poly(fc.pts, o.face ? o.face : (fc.i === 1 ? sh(col, sd) : (fc.i === 2 ? sh(col, REFM ? .025 : .05) : col)), st);
  if (!o.noTop) s += poly(corners.map(c => px(c[0], c[1], z1)), o.top || (REFM ? light(col, .055) : light(col, .18)), st);
  if (o.opacity) s = '<g opacity="' + o.opacity + '">' + s + '</g>';
  return s;
}
const B = (f, u, v, w, d, z0, z1, col, o) => extrude(Q(f, u, v, w, d), z0, z1, col, o);

/* 立式圆柱 */
function cyl(f, u, v, z0, h, R, col, o) {
  const op = o || {};
  const wp = AT(f, u, v);
  const top = px(wp[0], wp[1], z0 + h), bot = px(wp[0], wp[1], z0);
  const rx = R * S * Math.SQRT2, ry = rx * V;
  let s = '';
  if (!op.noShadow && !REFM) s += '<ellipse cx="' + f1(bot[0] + 3) + '" cy="' + f1(bot[1] + 4) + '" rx="' + f1(rx * .95) + '" ry="' + f1(ry * .95) + '" fill="#7d6b50" opacity=".13" filter="url(#sb)"/>';
  s += '<path d="M' + f1(top[0] - rx) + ' ' + f1(top[1]) + 'L' + f1(bot[0] - rx) + ' ' + f1(bot[1])
    + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 0 ' + f1(bot[0] + rx) + ' ' + f1(bot[1])
    + 'L' + f1(top[0] + rx) + ' ' + f1(top[1]) + 'Z" fill="' + col + '"' + STROKE + '/>';
  s += line([top[0] - rx * .55, top[1] + ry * .55], [bot[0] - rx * .55, bot[1] - ry * .2], light(col, .34), .9, null, .5);
  s += ell(top, rx, ry, light(col, .2));
  return s;
}

/* ---------------- 自动缩放 / 居中 ---------------- */
function autoFit() {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  const acc = (x, y, z) => { const [a, b] = raw(x, y, z); if (a < mnx) mnx = a; if (a > mxx) mxx = a; if (b < mny) mny = b; if (b > mxy) mxy = b; };
  for (const w of D.WALLS) { acc(w[0], w[1], 0); acc(w[2], w[3], 0); acc(w[0], w[1], 1200); acc(w[2], w[3], 1200); }
  for (const r of D.ROOMS) for (const p of r.poly) acc(p[0], p[1], 0);
  for (const sc of SCENES) for (const p of sc.people) { acc(p.x, p.y, 0); acc(p.x, p.y, (p.h || 1680) * (p.hf || 1)); }
  const wmm = mxx - mnx, hmm = mxy - mny;
  S = Math.min((VW - PAD_X * 2) / wmm, (VH - PAD_T - PAD_B) / hmm);
  OX = PAD_X + ((VW - PAD_X * 2) - wmm * S) / 2 - mnx * S;
  OY = PAD_T + ((VH - PAD_T - PAD_B) - hmm * S) / 2 - mny * S;
  console.log('内容 ' + Math.round(wmm * S) + '×' + Math.round(hmm * S) + 'px  scale ' + S.toFixed(4));
}

/* ---------------- defs ---------------- */
function defs() {
  return `<defs>
  <filter id="sb" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4"/></filter>
  <filter id="sbb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
  <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="5" height="5" fill="#e8d3ae"/><line x1="0" y1="0" x2="0" y2="5" stroke="#a98253" stroke-width="1.3"/>
  </pattern>
  <linearGradient id="wallFace" x1="0" y1="0" x2="0.12" y2="1">
    <stop offset="0" stop-color="#fffcf3"/><stop offset="0.55" stop-color="#f8eedb"/><stop offset="1" stop-color="#efe0c4"/>
  </linearGradient>
  <linearGradient id="wallFaceLow" x1="0" y1="0" x2="0.1" y2="1">
    <stop offset="0" stop-color="#fdf7e9"/><stop offset="1" stop-color="#f2e4cb"/>
  </linearGradient>
  <pattern id="hatchSoft" width="6.4" height="6.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6.4" height="6.4" fill="#f1e8d5"/><line x1="0" y1="0" x2="0" y2="6.4" stroke="#cdbb9a" stroke-width=".85"/>
  </pattern>
  <linearGradient id="glass" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="#e8f4f7"/><stop offset="1" stop-color="#c9e2ea"/>
  </linearGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2" seed="11" result="t"/>
    <feColorMatrix in="t" type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.09" intercept="0"/></feComponentTransfer>
  </filter>
  <radialGradient id="vig" cx="50%" cy="47%" r="76%">
    <stop offset="0.55" stop-color="#6b573c" stop-opacity="0"/><stop offset="1" stop-color="#6b573c" stop-opacity=".16"/>
  </radialGradient>
  <radialGradient id="paper" cx="50%" cy="44%" r="78%">
    <stop offset="0" stop-color="#fefbf4"/><stop offset="0.66" stop-color="#fbf5e9"/><stop offset="1" stop-color="#f4ead7"/>
  </radialGradient>
  <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#bfe0e6" stop-opacity=".55"/><stop offset="1" stop-color="#9dc9d4" stop-opacity=".78"/>
  </linearGradient>
  <pattern id="speck" width="9" height="9" patternUnits="userSpaceOnUse">
    <circle cx="1.5" cy="2" r=".55" fill="#c9c0ae" opacity=".5"/>
    <circle cx="6.4" cy="5.6" r=".4" fill="#d3cab8" opacity=".45"/>
    <circle cx="3.4" cy="7.6" r=".35" fill="#c4baa7" opacity=".4"/>
  </pattern>
  </defs>`;
}

/* ---------------- 地面 ---------------- */
const FLOOR = { wood: '#c79d6c', walnut: '#95694a', tile800: '#dbcaa6', tile600: '#d5c4a0', antislip: '#cebd9a', marble: '#e9ddc4' };
function bboxOf(poly) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of poly) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }
  return [x0, y0, x1, y1];
}
function floors() {
  if (REFM) return floorsRef();
  let s = '';
  /* 整片底板投影 */
  let all = [];
  for (const r of D.ROOMS) all = all.concat(r.poly);
  s += '<g opacity=".22" filter="url(#sbb)">' + poly(all.map(p => { const q = px(p[0], p[1], 0); return [q[0] + 10, q[1] + 15]; }), '#6f5d43', NS) + '</g>';

  for (const r of D.ROOMS) s += poly(r.poly.map(p => px(p[0], p[1], 0)), FLOOR[r.mat] || '#e5dfd1', NS);

  /* 材质纹理（逐房间裁剪） */
  D.ROOMS.forEach((r, idx) => {
    const id = 'fc' + idx;
    const pts = r.poly.map(p => px(p[0], p[1], 0));
    const [x0, y0, x1, y1] = bboxOf(r.poly);
    s += '<clipPath id="' + id + '"><polygon points="' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '"/></clipPath>';
    s += '<g clip-path="url(#' + id + ')">';
    const base = FLOOR[r.mat] || '#e5dfd1';
    if (r.mat === 'wood' || r.mat === 'walnut') {
      const step = 152, seam = mix(base, '#6b4726', .5);
      let k = 0;
      for (let y = Math.floor(y0 / step) * step; y <= y1 + step; y += step, k++) {
        if (k % 2 === 1) s += poly([[x0 - 1, y], [x1 + 1, y], [x1 + 1, y + step], [x0 - 1, y + step]].map(p => px(p[0], p[1], 0)), light(base, .07), NS).replace('/>', ' opacity=".9"/>');
        s += line(px(x0, y, 0), px(x1, y, 0), seam, .8, null, .65);
        /* 板缝 */
        const off = ((k * 7) % 5) * 260;
        for (let x = x0 + off; x < x1; x += 1300) s += line(px(x, y, 0), px(x, y + step, 0), seam, .65, null, .5);
      }
    } else {
      const step = r.mat === 'antislip' ? 300 : (r.mat === 'tile600' ? 600 : 800);
      const seam = mix(base, '#5b4f3d', .42);
      for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) s += line(px(x, y0, 0), px(x, y1, 0), seam, .8, null, .6);
      for (let y = Math.ceil(y0 / step) * step; y < y1; y += step) s += line(px(x0, y, 0), px(x1, y, 0), seam, .8, null, .6);
    }
    s += '</g>';
  });

  /* 房间轮廓 */
  for (const r of D.ROOMS) s += '<polygon points="' + r.poly.map(p => { const q = px(p[0], p[1], 0); return f1(q[0]) + ',' + f1(q[1]); }).join(' ') + '" fill="none" stroke="#5e5140" stroke-opacity=".3" stroke-width="1"/>';
  return s;
}

/* 参考图地面：整片平涂暖褐，仅留极淡的板缝与细轮廓 */
function floorsRef() {
  let s = '';
  let all = [];
  for (const r of D.ROOMS) all = all.concat(r.poly);
  s += '<g opacity=".12" filter="url(#sbb)">' + poly(all.map(p => { const q = px(p[0], p[1], 0); return [q[0] + 8, q[1] + 12]; }), '#8a6a48', NS) + '</g>';
  for (const r of D.ROOMS) s += poly(r.poly.map(p => px(p[0], p[1], 0)), (r.mat === 'wood' || r.mat === 'walnut') ? REF.floor : REF.floorMap.tile800, NS);
  D.ROOMS.forEach((r, idx) => {
    const pts = r.poly.map(p => px(p[0], p[1], 0));
    const [x0, y0, x1, y1] = bboxOf(r.poly);
    s += '<clipPath id="rf' + idx + '"><polygon points="' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '"/></clipPath>';
    s += '<g clip-path="url(#rf' + idx + ')">';
    if (r.mat === 'wood' || r.mat === 'walnut') {
      for (let y = Math.ceil(y0 / 330) * 330; y < y1; y += 330)
        s += line(px(x0, y, 0), px(x1, y, 0), REF.plank, .9, null, .19);
    } else {
      for (let x = Math.ceil(x0 / 700) * 700; x < x1; x += 700) s += line(px(x, y0, 0), px(x, y1, 0), REF.plank, .8, null, .11);
      for (let y = Math.ceil(y0 / 700) * 700; y < y1; y += 700) s += line(px(x0, y, 0), px(x1, y, 0), REF.plank, .8, null, .11);
    }
    s += '</g>';
  });
  for (const r of D.ROOMS) s += '<polygon points="' + r.poly.map(p => { const q = px(p[0], p[1], 0); return f1(q[0]) + ',' + f1(q[1]); }).join(' ') + '" fill="none" stroke="' + REF.ink + '" stroke-opacity=".26" stroke-width="1"/>';
  return s;
}

/* ---------------- 墙体 + 门窗 ---------------- */
const WALL_H = 1200, NEAR_H = 300, CUT = 1200;
const isNear = (x0, y0, x1, y1) => {
  const cx = (x0 + x1) / 2, mx = Math.max(y0, y1);
  return (mx >= 9300 && cx >= 4000) || (cx >= 8900 && mx >= 3000);
};
const WALL_COL = { b: '#fdf5e4', e: '#fef9ed', n: '#fbf1dc', low: '#fdf7e9' };
function walls() {
  const arr = [];
  for (const w of D.WALLS) {
    const [x0, y0, x1, y1, type] = w;
    const near = isNear(x0, y0, x1, y1);
    if (REFM) {
      arr.push({
        x0, y0, x1, y1, z0: 0, z1: near ? NEAR_H : WALL_H, near,
        base: near ? REF.wallNear : REF.wall,
        col: near ? REF.wallNear : REF.wall,
        face: null, top: REF.wallTop
      });
      continue;
    }
    const base = near ? light(WALL_COL[type] || '#f4e8d2', .05) : (WALL_COL[type] || '#f4e8d2');
    arr.push({
      x0, y0, x1, y1, z0: 0, z1: near ? NEAR_H : WALL_H, near,
      base,
      col: base,
      face: near ? 'url(#wallFaceLow)' : 'url(#wallFace)',
      top: 'url(#hatch)'
    });
  }
  return arr;
}
function windows() {
  const arr = [];
  for (const win of D.WINS) {
    const [x0, y0, x1, y1] = win;
    if (REFM) {
      const sill = Math.round((win[4] ?? .9) * 1000);
      if (sill >= WALL_H - 40) continue;
      if (isNear(x0, y0, x1, y1)) {
        arr.push({ x0, y0, x1, y1, z0: 0, z1: Math.min(Math.max(sill, 240), 300), col: REF.wall, sill: true });
        continue;
      }
      if (sill > 60) arr.push({ x0, y0, x1, y1, z0: 0, z1: sill, col: REF.wall, sill: true });
      arr.push({ x0, y0, x1, y1, z0: Math.max(sill, 0), z1: WALL_H, col: REF.glass, glass: true });
      continue;
    }
    const sill = Math.round((win[4] ?? .9) * 1000);
    if (sill >= WALL_H - 40) continue;
    if (isNear(x0, y0, x1, y1)) {
      arr.push({ x0, y0, x1, y1, z0: 0, z1: Math.min(Math.max(sill, 240), 300), col: WALL_COL.e, sill: true });
      continue;
    }
    if (sill > 60) arr.push({ x0, y0, x1, y1, z0: 0, z1: sill, col: WALL_COL.e, sill: true });
    arr.push({ x0, y0, x1, y1, z0: Math.max(sill, 0), z1: WALL_H, col: '#d7ebf1', glass: true });
  }
  return arr;
}
function glassBars(g) {
  const { x0, y0, x1, y1, z0, z1 } = g;
  const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const a0 = horiz ? x0 : y0, a1 = horiz ? x1 : y1;
  const n = Math.max(1, Math.round((a1 - a0) / 1100));
  const zc = (z0 + z1) / 2;
  let s = '';
  for (let i = 1; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const p = horiz ? [a, (y0 + y1) / 2] : [(x0 + x1) / 2, a];
    s += line(px(p[0], p[1], z0), px(p[0], p[1], z1), '#8fadb8', 1.1, null, .9);
  }
  /* 横向窗框 */
  const mid = horiz ? [(x0 + x1) / 2, (y0 + y1) / 2] : [(x0 + x1) / 2, (y0 + y1) / 2];
  s += line(px(mid[0], mid[1], z0), px(mid[0], mid[1], z1), '#a8c2cb', .8, null, .7);
  s += line(px(mid[0], mid[1], zc), px(mid[0], mid[1], zc), '#a8c2cb', .1, null, 0);
  /* 台面线 */
  s += line(px(x0, y0, z0), px(x1, y1, z0), '#9ab4bd', 1.2, null, .8);
  return s;
}
/* 门扇 + 开启弧线 */
function doors() {
  let s = '';
  for (const d of (D.DOORS || [])) {
    const [hx0, hy0] = d.h, L = d.len;
    const cx = d.c[0], cy = d.c[1], ox = d.o[0], oy = d.o[1];
    /* 门洞地面弧线 */
    const arc = [];
    const a0 = Math.atan2(cy, cx);
    let da = Math.atan2(oy, ox) - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    for (let i = 0; i <= 14; i++) {
      const a = a0 + da * i / 14;
      arc.push(px(hx0 + Math.cos(a) * L, hy0 + Math.sin(a) * L, 0));
    }
    s += '<path d="M' + arc.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + '" fill="none" stroke="#6b5c46" stroke-width=".9" stroke-dasharray="4 4" opacity=".5"/>';
    /* 门扇（只画靠铰链的短段，其余用弧线示意开启方向） */
    const lf = L * .3;
    const leaf = [px(hx0, hy0, 0), px(hx0 + ox * lf, hy0 + oy * lf, 0), px(hx0 + ox * lf, hy0 + oy * lf, 1050), px(hx0, hy0, 1050)];
    s += poly(leaf, '#f3ecdb', ' stroke="' + INK + '" stroke-width=".7" stroke-opacity=".35" stroke-linejoin="round"');
    s += line(px(hx0 + ox * lf, hy0 + oy * lf, 0), px(hx0 + ox * lf, hy0 + oy * lf, 1050), '#c8b89b', .9, null, .6);
  }
  return s;
}

/* ---------------- 家具 ---------------- */
const FH = {
  bed: 470, sofa: 820, armchair: 780, chair: 880, pianostool: 470, officechair: 880,
  table: 750, roundtable: 750, coffeetable: 400, sidetable: 520, nightstand: 500,
  desk: 750, standdesk: 750, wardrobe: 2150, opencloset: 1950, dresser: 760,
  bookshelf: 1780, cabinet: 850, shoecab: 1100, tvstand: 420, winecab: 1900,
  counter: 900, island: 900, ksink: 900, stove: 900, fridge: 1820,
  washtower: 1750, washer: 850, dryer: 850, toilet: 760, vanity: 850,
  shower: 1900, bathtub: 560, rug: 16, plant: 1250, aquarium: 850, pegboard: 1800,
  bayseat: 470, baycushion: 200, hangrail: 1700, hamper: 520, wallcab: 700,
  mugshelf: 700, coffeemaker: 340, dpiano: 780, piano: 1150, tv: 700, floorlamp: 1550,
};
const FC = {
  bed: '#c9b391', sofa: '#a6b09f', armchair: '#b9a085', chair: '#b4a084', pianostool: '#5f584d',
  table: '#b58a5b', coffeetable: '#b78d63', sidetable: '#bb9066',
  nightstand: '#b0854f', desk: '#b0854f', standdesk: '#b0854f', officechair: '#6f685d',
  wardrobe: '#cfbb99', opencloset: '#d8c6a7', dresser: '#b98f61', bookshelf: '#a57a4a',
  cabinet: '#d3c1a0', shoecab: '#ddcdb2', tvstand: '#b98f63', winecab: '#7a6049',
  counter: '#ece5d6', island: '#ece5d6', ksink: '#e6ecef', stove: '#4e4f4d',
  fridge: '#e9e8e3', washtower: '#e4e9e7', toilet: '#f8f6f1', vanity: '#f1eee6',
  shower: '#d3e4ea', rug: '#d9c7ab', plant: '#8fae7c', aquarium: '#cfe4e9', pegboard: '#d0b088',
  bayseat: '#d7c6a8', hangrail: '#cbb08a', hamper: '#cdb794', wallcab: '#e0d1b8',
  mugshelf: '#dcc5a4', coffeemaker: '#8e8b84', dpiano: '#4f4c47',
};
const BG = '#f7f1e4'; // 柜内底色

const ins = (f, u, v, w, d) => B(f, u, v, w, d, 0, 0, BG, { noShadow: true, noTop: true }); // 占位（未用）

/* ---- 各类型细节 ---- */
const DETAIL = {};

DETAIL.bed = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  const duvet = '#f3ebdb', sheet = '#fdfaf3';
  let s = '';
  /* 床头板（木框 + 软包分格） */
  s += B(f, 0, -(Dd / 2 - 44), W + 26, 88, z0, z0 + 1040, dark(col, .3));
  s += B(f, 0, -(Dd / 2 - 44), W - 160, 96, z0 + 170, z0 + 900, light(col, .12));
  const panels = W > 1500 ? 3 : 2;
  for (let i = 1; i < panels; i++) {
    const uu = -W / 2 + W * i / panels;
    s += line(px(...AT(f, uu, -Dd / 2 + 6), z0 + 200), px(...AT(f, uu, -Dd / 2 + 6), z0 + 880), dark(col, .2), .8, null, .35);
  }
  /* 床架 + 床垫 */
  s += B(f, 0, 0, W, Dd - 80, z0, z0 + 270, dark(col, .38));
  s += B(f, 0, 0, W - 56, Dd - 110, z0 + 270, z0 + 430, sheet);
  /* 被子 */
  s += B(f, 0, -(Dd / 2) + 540, W - 34, Dd - 550, z0 + 420, z0 + 498, duvet);
  s += rpoly(Q(f, 0, -(Dd / 2) + 540, W - 34, Dd - 550).map(c => px(c[0], c[1], z0 + 498)), light(duvet, .09), 34, STROKE_T);
  /* 翻折边 */
  s += B(f, 0, -(Dd / 2) + 540, W - 34, 200, z0 + 498, z0 + 512, sheet, { noShadow: true });
  s += line(px(...AT(f, -(W / 2 - 30), -(Dd / 2) + 740), z0 + 513), px(...AT(f, W / 2 - 30, -(Dd / 2) + 740), z0 + 513), dark(duvet, .16), .9, null, .5);
  /* 被子纵向纹 */
  for (let i = -1; i <= 1; i++) {
    const uu = i * W * .24;
    s += line(px(...AT(f, uu, -(Dd / 2) + 720), z0 + 498), px(...AT(f, uu, Dd / 2 - 30), z0 + 498), dark(duvet, .1), .8, null, .4);
  }
  for (let i = 1; i <= 4; i++) {
    const vv = -(Dd / 2) + 540 + (Dd - 560) * i / 5;
    s += line(px(...AT(f, -(W / 2 - 24), vv), z0 + 498), px(...AT(f, W / 2 - 24, vv), z0 + 498), dark(duvet, .08), .7, null, .3);
  }
  /* 枕头 */
  const np = W >= 1500 ? 2 : 1;
  for (let i = 0; i < np; i++) {
    const uu = np === 1 ? 0 : (i ? 1 : -1) * W * .215;
    const pw = (np === 1 ? W * .40 : W * .31), pd = 330, pv = -(Dd / 2 - 300);
    const pz0 = z0 + 462, pz1 = z0 + 556;
    /* 侧壁（软线） */
    s += B(f, uu, pv, pw * .94, pd * .94, pz0, pz1 - 26, '#f4ecdc', { soft: true, noTop: true });
    /* 鼓起的枕面 */
    const topP = Q(f, uu, pv, pw, pd).map(c => px(c[0], c[1], pz1));
    s += rpoly(topP, '#fffdf8', Math.min(96, pd * .3), STROKE_T);
    /* 内部压线 */
    s += line(px(...AT(f, uu - pw * .28, pv), pz1 + 2), px(...AT(f, uu + pw * .28, pv), pz1 + 2), '#e7ddca', 1.1, null, .65);
    s += line(px(...AT(f, uu, pv - pd * .26), pz1 + 1), px(...AT(f, uu, pv + pd * .26), pz1 + 1), '#ece3d2', .9, null, .45);
  }
  /* 床尾搭毯：薄薄一层，末端垂到床侧 */
  const tw = W - 52, tv = Dd / 2 - 352, tcol = '#adb7b2';
  s += B(f, 0, tv, tw, 330, z0 + 500, z0 + 522, tcol, { soft: true, noShadow: true });
  s += B(f, 0, Dd / 2 - 24, tw, 26, z0 + 372, z0 + 522, dark(tcol, .1), { soft: true, noShadow: true });
  s += line(px(...AT(f, -(tw / 2), tv - 40), z0 + 524), px(...AT(f, tw / 2, tv - 40), z0 + 524), dark(tcol, .26), 1, null, .5);
  s += line(px(...AT(f, -(tw / 2) + 6, tv + 160), z0 + 522), px(...AT(f, tw / 2 - 6, tv + 160), z0 + 522), dark(tcol, .2), .8, null, .35);
  return s;
};


DETAIL.sofa = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  const soft = light(col, .18);
  let s = '';
  /* 靠背框 */
  s += B(f, 0, -(Dd / 2 - 92), W, 184, z0, z0 + 800, dark(col, .1));
  /* 靠背垫 */
  const nb = W > 1400 ? 3 : 2, bw = (W - 60) / nb;
  for (let i = 0; i < nb; i++) {
    const uu = -W / 2 + 30 + bw * (i + .5);
    s += B(f, uu, -(Dd / 2 - 128), bw - 26, 132, z0 + 430, z0 + 780, light(col, .06));
    s += rpoly(Q(f, uu, -(Dd / 2 - 128), bw - 26, 132).map(c => px(c[0], c[1], z0 + 780)), soft, 34, STROKE_T);
  }
  /* 扶手 */
  for (const sg of [-1, 1]) {
    const uu = sg * (W / 2 - 88);
    s += B(f, uu, 24, 176, Dd - 60, z0, z0 + 620, col);
    s += rpoly(Q(f, uu, 24, 176, Dd - 60).map(c => px(c[0], c[1], z0 + 620)), soft, 44);
  }
  /* 底座 */
  s += B(f, 0, 20, W - 30, Dd - 60, z0, z0 + 330, dark(col, .32));
  for (const sg of [-1, 1]) s += B(f, sg * (W / 2 - 40), 30, 40, 40, z0, z0 + 90, dark(col, .45), { noShadow: true });
  /* 坐垫 */
  const n = W > 1500 ? 3 : 2, cw = (W - 200) / n;
  for (let i = 0; i < n; i++) {
    const uu = -W / 2 + 100 + cw * (i + .5);
    s += B(f, uu, 20, cw - 18, Dd - 180, z0 + 330, z0 + 480, soft);
    s += rpoly(Q(f, uu, 20, cw - 18, Dd - 180).map(c => px(c[0], c[1], z0 + 480)), light(col, .24), 34);
  }
  /* 抱枕 */
  s += B(f, -W * .2, -Dd * .22, 300, 110, z0 + 480, z0 + 720, '#d9c4a5');
  s += rpoly(Q(f, -W * .2, -Dd * .22, 300, 110).map(c => px(c[0], c[1], z0 + 720)), '#e3d1b3', 34);
  s += B(f, W * .22, -Dd * .2, 270, 110, z0 + 480, z0 + 700, '#bfae96');
  s += rpoly(Q(f, W * .22, -Dd * .2, 270, 110).map(c => px(c[0], c[1], z0 + 700)), '#c9b8a0', 34);
  /* 扶手搭毯 */
  s += B(f, W / 2 - 190, Dd * .08, 180, Dd * .48, z0 + 480, z0 + 520, '#b9a88e');
  return s;
};


DETAIL.armchair = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  const soft = light(col, .16);
  let s = '';
  /* 腿 */
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += B(f, su * (W / 2 - 70), sv * (Dd / 2 - 70), 56, 56, z0, z0 + 130, dark(col, .35), { noShadow: true });
  /* 靠背 */
  s += B(f, 0, -(Dd / 2 - 92), W - 30, 184, z0 + 130, z0 + 760, col);
  s += rpoly(Q(f, 0, -(Dd / 2 - 92), W - 30, 184).map(c => px(c[0], c[1], z0 + 760)), soft, 40, STROKE_T);
  /* 扶手 */
  for (const sg of [-1, 1]) {
    s += B(f, sg * (W / 2 - 92), 6, 184, Dd - 60, z0 + 130, z0 + 560, col);
    s += rpoly(Q(f, sg * (W / 2 - 92), 6, 184, Dd - 60).map(c => px(c[0], c[1], z0 + 560)), soft, 46);
  }
  /* 底座 + 坐垫 */
  s += B(f, 0, 10, W - 60, Dd - 70, z0 + 130, z0 + 330, dark(col, .3));
  s += B(f, 0, 20, W - 210, Dd - 190, z0 + 330, z0 + 470, soft);
  s += rpoly(Q(f, 0, 20, W - 210, Dd - 190).map(c => px(c[0], c[1], z0 + 470)), light(col, .24), 34);
  /* 抱枕 */
  s += B(f, 10, -Dd * .18, 280, 120, z0 + 470, z0 + 690, '#d9c4a6');
  s += rpoly(Q(f, 10, -Dd * .18, 280, 120).map(c => px(c[0], c[1], z0 + 690)), '#e2d0b4', 36);
  return s;
};


DETAIL.chair = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  const legCol = dark(col, .3);
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    s += B(f, su * (W / 2 - 42), sv * (Dd / 2 - 42), 58, 58, z0 + 60, z0 + 430, legCol, { noShadow: true });
    s += B(f, su * (W / 2 - 40), sv * (Dd / 2 - 40), 46, 46, z0, z0 + 90, legCol, { noShadow: true });
  }
  /* 座面 + 坐垫 */
  s += B(f, 0, 0, W - 10, Dd - 10, z0 + 400, z0 + 436, light(col, .06));
  s += rpoly(Q(f, 0, 0, W - 10, Dd - 10).map(c => px(c[0], c[1], z0 + 436)), light(col, .12), 26);
  s += rpoly(Q(f, 0, 10, W - 70, Dd - 80).map(c => px(c[0], c[1], z0 + 452)), '#e6dbc8', 26);
  /* 靠背 */
  s += B(f, 0, -(Dd / 2 - 34), W - 90, 44, z0 + 436, z0 + 880, col);
  s += rpoly(Q(f, 0, -(Dd / 2 - 34), W - 90, 44).map(c => px(c[0], c[1], z0 + 880)), light(col, .1), 20);
  s += line(px(...AT(f, 0, -(Dd / 2 - 12), 0), z0 + 470), px(...AT(f, 0, -(Dd / 2 - 12), 0), z0 + 850), dark(col, .18), 1, null, .4);
  return s;
};


DETAIL.pianostool = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += B(f, su * (W / 2 - 35), sv * (Dd / 2 - 35), 36, 36, z0, z0 + 440, dark(col, .2), { noShadow: true });
  s += B(f, 0, 0, W, Dd, z0 + 440, z0 + 480, col);
  s += rpoly(Q(f, 0, 0, W - 16, Dd - 16).map(c => px(c[0], c[1], z0 + 480)), light(col, .22), 22);
  return s;
};

DETAIL.officechair = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  for (const a of [0, Math.PI * .66, Math.PI * 1.33]) {
    const ex = Math.cos(a) * W * .42, ey = Math.sin(a) * Dd * .42;
    s += line(px(...AT(f, 0, 0), z0 + 80), px(...AT(f, ex, ey), z0 + 80), dark(col, .3), 7 * S * 12, null, 1);
    s += ell(px(...AT(f, ex, ey), z0 + 70), 4.5, 3.2, dark(col, .45), NS);
  }
  s += cyl(f, 0, 0, z0 + 80, 300, 34, dark(col, .18), { noShadow: true });
  s += rpoly(Q(f, 0, 10, W * .82, Dd * .8).map(c => px(c[0], c[1], z0 + 470)), light(col, .16), 40);
  s += B(f, 0, 10, W * .82, Dd * .8, z0 + 400, z0 + 470, light(col, .08), { noShadow: true, noTop: true });
  s += B(f, 0, -Dd * .36, W * .78, 90, z0 + 470, z0 + 880, col);
  s += B(f, 0, -Dd * .36, W * .5, 100, z0 + 500, z0 + 800, light(col, .12), { noShadow: true });
  return s;
};

DETAIL.table = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    s += B(f, su * (W / 2 - 70), sv * (Dd / 2 - 70), 74, 74, z0, z0 + 720, dark(col, .24), { noShadow: true });
  }
  s += B(f, 0, 0, W, Dd, z0 + 720, z0 + 760, col);
  s += rpoly(Q(f, 0, 0, W, Dd).map(c => px(c[0], c[1], z0 + 760)), light(col, .18), 16);
  /* 桌面：桌旗 + 餐具 */
  s += B(f, 0, 0, 340, Dd + 20, z0 + 760, z0 + 768, '#e6d9c0', { noShadow: true });
  const nSeat = Math.max(2, Math.round(W / 620));
  for (let i = 0; i < nSeat; i++) {
    const uu = -W / 2 + W / nSeat * (i + .5);
    for (const sv of [-1, 1]) {
      const pp = px(...AT(f, uu, sv * Dd * .3), z0 + 762);
      s += ell(pp, 17.5, 17.5 * V, '#fbf7ee', STROKE_T);
      s += ell(pp, 10, 10 * V, '#eee4d3', ' stroke="none"');
    }
  }
  /* 中央花器 */
  s += cyl(f, 0, 0, z0 + 760, 120, 58, '#e7e1d4');
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + .4, rr = 46;
    const tip = AT(f, Math.cos(a) * rr * 1.5, Math.sin(a) * rr * 1.5);
    const base = px(...AT(f, 0, 0), z0 + 860);
    s += line(base, px(tip[0], tip[1], z0 + 1010 + (i % 2) * 60), '#7c8d6c', 1.4, null, .9);
    s += ell(px(tip[0], tip[1], z0 + 1010 + (i % 2) * 60), 7, 4.6, i % 2 ? '#c98b7a' : '#d8b06a', STROKE_T);
  }
  return s;
};

DETAIL.coffeetable = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += B(f, su * (W / 2 - 55), sv * (Dd / 2 - 55), 56, 56, z0, z0 + 350, dark(col, .22), { noShadow: true });
  s += B(f, 0, 0, W, Dd, z0 + 350, z0 + 400, col);
  s += rpoly(Q(f, 0, 0, W, Dd).map(c => px(c[0], c[1], z0 + 400)), light(col, .18), 14);
  /* 桌上：书 + 托盘 + 杯 */
  s += B(f, -W * .28, -Dd * .06, 300, 220, z0 + 400, z0 + 432, '#8f6a4f', { noShadow: true });
  s += B(f, -W * .28, -Dd * .06, 280, 205, z0 + 432, z0 + 452, '#e9dcc4', { noShadow: true });
  s += B(f, W * .2, 0, 300, 210, z0 + 400, z0 + 420, '#b79c78', { noShadow: true });
  s += cyl(f, W * .26, -Dd * .1, z0 + 420, 85, 38, '#f2ece0');
  return s;
};

DETAIL.nightstand = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 480, col);
  s += B(f, 0, Dd / 2 - 24, W - 60, 26, z0 + 250, z0 + 300, dark(col, .16), { noShadow: true });
  s += B(f, 0, 0, W + 12, Dd + 12, z0 + 480, z0 + 508, light(col, .16));
  s += cyl(f, 0, -Dd * .1, z0 + 508, 300, 16, '#8b8378');
  s += rpoly(Q(f, 0, -Dd * .1, 150, 150).map(c => px(c[0], c[1], z0 + 808)), '#f4ecdc', 40);
  return s;
};

DETAIL.sidetable = function (f, z0, h, col) {
  let s = cyl(f, 0, 0, z0, 500, f.w * .42, col);
  s += cyl(f, 0, 0, z0 + 500, 26, f.w * .46, light(col, .16));
  s += cyl(f, 0, 0, z0 + 526, 80, 36, '#f2e9d9');
  return s;
};

DETAIL.dresser = function (f, z0, h, col, ex) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 700, col);
  s += B(f, 0, 0, W + 14, Dd + 14, z0 + 700, z0 + 734, light(col, .18));
  s += B(f, 0, Dd / 2 - 22, W - 70, 24, z0 + 380, z0 + 430, dark(col, .16), { noShadow: true });
  /* 台面物件：香水瓶 + 镜 */
  s += cyl(f, -W * .22, -Dd * .1, z0 + 734, 95, 26, '#e8d2c8');
  s += cyl(f, W * .05, -Dd * .14, z0 + 734, 140, 20, '#cfdde2');
  s += B(f, W * .3, -Dd * .2, 10, 90, z0 + 740, z0 + 1320, '#b7c9cd', { soft: true });
  s += line(px(...AT(f, W * .3, -Dd * .2 - 46), z0 + 750), px(...AT(f, W * .3, -Dd * .2 - 46), z0 + 1310), '#94a8ad', 1, null, .7);
  /* 凳子 */
  if (!(ex && ex.stool === false)) {
    const sv = Dd / 2 + 200;
    for (const [su, sv2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += B(f, su * 120, sv + sv2 * 60, 34, 34, z0, z0 + 420, dark(col, .28), { noShadow: true });
    s += rpoly(Q(f, 0, sv, 320, 280).map(c => px(c[0], c[1], z0 + 420)), light(col, .2), 60);
  }
  return s;
};

DETAIL.wardrobe = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h - 90, col);
  s += B(f, 0, 0, W + 18, Dd + 18, z0 + h - 90, z0 + h, light(col, .12));
  const n = Math.max(2, Math.round(W / 500));
  for (const vs of [1, -1]) {
    const v = Dd / 2 * vs;
    for (let i = 1; i < n; i++) {
      const uu = -W / 2 + W * i / n;
      s += line(px(...AT(f, uu, v), z0 + 40), px(...AT(f, uu, v), z0 + h - 100), dark(col, .26), 1, null, .55);
    }
    for (let i = 0; i < n; i++) {
      const uu = -W / 2 + W * (i + .42) / n;
      s += line(px(...AT(f, uu, v + 5 * vs), z0 + h * .42), px(...AT(f, uu, v + 5 * vs), z0 + h * .58), '#9d8a6d', 2.4, null, .95);
    }
    s += line(px(...AT(f, -W / 2 + 10, v), z0 + h - 106), px(...AT(f, W / 2 - 10, v), z0 + h - 106), dark(col, .2), .8, null, .4);
  }
  s += B(f, 0, 0, W - 20, Dd - 20, z0, z0 + 70, dark(col, .3), { noShadow: true, noTop: true });
  return s;
};


DETAIL.opencloset = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 60, dark(col, .2));
  s += B(f, 0, -(Dd / 2 - 20), W, 40, z0, z0 + h, col);
  for (const sg of [-1, 1]) s += B(f, sg * (W / 2 - 20), 0, 40, Dd, z0, z0 + h, col);
  s += B(f, 0, 0, W, Dd, z0 + h - 34, z0 + h, light(col, .1));
  s += B(f, 0, 0, W - 60, Dd - 40, z0 + 1690, z0 + 1726, light(col, .16));
  s += B(f, 0, 0, W - 60, Dd - 40, z0 + 760, z0 + 792, light(col, .12));
  /* 挂衣杆 */
  const rodY = z0 + 1600;
  s += line(px(...AT(f, -W / 2 + 50, 0), rodY), px(...AT(f, W / 2 - 50, 0), rodY), '#9d8e76', 2.2);
  const cols = ['#d3c5ac', '#a9b3a2', '#c9ab9c', '#dcd3c3', '#bdb3a6'];
  for (let i = 0; i < 5; i++) {
    const uu = -W / 2 + 170 + i * (W - 340) / 4;
    s += line(px(...AT(f, uu, 0), rodY + 30), px(...AT(f, uu, 0), rodY - 120), '#8b8070', 1.2, null, .85);
    /* 衣架 */
    s += line(px(...AT(f, uu - 70, 0), rodY - 130), px(...AT(f, uu + 70, 0), rodY - 130), '#9c9080', 1.4, null, .9);
    /* 衣物（肩窄下摆宽） */
    s += '<path d="' + ['M', 'L', 'L', 'L', 'Z'].join('') + '" fill="none" stroke="none"/>';
    const tp = (u2, v2) => AT(f, u2, v2);
    const g = (u2, z2) => { const p = px(...tp(u2, 10), z2); return f1(p[0]) + ' ' + f1(p[1]); };
    s += '<path d="M' + g(uu - 62, rodY - 130) + 'L' + g(uu - 92, rodY - 470) + 'L' + g(uu + 92, rodY - 470) + 'L' + g(uu + 62, rodY - 130) + 'Z" fill="' + cols[i] + '" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".3"/>';
  }
  /* 下层叠放 */
  for (let i = 0; i < 3; i++) s += B(f, -W / 2 + 200 + i * 320, 0, 260, Dd - 150, z0 + 620 + (i % 2) * 130, z0 + 748 + (i % 2) * 130, '#e9dfc9');
  return s;
};


DETAIL.bookshelf = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col);
  s += B(f, 0, -(Dd / 2 - 16), W - 60, 20, z0 + 80, z0 + h - 40, BG, { noShadow: true, noTop: true });
  const lv = 5;
  for (let i = 0; i <= lv; i++) {
    const zz = z0 + 70 + (h - 120) * i / lv;
    s += B(f, 0, 0, W - 50, Dd - 20, zz - 14, zz, light(col, .14), { noShadow: true });
    /* 书 */
    if (i < lv) {
      let uu = -W / 2 + 50;
      const pal = ['#a4674f', '#7c8a6c', '#c19a5c', '#8a8397', '#b07a5f', '#6f8b8a'];
      let k = 0;
      while (uu < W / 2 - 90) {
        const bw = 26 + (k * 13) % 26;
        const bh = (h - 140) / lv * (.62 + ((k * 7) % 5) * .07);
        s += B(f, uu + bw / 2, 0, bw - 3, Dd - 60, zz, zz + bh, pal[k % 6], { noShadow: true });
        uu += bw + 3; k++;
      }
    }
  }
  return s;
};

DETAIL.cabinet = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h - 40, col);
  s += B(f, 0, 0, W + 12, Dd + 12, z0 + h - 40, z0 + h, light(col, .16));
  for (const vs of [1, -1]) {
    const v = Dd / 2 * vs;
    s += line(px(...AT(f, 0, v), z0 + 60), px(...AT(f, 0, v), z0 + h - 60), dark(col, .24), .9, null, .5);
    s += line(px(...AT(f, -120, v + 5 * vs), z0 + 60), px(...AT(f, -120, v + 5 * vs), z0 + h - 60), '#9d8a6d', 2.2, null, .9);
    s += line(px(...AT(f, 120, v + 5 * vs), z0 + 60), px(...AT(f, 120, v + 5 * vs), z0 + h - 60), '#9d8a6d', 2.2, null, .9);
  }
  /* 台面摆件 */
  s += cyl(f, -W * .3, 0, z0 + h, 260, 42, '#d9cbb4');
  s += cyl(f, 0, 0, z0 + h, 90, 60, '#e6ddcc');
  s += B(f, W * .3, 0, 160, 160, z0 + h, z0 + h + 220, '#c7b699');
  return s;
};


DETAIL.shoecab = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h - 40, col);
  s += B(f, 0, 0, W + 10, Dd + 10, z0 + h - 40, z0 + h, light(col, .16));
  const n = Math.max(2, Math.round(W / 400));
  for (const vs of [1, -1]) {
    const v = Dd / 2 * vs;
    for (let i = 1; i < n; i++) s += line(px(...AT(f, -W / 2 + W * i / n, v), z0 + 40), px(...AT(f, -W / 2 + W * i / n, v), z0 + h - 60), dark(col, .22), .9, null, .45);
    for (let i = 0; i < n; i++) s += line(px(...AT(f, -W / 2 + W * (i + .78) / n, v + 5 * vs), z0 + 150), px(...AT(f, -W / 2 + W * (i + .78) / n, v + 5 * vs), z0 + 230), '#9d8a6d', 7, null, .9);
  }
  /* 柜底留空放鞋 */
  s += B(f, 0, -Dd * .1, W - 60, Dd - 40, z0 + 110, z0 + 140, BG, { noShadow: true, noTop: true });
  for (let i = 0; i < 3; i++) s += B(f, -W * .3 + i * 300, 30, 190, 280, z0, z0 + 88, ['#8e7a63', '#b6a591', '#6f6a63'][i]);
  return s;
};


DETAIL.fridge = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col, { side: .08 });
  for (const vs of [1, -1]) {
    const v = Dd / 2 * vs;
    s += line(px(...AT(f, 0, v), z0 + h * .58), px(...AT(f, 0, v), z0 + h), '#a8a49c', 1.4, null, .9);
    s += line(px(...AT(f, -40, v + 5 * vs), z0 + h * .66), px(...AT(f, -40, v + 5 * vs), z0 + h * .92), '#9a968e', 2.6, null, .95);
    s += line(px(...AT(f, -40, v + 5 * vs), z0 + h * .12), px(...AT(f, -40, v + 5 * vs), z0 + h * .46), '#9a968e', 2.6, null, .95);
    s += line(px(...AT(f, 0, v), z0 + h * .58), px(...AT(f, W / 2 - 20, v), z0 + h * .58), '#c9c6be', .8, null, .6);
  }
  return s;
};


DETAIL.counter = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd - 30, z0, z0 + 840, col);
  s += B(f, 0, 0, W, Dd, z0 + 840, z0 + 880, '#e4dccd');
  s += B(f, 0, -Dd / 2 + 20, W, 26, z0 + 880, z0 + 1460, '#efe8da', { noShadow: true, noTop: true });
  const n = Math.max(2, Math.round(W / 700));
  for (const vs of [1, -1]) {
    const v = (Dd / 2 - 30) * vs;
    for (let i = 1; i < n; i++) {
      const uu = -W / 2 + W * i / n;
      s += line(px(...AT(f, uu, v), z0 + 100), px(...AT(f, uu, v), z0 + 800), dark(col, .3), 1, null, .5);
    }
    for (let i = 0; i < n; i++) {
      const uu = -W / 2 + W * (i + .5) / n;
      s += line(px(...AT(f, uu, v + 6 * vs), z0 + 720), px(...AT(f, uu, v + 6 * vs), z0 + 770), '#9d8a6d', 3, null, .95);
    }
  }
  s += B(f, 0, 0, W - 20, Dd - 60, z0, z0 + 90, dark(col, .2), { noShadow: true, noTop: true });
  return s;
};


DETAIL.island = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W - 40, Dd - 40, z0, z0 + 850, col);
  s += B(f, 0, 0, W, Dd, z0 + 850, z0 + 900, '#e2d9ca');
  for (const vs of [1, -1]) {
    const v = (Dd / 2 - 20) * vs;
    for (let i = 0; i < 3; i++) {
      const uu = -W / 2 + W * (i + .5) / 3;
      s += line(px(...AT(f, uu, v), z0 + 100), px(...AT(f, uu, v), z0 + 800), dark(col, .26), 1, null, .45);
      s += line(px(...AT(f, uu + W * .08, v + 6 * vs), z0 + 700), px(...AT(f, uu + W * .08, v + 6 * vs), z0 + 760), '#9d8a6d', 3, null, .9);
    }
  }
  /* 台面：砧板 + 器皿 */
  s += B(f, -W * .2, -Dd * .04, 330, 250, z0 + 900, z0 + 928, '#c19a70', { noShadow: true });
  s += cyl(f, W * .22, 0, z0 + 900, 90, 70, '#efe6d5');
  s += cyl(f, W * .22, 0, z0 + 960, 30, 46, '#d8c9ae', { noShadow: true });
  return s;
};


DETAIL.ksink = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0 + 836, z0 + 878, '#e2d9ca');
  const c = px(...AT(f, 0, 0), z0 + 878);
  s += rpoly([[c[0] - W * S * .3, c[1] - Dd * V * S * .2], [c[0] + W * S * .3, c[1] - Dd * V * S * .2], [c[0] + W * S * .3, c[1] + Dd * V * S * .2], [c[0] - W * S * .3, c[1] + Dd * V * S * .2]], '#b9c2c4', 12, STROKE_T);
  s += ell([c[0], c[1] + 3], W * S * .16, W * S * .16 * V, '#8e9b9e', NS);
  /* 龙头 */
  const fz = px(...AT(f, 0, -Dd * .34), z0 + 878);
  s += line(fz, [fz[0], fz[1] - 30], '#9aa0a2', 3.6);
  s += line([fz[0], fz[1] - 30], [fz[0] + 16, fz[1] - 26], '#9aa0a2', 3.4);
  return s;
};

DETAIL.stove = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0 + 862, z0 + 886, '#4a4b49');
  for (const [du, dv] of [[-.24, -.2], [.24, -.2], [-.24, .22], [.24, .22]]) {
    const c = px(...AT(f, du * W, dv * Dd), z0 + 888);
    s += ell(c, W * S * .18, W * S * .18 * V, '#2f302e', ' stroke="none"');
    s += ell(c, W * S * .1, W * S * .1 * V, '#5c5e5b', ' stroke="none"');
  }
  /* 锅 */
  s += cyl(f, -.24 * W, -.2 * Dd, z0 + 888, 150, 100, '#8d8f8c');
  s += cyl(f, -.24 * W, -.2 * Dd, z0 + 1000, 16, 92, '#6d6f6c', { noShadow: true });
  s += line(px(...AT(f, -.24 * W + 130, -.2 * Dd), z0 + 950), px(...AT(f, -.24 * W + 160, -.2 * Dd), z0 + 950), '#6d6f6c', 9, null, .9);
  return s;
};

DETAIL.mugshelf = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, -(Dd / 2 - 20), W, 40, z0, z0 + h, col);
  s += B(f, 0, 0, W, Dd, z0, z0 + 26, light(col, .1));
  s += B(f, 0, 0, W, Dd, z0 + h - 26, z0 + h, light(col, .1));
  for (const sg of [-1, 1]) s += B(f, sg * (W / 2 - 18), 0, 36, Dd, z0, z0 + h, col);
  s += B(f, 0, 0, W - 40, Dd - 20, z0 + h * .48, z0 + h * .48 + 22, light(col, .08));
  /* 杯子 */
  for (let i = 0; i < 4; i++) s += cyl(f, -W * .33 + i * W * .22, 0, z0 + 26, 100, 42, ['#d9c9b0', '#cfd8d5', '#e2cdb8', '#cfc6bb'][i], { noShadow: true });
  for (let i = 0; i < 3; i++) s += cyl(f, -W * .25 + i * W * .24, 0, z0 + h * .48 + 26, 95, 40, ['#cfd8d5', '#e2cdb8', '#d9c9b0'][i], { noShadow: true });
  return s;
};

DETAIL.wallcab = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col);
  s += line(px(...AT(f, 0, Dd / 2), z0 + 20), px(...AT(f, 0, Dd / 2), z0 + h - 20), dark(col, .24), 1, null, .55);
  for (const sg of [-1, 1]) s += line(px(...AT(f, sg * 90, Dd / 2 + 5), z0 + h * .4), px(...AT(f, sg * 90, Dd / 2 + 5), z0 + h * .6), '#9d8a6d', 2.2, null, .9);
  s += B(f, 0, 0, W + 8, Dd + 8, z0 - 16, z0, light(col, .12));
  return s;
};

DETAIL.coffeemaker = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W * .8, Dd * .66, z0, z0 + 300, col);
  s += B(f, 0, Dd * .1, W * .8, Dd * .4, z0, z0 + 340, dark(col, .18));
  s += cyl(f, 0, Dd * .08, z0, 95, 52, '#efe9dc', { noShadow: true });
  s += B(f, W * .12, -Dd * .2, 36, 36, z0 + 300, z0 + 420, '#b9b5ad');
  s += cyl(f, -W * .12, Dd * .04, z0, 76, 40, '#d8d2c8', { noShadow: true });
  return s;
};

DETAIL.winecab = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col, { side: .18 });
  s += B(f, 0, -(Dd / 2 - 20), W - 50, 24, z0 + 100, z0 + h - 100, BG, { noShadow: true, noTop: true });
  for (let i = 1; i <= 3; i++) {
    const zz = z0 + 100 + (h - 200) * i / 4;
    s += B(f, 0, 0, W - 60, Dd - 30, zz - 12, zz, light('#8d7358', .2), { noShadow: true });
    for (let k = 0; k < 5; k++) {
      const uu = -W / 2 + 70 + k * (W - 140) / 4;
      s += cyl(f, uu, 0, zz, 250, 26, ['#6d5a45', '#7d4a44', '#4f5d4a', '#5d5266', '#6d5a45'][k], { noShadow: true });
    }
  }
  /* 玻璃门 */
  s += poly(Q(f, 0, Dd / 2 - 10, W - 40, 8).map(c => px(c[0], c[1], z0 + 100)), 'url(#glass)', ' stroke="none" opacity=".5"');
  return s;
};

DETAIL.shower = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 80, '#e8e5dd');
  s += B(f, 0, 0, W - 30, Dd - 30, z0, z0 + 82, '#d9e4e6', { noShadow: true, noTop: true });
  /* 玻璃隔断（两面） */
  s += B(f, -W / 2 + 20, 0, 20, Dd - 30, z0, z0 + 1900, 'url(#glass)', { opacity: .55, soft: true });
  s += B(f, 0, Dd / 2 - 20, W - 30, 20, z0, z0 + 1900, 'url(#glass)', { opacity: .55, soft: true });
  s += line(px(...AT(f, -W / 2 + 20, 0), z0 + 1900), px(...AT(f, -W / 2 + 20, Dd / 2 - 20), z0 + 1900), '#9ab4bd', 1.2, null, .8);
  /* 花洒 + 地漏 */
  const sp = px(...AT(f, -W / 2 + 90, -Dd / 2 + 90), z0 + 1900);
  s += line(sp, [sp[0], sp[1] - 26], '#9aa0a2', 3);
  s += ell([sp[0], sp[1] - 30], 12, 6, '#9aa0a2', NS);
  s += ell(px(...AT(f, 0, 0), z0 + 82), 7, 4, '#b6bcbd', NS);
  /* 瓶 */
  s += cyl(f, -W / 2 + 80, Dd / 2 - 110, z0 + 82, 180, 24, '#cfd8d5', { noShadow: true });
  s += cyl(f, -W / 2 + 80, Dd / 2 - 170, z0 + 82, 130, 22, '#dfd6c4', { noShadow: true });
  return s;
};

DETAIL.toilet = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  s += B(f, 0, -(Dd / 2 - 110), W * .9, 220, z0, z0 + 760, light(col, .04));
  s += B(f, 0, -(Dd / 2 - 110), W * .9 - 16, 210, z0 + 740, z0 + 776, light(col, .2));
  const bc = px(...AT(f, 0, Dd * .16), z0 + 400);
  s += rpoly([[bc[0] - W * S * .52, bc[1] - W * S * .2], [bc[0] + W * S * .52, bc[1] - W * S * .2], [bc[0] + W * S * .58, bc[1] + W * S * .26], [bc[0] - W * S * .58, bc[1] + W * S * .26]], col, 12);
  s += rpoly([[bc[0] - W * S * .44, bc[1] - W * S * .16], [bc[0] + W * S * .44, bc[1] - W * S * .16], [bc[0] + W * S * .48, bc[1] + W * S * .2], [bc[0] - W * S * .48, bc[1] + W * S * .2]], '#e3e6e4', 10, STROKE_T);
  s += ell([bc[0], bc[1] + W * S * .12], W * S * .28, W * S * .13, '#cfd6d5', ' stroke="none"');
  s += ell([bc[0], bc[1] - W * S * .22], 5, 3, '#9aa0a2', NS);
  return s;
};

DETAIL.vanity = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd - 20, z0, z0 + 780, col);
  s += B(f, 0, 0, W + 10, Dd + 10, z0 + 780, z0 + 820, '#ece6da');
  s += line(px(...AT(f, 0, Dd / 2 - 10), z0 + 60), px(...AT(f, 0, Dd / 2 - 10), z0 + 720), dark(col, .22), .9, null, .45);
  /* 台盆 */
  const bc = px(...AT(f, 0, 0), z0 + 820);
  s += ell(bc, W * S * .28, W * S * .28 * V, '#fbf9f4', STROKE_T);
  s += ell(bc, W * S * .19, W * S * .19 * V, '#dbe3e2', NS);
  const fz = px(...AT(f, 0, -Dd * .28), z0 + 820);
  s += line(fz, [fz[0], fz[1] - 34], '#9aa0a2', 3.2);
  /* 镜子 */
  s += B(f, 0, -(Dd / 2 - 26), W * .7, 10, z0 + 900, z0 + 1370, '#b7c9cd', { soft: true });
  s += B(f, 0, -(Dd / 2 - 26), W * .7, 12, z0 + 1370, z0 + 1386, '#9fadb0', { noShadow: true });
  s += line(px(...AT(f, -W * .18, -Dd / 2 + 20), z0 + 940), px(...AT(f, -W * .18, -Dd / 2 + 20), z0 + 1300), '#eef6f7', 2.2, null, .85);
  s += B(f, W * .3, 0, 100, 90, z0 + 820, z0 + 900, '#e6dbc6', { noShadow: true });
  return s;
};

DETAIL.table_ = null;

DETAIL.tvstand = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 400, col);
  s += B(f, 0, 0, W + 10, Dd + 10, z0 + 400, z0 + 432, light(col, .16));
  for (const sg of [-1, 1]) s += line(px(...AT(f, sg * W * .22, Dd / 2 - 10), z0 + 50), px(...AT(f, sg * W * .22, Dd / 2 - 10), z0 + 350), dark(col, .2), .9, null, .45);
  s += line(px(...AT(f, 0, Dd / 2 - 10), z0 + 50), px(...AT(f, 0, Dd / 2 - 10), z0 + 350), dark(col, .26), 1, null, .5);
  /* 摆件 */
  s += cyl(f, -W * .36, 0, z0 + 432, 120, 50, '#d6c9b0', { noShadow: true });
  /* 电视 */
  s += B(f, 0, -Dd * .12, W * .68, 60, z0 + 432, z0 + 1040, '#3c3c3a');
  s += poly(Q(f, 0, -Dd * .12 + 34, W * .64, 6).map(c => px(c[0], c[1], z0 + 470)), '#6d7a80', ' stroke="none"');
  s += B(f, 0, -Dd * .12, 220, 60, z0 + 432, z0 + 450, '#2f302e', { noShadow: true });
  return s;
};

DETAIL.rug = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = rpoly(Q(f, 0, 0, W, Dd).map(c => px(c[0], c[1], 6)), col, 26, NS);
  s += rpoly(Q(f, 0, 0, W - 170, Dd - 170).map(c => px(c[0], c[1], 7)), light(col, .1), 18, ' stroke="' + dark(col, .18) + '" stroke-width="1" stroke-opacity=".35" fill="none"');
  /* 花纹 */
  for (let i = 0; i < 3; i++) {
    const c = px(...AT(f, 0, 0), 8);
    const rw = (W - 420) / 2 * (1 - i * .26), rd = (Dd - 420) / 2 * (1 - i * .26);
    s += rpoly([[c[0] - rw * S * 1.4, c[1] - rd * V * S * 1.4], [c[0] + rw * S * 1.4, c[1] - rd * V * S * 1.4], [c[0] + rw * S * 1.4, c[1] + rd * V * S * 1.4], [c[0] - rw * S * 1.4, c[1] + rd * V * S * 1.4]], 'none', 10, ' stroke="' + dark(col, .2) + '" stroke-width="1.1" stroke-opacity=".3" fill="none"');
  }
  /* 流苏 */
  for (const sv of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const uu = -W / 2 + 20 + i * (W - 40) / 21;
      const p = AT(f, uu, sv * (Dd / 2 + 12));
      s += line(px(p[0], p[1], 6), px(p[0], p[1] - 34, 6), dark(col, .25), .9, null, .5);
    }
  }
  return s;
};

DETAIL.plant = function (f, z0, h, col) {
  const R = f.w * .21;
  let s = '';
  s += cyl(f, 0, 0, z0, 420, R, '#b07a5f');
  s += cyl(f, 0, 0, z0 + 400, 34, R * 1.1, '#a06e55', { noShadow: true });
  s += ell(px(...AT(f, 0, 0), z0 + 434), R * 1.05 * S * Math.SQRT2 * .92, R * 1.05 * S * Math.SQRT2 * .92 * V, '#6b5a44', NS);
  const base = px(...AT(f, 0, 0), z0 + 434);
  const leaves = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + .3;
    const rr = (i % 3 === 0) ? 1.35 : (i % 3 === 1 ? 1.0 : .72);
    leaves.push([Math.cos(a) * rr, Math.sin(a) * rr, 74 + (i % 4) * 20, 17 + (i % 3) * 4, i % 2]);
  }
  leaves.sort((p, q) => q[1] - p[1]);
  const lk = S / 0.0889;
  leaves.forEach(([dx, dy, hh, lw, sh]) => {
    const tip = [base[0] + dx * 44 * lk, base[1] - hh * lk + dy * 18 * lk];
    s += line(base, tip, '#6d7a53', 2, null, .8);
    const ang = Math.atan2(tip[1] - base[1], tip[0] - base[0]) * 180 / Math.PI + 90;
    const ll = lw * lk, ww = lw * .5 * lk;
    s += '<g transform="translate(' + f1(tip[0]) + ',' + f1(tip[1]) + ') rotate(' + f1(ang) + ')">'
      + '<path d="M0 0 C' + f1(ww) + ' ' + f1(-ll * .35) + ' ' + f1(ww * .8) + ' ' + f1(-ll) + ' 0 ' + f1(-ll)
      + ' C' + f1(-ww * .8) + ' ' + f1(-ll) + ' ' + f1(-ww) + ' ' + f1(-ll * .35) + ' 0 0Z" fill="' + (sh ? '#8fae7c' : '#78985f') + '" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".25"/>'
      + line([0, -ll * .1], [0, -ll * .92], '#5c7245', .7, null, .55) + '</g>';
  });
  return s;
};


DETAIL.bayseat = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 400, col);
  for (const vs of [1, -1]) {
    const v = Dd / 2 * vs;
    for (let i = 0; i < 3; i++) {
      const uu = -W / 2 + W / 3 * (i + .5);
      s += line(px(...AT(f, -W / 2 + W / 3 * i, v), z0 + 40), px(...AT(f, -W / 2 + W / 3 * i, v), z0 + 380), dark(col, .24), .9, null, .45);
      s += line(px(...AT(f, uu, v + 5 * vs), z0 + 190), px(...AT(f, uu, v + 5 * vs), z0 + 250), '#9d8a6d', 7, null, .9);
    }
  }
  s += rpoly(Q(f, 0, 0, W - 30, Dd - 30).map(c => px(c[0], c[1], z0 + 470)), '#e9dece', 26);
  s += B(f, 0, 0, W - 30, Dd - 30, z0 + 400, z0 + 470, '#ded1bd', { noShadow: true, noTop: true });
  /* 南端靠枕（北端被鱼缸占用） */
  s += B(f, W * .28, -Dd * .16, 300, 150, z0 + 470, z0 + 640, '#c7b599');
  s += rpoly(Q(f, W * .28, -Dd * .16, 300, 150).map(c => px(c[0], c[1], z0 + 640)), '#d1c0a5', 46);
  /* 北端搭毯 */
  s += B(f, -W * .3, -Dd * .04, 330, Dd * .52, z0 + 470, z0 + 500, '#b6a488');
  s += line(px(...AT(f, -W * .3, -Dd * .04), z0 + 500), px(...AT(f, -W * .3, Dd * .48), z0 + 500), '#9e8d73', 1, null, .5);
  return s;
};


DETAIL.aquarium = function (f, z0, h, col, ex) {
  const W = f.w, Dd = f.d, hh = (ex.h || .36) * 1000;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 30, '#3a3a38', { soft: true });
  /* 水体 */
  s += B(f, 0, 0, W - 30, Dd - 30, z0 + 40, z0 + hh - 40, '#bfe0e6', { opacity: .55, soft: true, side: .04 });
  s += B(f, 0, 0, W - 40, Dd - 40, z0 + 40, z0 + 90, '#c9b28e', { noShadow: true, noTop: true });
  /* 水草 */
  for (let i = 0; i < 4; i++) {
    const uu = -W * .3 + i * W * .2;
    const b = px(...AT(f, uu, 0), z0 + 90);
    for (let k = 0; k < 4; k++) s += line([b[0] + k * 1.4 - 2, b[1]], [b[0] + (k - 1.5) * 5, b[1] - 110 * S - k * 16 * S], '#5f8f5a', 1.5, null, .85);
  }
  /* 鱼 */
  for (let i = 0; i < 3; i++) {
    const p = px(...AT(f, -W * .2 + i * W * .2, (i - 1) * 60), z0 + 160 + i * 20);
    s += '<g transform="translate(' + f1(p[0]) + ',' + f1(p[1]) + ')">'
      + '<ellipse rx="9" ry="5" fill="' + ['#e08a5e', '#d8a24e', '#c96f5a'][i] + '"' + STROKE_T + '/>'
      + '<polygon points="9,0 15,-4 15,4" fill="' + ['#e08a5e', '#d8a24e', '#c96f5a'][i] + '" opacity=".9"/></g>';
  }
  /* 玻璃四壁 */
  s += poly(Q(f, 0, Dd / 2 - 8, W, 12).map(c => px(c[0], c[1], z0 + hh)), 'url(#glass)', ' stroke="none" opacity=".45"');
  s += line(px(...AT(f, -W / 2, Dd / 2 - 8), z0 + 30), px(...AT(f, -W / 2, Dd / 2 - 8), z0 + hh), '#9ab4bd', 1.2, null, .8);
  s += line(px(...AT(f, W / 2, Dd / 2 - 8), z0 + 30), px(...AT(f, W / 2, Dd / 2 - 8), z0 + hh), '#9ab4bd', 1.2, null, .8);
  /* 顶灯 */
  s += B(f, 0, 0, W - 20, Dd - 20, z0 + hh + 40, z0 + hh + 60, '#e9e5db');
  s += line(px(...AT(f, 0, -Dd * .2), z0 + hh + 40), px(...AT(f, 0, Dd * .2), z0 + hh + 40), '#f2e6c2', 3, null, .9);
  return s;
};

DETAIL.pegboard = function (f, z0, h, col, ex) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col, { soft: true, side: .06 });
  /* 孔阵 */
  for (let r = 0; r < 13; r++) for (let c = 0; c < 9; c++) {
    const p = px(...AT(f, -W / 2 + 70 + c * (W - 140) / 8, Dd / 2), z0 + 90 + r * (h - 180) / 12);
    s += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="1.3" fill="#8d7458" opacity=".55"/>';
  }
  /* 挂钩 */
  const hk = (u, zz) => line(px(...AT(f, u, Dd / 2), z0 + zz), px(...AT(f, u, Dd / 2 + 60), z0 + zz), '#9a938a', 2);
  /* 弹力带 */
  [ -W * .34, -W * .26 ].forEach((u, i) => {
    hk(u, h * .74);
    const c = px(...AT(f, u, Dd / 2 + 60), z0 + h * .74);
    s += '<path d="M' + f1(c[0]) + ' ' + f1(c[1]) + ' C' + f1(c[0] - 8) + ' ' + f1(c[1] + 28) + ' ' + f1(c[0] + 8) + ' ' + f1(c[1] + 28) + ' ' + f1(c[0]) + ' ' + f1(c[1]) + '" fill="none" stroke="' + (i ? '#5f6b62' : '#b9524a') + '" stroke-width="3"/>';
    s += ell([c[0], c[1] + 16], 4, 9, 'none', ' stroke="' + (i ? '#5f6b62' : '#b9524a') + '" stroke-width="2.6"');
  });
  /* 跳绳 */
  hk(-W * .04, h * .72);
  const jc = px(...AT(f, -W * .04, Dd / 2 + 60), z0 + h * .72);
  s += '<path d="M' + f1(jc[0] - 10) + ' ' + f1(jc[1]) + ' C' + f1(jc[0] - 26) + ' ' + f1(jc[1] + 46) + ' ' + f1(jc[0] + 26) + ' ' + f1(jc[1] + 46) + ' ' + f1(jc[0] + 10) + ' ' + f1(jc[1]) + '" fill="none" stroke="#6f8f8a" stroke-width="2"/>';
  s += B(f, -W * .04 - 14, Dd / 2 + 52, 10, 10, z0 + h * .6, z0 + h * .73, '#3a3a38', { noShadow: true });
  s += B(f, -W * .04 + 8, Dd / 2 + 52, 10, 10, z0 + h * .6, z0 + h * .73, '#3a3a38', { noShadow: true });
  /* 瑜伽垫卷 */
  s += cyl(f, W * .18, Dd / 2 + 70, z0 + h * .42, 320, 42, '#8fa3b5', { noShadow: true });
  /* 哑铃托板 */
  s += B(f, W * .26, Dd / 2 + 40, 260, 180, z0 + h * .2, z0 + h * .2 + 22, col, { noShadow: true });
  for (let i = 0; i < 2; i++) {
    const p1 = px(...AT(f, W * .22, Dd / 2 + 20 + i * 80), z0 + h * .2 + 40);
    const p2 = px(...AT(f, W * .34, Dd / 2 + 20 + i * 80), z0 + h * .2 + 40);
    s += line(p1, p2, '#4a4a48', 3);
    s += ell(p1, 4, 4, '#4a4a48', NS);
    s += ell(p2, 4, 4, '#4a4a48', NS);
  }
  return s;
};

DETAIL.washtower = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + h, col);
  for (const vs of [1, -1]) {
    for (const zz of [z0 + h * .58, z0 + 60]) {
      const c = px(...AT(f, 0, (Dd / 2 - 8) * vs), zz);
      s += ell(c, W * S * .62, W * S * .62 * V, '#cfd9d8', STROKE_T);
      s += ell(c, W * S * .46, W * S * .46 * V, '#b9c8c9', NS);
      s += ell(c, W * S * .32, W * S * .32 * V, '#dfe9e8', NS);
    }
    s += B(f, 0, (Dd / 2 - 14) * vs, W - 90, 8, z0 + h * .88, z0 + h * .93, '#9aa5a4', { noShadow: true, soft: true });
  }
  return s;
};


DETAIL.hangrail = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  for (const sg of [-1, 1]) s += B(f, sg * (W / 2 - 16), 0, 22, Dd, z0, z0 + h, col);
  s += B(f, 0, 0, W, Dd, z0 + h - 30, z0 + h, light(col, .12));
  s += line(px(...AT(f, -W / 2 + 30, 0), z0 + h - 180), px(...AT(f, W / 2 - 30, 0), z0 + h - 180), '#9d8e76', 2.4);
  for (let i = 0; i < 3; i++) {
    const uu = -W * .3 + i * W * .3;
    s += line(px(...AT(f, uu, 0), z0 + h - 180), px(...AT(f, uu, 0), z0 + h - 300), '#8b8070', 1.4, null, .8);
    s += B(f, uu, 0, 140, Dd - 120, z0 + h - 640, z0 + h - 300, ['#cfc0a6', '#a9b3a2', '#c6a89a'][i]);
  }
  return s;
};

DETAIL.hamper = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = B(f, 0, 0, W, Dd, z0, z0 + 420, col);
  for (let i = 0; i < 4; i++) s += line(px(...AT(f, -W / 2 + W * i / 4, Dd / 2), z0 + 40), px(...AT(f, -W / 2 + W * i / 4, Dd / 2), z0 + 380), dark(col, .18), .8, null, .35);
  s += B(f, 0, 0, W + 8, Dd + 8, z0 + 420, z0 + 450, light(col, .1));
  s += B(f, 0, 0, W - 20, Dd - 20, z0 + 450, z0 + 470, '#e6dcc7', { noShadow: true });
  for (let i = 0; i < 3; i++) s += ell(px(...AT(f, -W * .25 + i * W * .25, 0), z0 + 476), 16, 8, '#efe5d2', STROKE_T);
  return s;
};

DETAIL.dpiano = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  /* 琴腿 */
  for (const sg of [-1, 1]) s += B(f, sg * (W / 2 - 90), 0, 60, 60, z0, z0 + 620, dark(col, .2), { noShadow: true });
  /* 琴体 */
  s += B(f, 0, -Dd * .16, W, Dd * .56, z0 + 560, z0 + 780, col);
  s += B(f, 0, -Dd * .16, W, Dd * .56, z0 + 780, z0 + 800, light(col, .12));
  /* 琴键 */
  s += B(f, 0, Dd * .3, W - 16, 120, z0 + 700, z0 + 714, '#fbf9f3', { noShadow: true });
  const n = Math.round(W / 23);
  for (let i = 0; i < n - 1; i++) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    s += B(f, -W / 2 + W / n * (i + 1), Dd * .17, W / n * .5, 80, z0 + 714, z0 + 736, '#2c2c2b', { noShadow: true });
  }
  s += B(f, 0, Dd * .3, W - 16, 12, z0 + 640, z0 + 700, dark(col, .3), { noShadow: true, noTop: true });
  /* 谱架 */
  s += B(f, 0, -Dd * .2, 420, 16, z0 + 800, z0 + 960, col, { noShadow: true });
  return s;
};


DETAIL.standdesk = function (f, z0, h, col) {
  const W = f.w, Dd = f.d;
  let s = '';
  s += B(f, 0, 0, W, Dd, z0 + 700, z0 + 738, col);
  s += rpoly(Q(f, 0, 0, W, Dd).map(c => px(c[0], c[1], z0 + 738)), light(col, .18), 12);
  for (const sg of [-1, 1]) {
    s += B(f, sg * (W / 2 - 120), 0, 70, 90, z0 + 80, z0 + 700, dark(col, .3), { noShadow: true });
    s += B(f, sg * (W / 2 - 120), 0, 200, Dd * .7, z0, z0 + 80, dark(col, .36), { noShadow: true });
  }
  /* 桌上：笔记本 + 杯子 + 纸 */
  s += B(f, -40, -20, 330, 230, z0 + 738, z0 + 750, '#9aa0a4', { noShadow: true });
  s += B(f, -40, -30, 320, 60, z0 + 750, z0 + 960, '#7f878c', { noShadow: true });
  s += cyl(f, W * .3, 40, z0 + 738, 90, 34, '#f2ece0', { noShadow: true });
  s += B(f, -W * .34, 50, 220, 300, z0 + 738, z0 + 744, '#f7f2e7', { noShadow: true });
  return s;
};

DETAIL.desk = DETAIL.standdesk;

DETAIL.piano = DETAIL.dpiano;

/* 通用盒体 */
function detailBox(f, z0, h, col) {
  let s = B(f, 0, 0, f.w, f.d, z0, z0 + h, col);
  s += B(f, 0, 0, f.w + 8, f.d + 8, z0 + h - 26, z0 + h, light(col, .14));
  return s;
}

const ZLIFT = { aquarium: 60000, coffeemaker: 60000, mugshelf: 60000, wallcab: 60000 };
function furnItem(f) {
  const ex = f.ex || {};
  const hRaw = (f.type === 'wardrobe' && ex.h) ? ex.h * 1000 : (FH[f.type] ?? 700);
  const z0 = ex.y0 ? ex.y0 * 1000 : 0;
  if (z0 >= CUT - 40) return { s: '', d: f.cx + f.cy };
  const h = Math.min(hRaw, CUT - z0);
  const col = FC[f.type] || '#ded3c1';
  const fn = DETAIL[f.type] || detailBox;
  let s = fn(f, z0, h, col, ex);
  return { s, d: f.cx + f.cy + (ZLIFT[f.type] || 0) };
}

/* ---------------- 场景小物 ---------------- */
function prop(k, x, y, r) {
  const f = { cx: x, cy: y, rot: r || 0 };
  let s = '';
  if (k === 'bag') {
    s += B(f, 0, 0, 260, 180, 0, 320, '#c9a06a');
    s += B(f, 0, 0, 260, 180, 320, 336, light('#c9a06a', .2));
    s += line(px(...AT(f, -60, 0), 336), px(...AT(f, -60, 0), 420), '#8d6f52', 2);
    s += line(px(...AT(f, 60, 0), 336), px(...AT(f, 60, 0), 420), '#8d6f52', 2);
    s += line(px(...AT(f, -60, 0), 420), px(...AT(f, 60, 0), 420), '#8d6f52', 2);
  } else if (k === 'shoes') {
    for (const d of [-70, 70]) s += rpoly(Q(f, 0, d, 240, 100).map(c => px(c[0], c[1], 0)), '#7c6a58', 40) + B(f, 0, d, 240, 100, 0, 60, '#7c6a58', { noShadow: true, noTop: true });
  } else if (k === 'toy') {
    const cs = ['#c98b7a', '#8fa38c', '#d8b06a'];
    for (let i = 0; i < 3; i++) s += B(f, -80 + i * 80, (i % 2) * 70, 110, 110, 0, 110, cs[i], { noShadow: true });
  } else if (k === 'basket') {
    s += B(f, 0, 0, 460, 340, 0, 380, '#cbb595');
    s += B(f, 0, 0, 440, 320, 340, 380, '#e6dcc7');
    s += line(px(...AT(f, -230, 0), 60), px(...AT(f, -230, 0), 340), '#a68f6e', 2);
    s += line(px(...AT(f, 230, 0), 60), px(...AT(f, 230, 0), 340), '#a68f6e', 2);
    s += ell(px(...AT(f, 0, 0), 400), 26, 12, '#efdcc8', STROKE_T);
  } else if (k === 'pot') {
    s += cyl(f, 0, 0, 0, 300, 130, '#b07a5f');
    s += ell(px(...AT(f, 0, 0), 300), 140 * S * Math.SQRT2 * .94, 140 * S * Math.SQRT2 * .94 * V, '#6b5a44', NS);
    const bp = px(...AT(f, 0, 0), 300);
    const pk = S / 0.0889;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + .5;
      const tip = [bp[0] + Math.cos(a) * 26 * pk, bp[1] - (46 + (i % 3) * 16) * pk + Math.sin(a) * 10 * pk];
      s += line(bp, tip, '#6d7a53', 1.8, null, .85);
      s += '<g transform="translate(' + f1(tip[0]) + ',' + f1(tip[1]) + ') rotate(' + f1(a * 180 / Math.PI + 90) + ') scale(' + f1(pk) + ')">'
        + '<path d="M0 0 C11 -8 11 -26 0 -34 C-11 -26 -11 -8 0 0Z" fill="' + (i % 2 ? '#87a672' : '#71915a') + '" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".25"/></g>';
    }
  } else if (k === 'runner') {
    s += rpoly(Q(f, 0, 0, 760, 2000).map(c => px(c[0], c[1], 6)), '#cdbb9f', 18, NS);
    s += rpoly(Q(f, 0, 0, 700, 1940).map(c => px(c[0], c[1], 7)), 'none', 14, ' stroke="#b3a086" stroke-width="1.1" fill="none" opacity=".8"');
    for (let i = 0; i < 4; i++) s += line(px(...AT(f, -300, -700 + i * 460), 8), px(...AT(f, 300, -700 + i * 460), 8), '#b3a086', .8, null, .5);
  } else if (k === 'slipper') {
    for (const d of [-80, 80]) s += rpoly(Q(f, 0, d, 110, 260).map(c => px(c[0], c[1], 0)), '#b9a487', 40) + B(f, 0, d, 110, 260, 0, 50, '#c4b094', { noShadow: true, noTop: true });
  } else if (k === 'mat') {
    s += rpoly(Q(f, 0, 0, 1400, 1400).map(c => px(c[0], c[1], 5)), '#dfd3c0', 24, ' stroke="#c9bda6" stroke-width="1"');
  }
  return s;
}

/* ---------------- 人物 ---------------- */
function person(x, y, o) {
  let op = o || {};
  if (REFM) op = Object.assign({}, op, {
    shirt: '#faf8f2', pants: '#3d372f', hair: '#2f2a24', shoe: '#3d372f', skin: '#eedbbb'
  });
  const pose = op.pose || 'stand';
  const z = op.z || 0;
  const H = (op.h || 1680) * S;
  const [gx, seatY] = px(x, y, z);
  const gy0 = px(x, y, 0)[1];
  const skin = op.skin || '#ecd6b9', hair = op.hair || '#3d3229';
  const shirt = op.shirt || '#e6d8c1', pants = op.pants || '#5d574e';
  const shoe = op.shoe || '#4a443b';
  const shirtD = dark(shirt, .2), pantsD = dark(pants, .22);

  const nx = u => gx + u * H;            // 横向
  const ny = u => gy0 - u * H;           // 纵向（u 为身高比例，向上）
  const pt = (u, v) => [nx(u), ny(v)];
  const st = ' stroke="' + INK + '" stroke-width=".8" stroke-opacity=".5" stroke-linejoin="round"';
  const path = (d, fill, extra) => '<path d="' + d + '" fill="' + fill + '"' + (extra === undefined ? st : extra) + '/>';
  const seg = (pts, col, w, extra) => '<path d="M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L')
    + '" fill="none" stroke="' + col + '" stroke-width="' + f1(w) + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>';
  const dot = (p, rx, ry, fill) => '<ellipse cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + fill + '" stroke="none"/>';

  let s = '<g>';

  const seated = pose === 'sit';
  const hipY = seated ? seatY - H * .022 : ny(.50);
  const hipU = seated ? (gy0 - hipY) / H : .50;
  const lean = pose === 'bend' ? 1 : (pose === 'cook' ? .35 : 0);
  const shU = seated ? hipU + .285 : (pose === 'bend' ? hipU + .17 : hipU + .315);
  const shY = ny(shU);
  const shX = gx + H * (pose === 'bend' ? .115 : (pose === 'cook' ? .022 : 0));
  const step = pose === 'walk' ? .055 : 0;

  /* 落地投影 */
  s += '<ellipse cx="' + f1(gx + 3) + '" cy="' + f1(gy0 + 4) + '" rx="' + f1(H * (seated ? .19 : .17)) + '" ry="' + f1(H * .036) + '" fill="#7d6b50" opacity=".24" filter="url(#sb)"/>';

  /* ---- 腿 ---- */
  const legTo = (col, hx, hy, kx, ky, ax, ay, w) => seg([[hx, hy], [kx, ky]], col, w) + seg([[kx, ky], [ax, ay]], col, w * .82);
  const foot = (ax, dir, col) => {
    const fx = ax + H * .046 * dir, top = gy0 - H * .052, sole = gy0 - H * .004;
    let q = path('M' + f1(ax - H * .028) + ' ' + f1(top) + 'L' + f1(fx - H * .032) + ' ' + f1(top)
      + 'Q' + f1(fx + H * .012) + ' ' + f1(gy0 - H * .03) + ' ' + f1(fx + H * .004) + ' ' + f1(sole)
      + 'L' + f1(ax - H * .03) + ' ' + f1(sole) + 'Z', col, ' stroke="' + INK + '" stroke-width=".7" stroke-opacity=".45" stroke-linejoin="round"');
    /* 鞋面一道高光，别让它变成一块黑砖 */
    q += line([ax - H * .02, top + H * .012], [fx - H * .022, top + H * .012], light(col, .3), .9, null, .5);
    return q;
  };

  if (seated) {
    /* 远腿 */
    s += legTo(pantsD, nx(-.03), hipY, nx(.14), seatY - H * .012, nx(.16), ny(.045), H * (REFM ? .072 : .058));
    s += foot(nx(.16), 1, dark(shoe, .16));
    /* 远手 */
    s += seg([[nx(-.062), shY + H * .012], [nx(-.078), shY + H * .16], [nx(-.082), hipY + H * .03]], dark(shirt, .16), H * .046);
    s += dot([nx(-.083), hipY + H * .05], H * .022, H * .021, skin);
  } else if (pose === 'bend') {
    s += legTo(pantsD, nx(-.055), hipY, nx(-.062), ny(.26), nx(-.07), ny(.05), H * (REFM ? .072 : .058));
    s += foot(nx(-.07), 1, dark(shoe, .16));
    s += seg([[shX - H * .07, shY + H * .012], [nx(-.086), ny(shU - .2)], [nx(-.092), ny(shU - .34)]], shirtD, H * .046);
    s += dot([nx(-.093), ny(shU - .325)], H * .022, H * .021, skin);
  } else {
    s += legTo(pantsD, nx(-.042), hipY, nx(-.05), ny(.265), nx(-.055 - step), ny(.052), H * (REFM ? .072 : .058));
    s += foot(nx(-.055 - step), 1, dark(shoe, .16));
    if (pose === 'carry') {
      s += seg([[shX - H * .07, shY + H * .012], [nx(-.052), ny(shU - .105)], [nx(.012), ny(shU - .2)]], dark(shirt, .2), H * .046);
      s += dot([nx(.014), ny(shU - .196)], H * .022, H * .021, skin);
    } else {
      s += seg([[shX - H * .072, shY + H * .01], [nx(-.086), ny(shU - .205)], [nx(-.088 - step * .5), ny(shU - .415)]], shirtD, H * .046);
      s += dot([nx(-.089 - step * .5), ny(shU - .4)], H * .022, H * .021, skin);
    }
  }

  /* ---- 躯干 ---- */
  {
    const sw = .086, hw = .076;
    const d = 'M' + f1(shX - H * sw) + ' ' + f1(shY + H * .015)
      + 'Q' + f1(shX - H * sw * .55) + ' ' + f1(shY - H * .012) + ' ' + f1(shX - H * .03) + ' ' + f1(shY - H * .004)
      + 'L' + f1(shX + H * .03) + ' ' + f1(shY - H * .004)
      + 'Q' + f1(shX + H * sw * .55) + ' ' + f1(shY - H * .012) + ' ' + f1(shX + H * sw) + ' ' + f1(shY + H * .015)
      + 'C' + f1(shX + H * (sw + .012)) + ' ' + f1(hipY - H * .12) + ' ' + f1(gx + H * hw) + ' ' + f1(hipY - H * .07) + ' ' + f1(gx + H * hw) + ' ' + f1(hipY + H * .005)
      + 'Q' + f1(gx) + ' ' + f1(hipY + H * .028) + ' ' + f1(gx - H * hw) + ' ' + f1(hipY + H * .005)
      + 'C' + f1(gx - H * hw) + ' ' + f1(hipY - H * .07) + ' ' + f1(shX - H * (sw + .012)) + ' ' + f1(hipY - H * .12) + ' ' + f1(shX - H * sw) + ' ' + f1(shY + H * .012) + 'Z';
    s += path(d, shirt);
    /* 侧面阴影（离光的一侧） */
    s += path('M' + f1(shX - H * sw) + ' ' + f1(shY + H * .015)
      + 'C' + f1(shX - H * (sw + .012)) + ' ' + f1(hipY - H * .12) + ' ' + f1(gx - H * hw) + ' ' + f1(hipY - H * .07) + ' ' + f1(gx - H * hw) + ' ' + f1(hipY + H * .005)
      + 'L' + f1(gx - H * (hw - .016)) + ' ' + f1(hipY + H * .012)
      + 'C' + f1(gx - H * (hw - .018)) + ' ' + f1(hipY - H * .08) + ' ' + f1(shX - H * (sw - .018)) + ' ' + f1(hipY - H * .13) + ' ' + f1(shX - H * (sw - .012)) + ' ' + f1(shY + H * .02) + 'Z',
      shirtD, NS).replace('/>', ' opacity=".4"/>');
    /* 衣摆/腰线 */
    s += line([nx(-hw + .01), hipY - H * .015], [nx(hw - .012), hipY - H * .02], dark(shirt, .24), .9, null, .5);
    /* 领口 */
    s += '<path d="M' + f1(shX - H * .031) + ' ' + f1(shY - H * .002) + 'Q' + f1(shX) + ' ' + f1(shY + H * .026) + ' ' + f1(shX + H * .031) + ' ' + f1(shY - H * .002)
      + '" fill="none" stroke="' + dark(shirt, .34) + '" stroke-width="1.05" opacity=".55" stroke-linecap="round"/>';
  }

  /* ---- 脖子 ---- */
  s += path('M' + f1(shX - H * .026) + ' ' + f1(shY + H * .005) + 'L' + f1(shX - H * .026) + ' ' + f1(shY - H * .045)
    + 'Q' + f1(shX) + ' ' + f1(shY - H * .062) + ' ' + f1(shX + H * .026) + ' ' + f1(shY - H * .045)
    + 'L' + f1(shX + H * .026) + ' ' + f1(shY + H * .005) + 'Z', dark(skin, .14), NS);

  /* ---- 近腿 ---- */
  if (seated) {
    s += legTo(pants, nx(.012), hipY, nx(.20), seatY - H * .018, nx(.205), ny(.045), H * (REFM ? .072 : .06));
    s += foot(nx(.205), 1, shoe);
  } else if (pose === 'bend') {
    s += legTo(pants, nx(.012), hipY, nx(.028), ny(.26), nx(.04), ny(.05), H * (REFM ? .072 : .06));
    s += foot(nx(.04), 1, shoe);
  } else {
    s += legTo(pants, nx(.03), hipY, nx(.042), ny(.265), nx(.05 + step * .85), ny(.052), H * (REFM ? .072 : .06));
    s += foot(nx(.05 + step * .85), 1, shoe);
  }

  /* ---- 手臂 ---- */
  const arm = (col, a0, a1, a2, sleeve) => {
    let q = seg([a0, a1, a2], dark(col, .38), H * (REFM ? .072 : .058));
    q += seg([a0, a1, a2], dark(col, .06), H * .044);
    if (sleeve) {
      const dx = a2[0] - a1[0], dy = a2[1] - a1[1], L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      const c = [a2[0] - ux * H * .062, a2[1] - uy * H * .062];
      q += line([c[0] + uy * H * .024, c[1] - ux * H * .024], [c[0] - uy * H * .024, c[1] + ux * H * .024], dark(col, .2), 1.2, null, .75);
    }
    q += dot(a2, H * .023, H * .022, skin);
    return q;
  };
  let nearHand;
  if (seated) {
    const a0 = [nx(.072), shY + H * .012], a1 = [nx(.085), shY + H * .16];
    nearHand = [nx(.09), hipY + H * .04];
    s += arm(shirt, a0, a1, nearHand, true);
  } else if (pose === 'bend') {
    const a0 = [shX + H * .072, shY + H * .014], a1 = [nx(.088), ny(shU - .19)];
    nearHand = [nx(.094), ny(shU - .33)];
    s += arm(shirt, a0, a1, nearHand, true);
  } else {
    const a0 = [shX + H * .074, shY + H * .012], a1base = [nx(.086), ny(shU - .205)];
    let a1 = a1base, a2;
    if (pose === 'reach') { a1 = [nx(.094), ny(shU - .16)]; a2 = [nx(.148), ny(shU + .1)]; }
    else if (pose === 'cook') { a1 = [nx(.096), ny(shU - .115)]; a2 = [nx(.168), ny(shU - .075)]; }
    else if (pose === 'carry') { a1 = [nx(.086), ny(shU - .085)]; a2 = [nx(.118), ny(shU - .2)]; }
    else { a1 = [nx(.082), ny(shU - .205)]; a2 = [nx(.079), ny(shU - .415)]; }
    nearHand = a2;
    s += arm(shirt, a0, a1, a2, true);
  }

  /* ---- 头 ---- */
  {
    const hy = shY - H * .098;
    const hx = shX + H * (pose === 'bend' ? .012 : 0);
    const rx = H * (REFM ? .066 : .06), ry = H * (REFM ? .075 : .069);
    /* 头发后侧（先画，露在头后） */
    s += path('M' + f1(hx - rx * .95) + ' ' + f1(hy + ry * .5)
      + 'C' + f1(hx - rx * 1.24) + ' ' + f1(hy - ry * .3) + ' ' + f1(hx - rx * .95) + ' ' + f1(hy - ry * .95) + ' ' + f1(hx - rx * .3) + ' ' + f1(hy - ry * 1.02)
      + 'L' + f1(hx + rx * .3) + ' ' + f1(hy - ry * 1.02)
      + 'C' + f1(hx + rx * .95) + ' ' + f1(hy - ry * .95) + ' ' + f1(hx + rx * 1.24) + ' ' + f1(hy - ry * .3) + ' ' + f1(hx + rx * .95) + ' ' + f1(hy + ry * .5)
      + 'C' + f1(hx + rx * 1.05) + ' ' + f1(hy + ry * .18) + ' ' + f1(hx + rx * .9) + ' ' + f1(hy + ry * .1) + ' ' + f1(hx + rx * .9) + ' ' + f1(hy + ry * .1)
      + 'L' + f1(hx - rx * .9) + ' ' + f1(hy + ry * .1)
      + 'C' + f1(hx - rx * .9) + ' ' + f1(hy + ry * .1) + ' ' + f1(hx - rx * 1.05) + ' ' + f1(hy + ry * .18) + ' ' + f1(hx - rx * .95) + ' ' + f1(hy + ry * .5) + 'Z',
      hair, NS);
    /* 脸 */
    s += '<ellipse cx="' + f1(hx) + '" cy="' + f1(hy) + '" rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + skin + '" stroke="' + INK + '" stroke-width=".8" stroke-opacity=".5"/>';
    /* 前额刘海 */
    s += path('M' + f1(hx - rx * .99) + ' ' + f1(hy - ry * .12)
      + 'C' + f1(hx - rx * 1.02) + ' ' + f1(hy - ry * .85) + ' ' + f1(hx - rx * .28) + ' ' + f1(hy - ry * 1.12) + ' ' + f1(hx + rx * .42) + ' ' + f1(hy - ry * .92)
      + 'C' + f1(hx + rx * .72) + ' ' + f1(hy - ry * .78) + ' ' + f1(hx + rx * .92) + ' ' + f1(hy - ry * .5) + ' ' + f1(hx + rx * .96) + ' ' + f1(hy - ry * .1)
      + 'C' + f1(hx + rx * .6) + ' ' + f1(hy - ry * .48) + ' ' + f1(hx - rx * .2) + ' ' + f1(hy - ry * .56) + ' ' + f1(hx - rx * .6) + ' ' + f1(hy - ry * .3)
      + 'C' + f1(hx - rx * .76) + ' ' + f1(hy - ry * .2) + ' ' + f1(hx - rx * .9) + ' ' + f1(hy - ry * .12) + ' ' + f1(hx - rx * .99) + ' ' + f1(hy - ry * .12) + 'Z',
      hair, NS);
    if (op.bun) s += dot([hx - rx * 1.02, hy - ry * .82], H * .028, H * .028, hair);
    if (op.tail) s += path('M' + f1(hx - rx * .95) + ' ' + f1(hy - ry * .05)
      + 'C' + f1(hx - rx * 1.3) + ' ' + f1(hy + ry * .4) + ' ' + f1(hx - rx * 1.15) + ' ' + f1(hy + ry * .95) + ' ' + f1(hx - rx * .82) + ' ' + f1(hy + ry * 1.25)
      + 'C' + f1(hx - rx * .95) + ' ' + f1(hy + ry * .8) + ' ' + f1(hx - rx * .98) + ' ' + f1(hy + ry * .3) + ' ' + f1(hx - rx * .82) + ' ' + f1(hy + ry * .02) + 'Z', hair, NS);
    /* 耳 */
    s += '<ellipse cx="' + f1(hx + rx * .93) + '" cy="' + f1(hy + ry * .12) + '" rx="' + f1(H * .011) + '" ry="' + f1(H * .016) + '" fill="' + dark(skin, .12) + '" stroke="none"/>';
    /* 脸颊暗部 + 鼻 */
    s += path('M' + f1(hx - rx * .9) + ' ' + f1(hy - ry * .05) + 'q' + f1(-rx * .04) + ' ' + f1(ry * .42) + ' ' + f1(rx * .2) + ' ' + f1(ry * .66)
      + 'q' + f1(-rx * .26) + ' ' + f1(-ry * .2) + ' ' + f1(-rx * .2) + ' ' + f1(-ry * .66) + 'Z', dark(skin, .1), NS).replace('/>', ' opacity=".65"/>');
    s += '<path d="M' + f1(hx + rx * .38) + ' ' + f1(hy + ry * .1) + 'q' + f1(rx * .08) + ' ' + f1(ry * .09) + ' ' + f1(-rx * .05) + ' ' + f1(ry * .14)
      + '" fill="none" stroke="' + dark(skin, .32) + '" stroke-width=".7" stroke-linecap="round" opacity=".5"/>';
  }

  /* ---- 围裙 ---- */
  if (op.apron) {
    const top = shY + H * .05, bot = hipY + H * .075;
    s += path('M' + f1(nx(-.062)) + ' ' + f1(top) + 'L' + f1(nx(.062)) + ' ' + f1(top)
      + 'L' + f1(nx(.092)) + ' ' + f1(bot) + 'Q' + f1(nx(0)) + ' ' + f1(bot + H * .022) + ' ' + f1(nx(-.092)) + ' ' + f1(bot) + 'Z',
      '#eae2d1', ' stroke="' + INK + '" stroke-width=".65" stroke-opacity=".45" stroke-linejoin="round"');
    s += line([nx(-.058), shY + H * .02], [nx(-.045), top], dark('#eae2d1', .3), 1.1, null, .7);
    s += line([nx(.058), shY + H * .02], [nx(.045), top], dark('#eae2d1', .3), 1.1, null, .7);
    s += line([nx(-.066), top + H * .16], [nx(.066), top + H * .16], dark('#eae2d1', .3), 1, null, .7);
  }

  /* ---- 手拎包 ---- */
  if (op.bag && !seated) {
    const bx = nearHand[0] + H * .012, by = nearHand[1] + H * .045;
    s += '<path d="M' + f1(nearHand[0]) + ' ' + f1(nearHand[1]) + 'q' + f1(H * .014) + ' ' + f1(H * .04) + ' ' + f1(H * .004) + ' ' + f1(H * .045) + '" fill="none" stroke="#8a7051" stroke-width="1.3"/>';
    s += rpoly([[bx - H * .045, by], [bx + H * .045, by], [bx + H * .053, by + H * .1], [bx - H * .053, by + H * .1]], '#b08a62', 4);
    s += line([bx - H * .05, by + H * .012], [bx + H * .05, by + H * .012], dark('#b08a62', .28), .8, null, .5);
  }

  /* ---- 抱婴 ---- */
  if (pose === 'carry') {
    const by = ny(shU - .185);
    /* 包被 */
    s += path('M' + f1(nx(-.03)) + ' ' + f1(by + H * .055)
      + 'Q' + f1(nx(.012)) + ' ' + f1(by - H * .034) + ' ' + f1(nx(.085)) + ' ' + f1(by - H * .026)
      + 'Q' + f1(nx(.156)) + ' ' + f1(by - H * .014) + ' ' + f1(nx(.15)) + ' ' + f1(by + H * .05)
      + 'Q' + f1(nx(.075)) + ' ' + f1(by + H * .095) + ' ' + f1(nx(-.03)) + ' ' + f1(by + H * .055) + 'Z',
      '#f2e6d2', ' stroke="' + INK + '" stroke-width=".6" stroke-opacity=".45" stroke-linejoin="round"');
    s += line([nx(-.006), by + H * .046], [nx(.15), by + H * .042], dark('#f2e6d2', .25), .9, null, .55);
    s += line([nx(.03), by + H * .012], [nx(.06), by + H * .062], dark('#f2e6d2', .18), .8, null, .45);
    /* 婴儿头 */
    s += '<ellipse cx="' + f1(nx(.088)) + '" cy="' + f1(by - H * .05) + '" rx="' + f1(H * .038) + '" ry="' + f1(H * .035) + '" fill="' + skin + '" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".45"/>';
    s += '<path d="M' + f1(nx(.05)) + ' ' + f1(by - H * .054) + 'a' + f1(H * .038) + ' ' + f1(H * .035) + ' 0 0 1 ' + f1(H * .076) + ' ' + f1(H * .002)
      + 'q' + f1(-H * .018) + ' ' + f1(-H * .012) + ' ' + f1(-H * .036) + ' ' + f1(-H * .004) + 'q' + f1(-H * .024) + ' ' + f1(H * .002) + ' ' + f1(-H * .04) + ' ' + f1(H * .002) + 'Z" fill="' + hair + '"/>';
  }

  if (DBG) console.log('  person ' + pose + ' @' + Math.round(gx) + ',' + Math.round(gy0 - H) + ' h=' + Math.round(H));
  return s + '</g>';
}

/* ---------------- 动线 ---------------- */
function flow(pts, stops) {
  const P = pts.map(p => px(p[0], p[1], 80));
  const c = '#3a3226';
  let d = 'M' + f1(P[0][0]) + ' ' + f1(P[0][1]);
  const R = 34;
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], n = P[i + 1];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [n[0] - b[0], n[1] - b[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1, l2 = Math.hypot(v2[0], v2[1]) || 1;
    const r = Math.min(R, l1 / 2.2, l2 / 2.2);
    d += ' L' + f1(b[0] + v1[0] / l1 * r) + ' ' + f1(b[1] + v1[1] / l1 * r);
    d += ' Q' + f1(b[0]) + ' ' + f1(b[1]) + ' ' + f1(b[0] + v2[0] / l2 * r) + ' ' + f1(b[1] + v2[1] / l2 * r);
  }
  d += ' L' + f1(P[P.length - 1][0]) + ' ' + f1(P[P.length - 1][1]);

  let s = '<path d="' + d + '" fill="none" stroke="#fbf6ea" stroke-width="6" stroke-linecap="round" stroke-dasharray="8.5 6" opacity=".85"/>';
  s += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="8.5 6" opacity=".95"/>';
  const a = P[P.length - 2], b = P[P.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const p1 = [b[0] - Math.cos(ang) * 13, b[1] - Math.sin(ang) * 13];
  s += poly([[b[0], b[1]], [p1[0] + Math.sin(ang) * 8.5, p1[1] - Math.cos(ang) * 8.5], [p1[0] - Math.sin(ang) * 8.5, p1[1] + Math.cos(ang) * 8.5]], c, NS);
  if (stops) stops.forEach((idx, i) => {
    const p = P[idx];
    s += '<circle cx="' + f1(p[0] + 1) + '" cy="' + f1(p[1] + 2) + '" r="13" fill="#6f5d43" opacity=".18" filter="url(#sb)"/>';
    s += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="12.5" fill="#fdf9f0" stroke="' + c + '" stroke-width="1.5"/>';
    s += '<text x="' + f1(p[0]) + '" y="' + f1(p[1] + 4.4) + '" text-anchor="middle" font-size="13" font-weight="600" fill="' + c + '" font-family="Georgia,serif">' + (i + 1) + '</text>';
  });
  return s;
}

/* ---------------- 场景 ---------------- */
const SCENES = [
  {
    no: '01', title: '早高峰出门', en: 'MORNING RUSH',
    note: '起床 → 主卫洗漱 → 更衣区取衣 → 过道 → 玄关换鞋。一条线走完，全程不回头。',
    tags: ['6 个停留点', '洗漱换衣都在主卧套内', '出门前不经过客厅'],
    pts: [[1300, 7300], [1265, 6650], [1235, 5920], [1010, 5280], [975, 4400], [1105, 5280], [1330, 6360],
    [2400, 5980], [3700, 5560], [5150, 5250], [6200, 3650], [6900, 3300], [7650, 3320], [8600, 2200], [8235, 320]],
    stops: [0, 4, 6, 9, 13, 14],
    people: [
      { x: 640, y: 4380, pose: 'stand', shirt: '#c3cdbe', pants: '#5f5a52', shoe: '#494138', tail: 1, dz: 1200 },
      { x: 2450, y: 5850, pose: 'reach', shirt: '#bfcbd4', pants: '#565049', hair: '#3a2e24', shoe: '#3f3a33' },
      { x: 8330, y: 1150, pose: 'bend', shirt: '#dcbf9d', pants: '#5d564d', shoe: '#453f37', dz: 1500 },
      { x: 5150, y: 5680, pose: 'walk', shirt: '#d9c8a8', pants: '#605950', hair: '#4d3d2e', bag: 1, shoe: '#443e36' },
    ],
    props: [['bag', 8620, 760, 0], ['shoes', 8880, 1760, 90], ['runner', 2430, 8100, 0], ['slipper', 2130, 9020, 0], ['pot', 6200, 9450, 0]],
  },
  {
    no: '02', title: '做饭上菜', en: 'COOK & SERVE',
    note: '冰箱取食材 → 水槽洗切 → 灶台烹饪 → 岛台摆盘 → 转身两步上桌。开放厨房的三角动线约 3.4 m。',
    tags: ['5 个停留点', '洗—切—炒—摆—上桌', '岛台兼当传菜台'],
    pts: [[8820, 4720], [8880, 4090], [8300, 3900], [7680, 3720], [7300, 3220], [7000, 830],
    [6880, 1720], [7150, 3280], [7120, 4260], [7060, 4790]],
    stops: [1, 5, 6, 7, 9],
    people: [
      { x: 7070, y: 980, pose: 'cook', shirt: '#d8dcd3', pants: '#585349', hair: '#3f3226', apron: 1, bun: 1, shoe: '#413b33' },
      { x: 6820, y: 1900, pose: 'cook', shirt: '#c8cfc4', pants: '#4f4a43', apron: 1, shoe: '#3f3932' },
      { x: 8120, y: 4430, pose: 'reach', shirt: '#cbd6dd', pants: '#57524a', hair: '#4a3a2c', shoe: '#443e36', dz: 1600 },
      { x: 7540, y: 4300, pose: 'sit', z: 440, shirt: '#d3c1a4', pants: '#5e584f', shoe: '#453f37' },
    ],
    props: [['bag', 8480, 4600, 20], ['pot', 8880, 6100, 0]],
  },
  {
    no: '03', title: '带娃日常', en: 'BABY ROUTINE',
    note: '主卧抱出 → 过道 → 客厅地垫爬行 → 阳台座位晒太阳。室内到阳台全程无门槛、无高差。',
    tags: ['5 个停留点', '推车可直通阳台', '阳台座位朝西南采光'],
    pts: [[1300, 7650], [2600, 6850], [3700, 5560], [5150, 5450], [5900, 6320], [6320, 7200],
    [7500, 8300], [7900, 9350], [7700, 9820], [6900, 10160], [6020, 10380]],
    stops: [0, 2, 4, 6, 10],
    people: [
      { x: 2450, y: 8260, pose: 'carry', shirt: '#dbc9ae', pants: '#5f594f', hair: '#413327', tail: 1, shoe: '#443e36', dz: 2600 },
      { x: 6420, y: 7500, pose: 'sit', z: 470, shirt: '#c8d2c8', pants: '#5a554d', shoe: '#443e36' },
      { x: 5715, y: 10860, pose: 'sit', z: 470, h: 1560, shirt: '#d6cab6', pants: '#565149', hair: '#a8a19a', shoe: '#4a443c' },
      { x: 7080, y: 8100, pose: 'sit', h: 900, shirt: '#e6c9a8', pants: '#8fa3b5', skin: '#f1dcc4', hair: '#5a4632' },
    ],
    props: [['mat', 7420, 8550, 0], ['toy', 7820, 8300, 0], ['runner', 2430, 8100, 0], ['pot', 6200, 9450, 0]],
  },
  {
    no: '04', title: '洗衣晾晒', en: 'LAUNDRY LOOP',
    note: '镜头拉近到客厅—阳台这一段：抱衣篮出门 → 洗烘叠放 → 挂衣区。按实况插画重画成高俯视的局部剖切，只保留这条动线真正经过的家具，虚线不再编号。',
    tags: ['聚焦洗衣区 · 高俯视剖切', '洗—烘—挂一气呵成', '参考图风格重做'],
    pts: [[4300, 7060], [5100, 6520], [5320, 6130], [5760, 5920], [6300, 5580], [8150, 6120],
    [7300, 7000], [7900, 8600], [8420, 9400], [8720, 9880], [8830, 10300], [8960, 10700]],
    stops: [0, 3, 5, 7, 9, 11],
    people: [
      { x: 5250, y: 6900, pose: 'reach', shirt: '#d6c9b4', pants: '#5b554d', shoe: '#443e36' },
      { x: 6900, y: 6350, pose: 'carry', shirt: '#c9d3d0', pants: '#5d574e', hair: '#3f3226', shoe: '#423c34' },
      { x: 8020, y: 10760, pose: 'stand', shirt: '#dbd5c8', pants: '#55504a', bun: 1, shoe: '#443e36' },
      { x: 7600, y: 9950, pose: 'bend', shirt: '#d8c6ab', pants: '#5b554d', hair: '#453527', shoe: '#443e36' },
    ],
    props: [['basket', 6500, 6100, 10], ['slipper', 2260, 8980, 0], ['pot', 8880, 9250, 0]],
  },
  {
    no: '05', title: '晚间归家', en: 'EVENING HOME',
    note: '入户 → 玄关放包换鞋 → 餐厅 → 客厅沙发 → 阳台看夜景。回家的第一口气顺着空间松开。',
    tags: ['5 个停留点', '入户到落座 8 秒', '不穿过任何卧室'],
    pts: [[8235, 320], [8520, 1900], [8620, 3120], [8180, 5260], [7620, 6240], [7000, 7700],
    [7350, 8480], [8020, 9220], [8620, 9880], [8700, 10560]],
    stops: [0, 1, 4, 5, 8],
    people: [
      { x: 6420, y: 7380, pose: 'sit', z: 470, shirt: '#e0d6c4', pants: '#5b554d', shoe: '#443e36' },
      { x: 6420, y: 8180, pose: 'sit', z: 470, shirt: '#c4ced2', pants: '#565049', hair: '#4d3d2e', tail: 1, shoe: '#443e36' },
      { x: 8300, y: 1250, pose: 'bend', shirt: '#d4bd9e', pants: '#5a544c', hair: '#4a3a2c', shoe: '#453f37', dz: 1500 },
      { x: 8380, y: 10820, pose: 'stand', shirt: '#ccd4d0', pants: '#565049', shoe: '#443e36' },
    ],
    props: [['bag', 8780, 1420, 0], ['shoes', 8980, 1560, 90], ['runner', 2430, 8100, 0], ['pot', 6200, 9450, 0]],
  },
];

autoFit();


/* ---------------- 参考图风格：04 洗衣晾晒（聚焦局部剖切插画） ---------------- */
const RW = 1080, RH = 1000;
const FOCUS = { x0: 5300, y0: 7250, x1: 9500, y1: 11350 };
const FOCUS_V = 0.72;

function fitFocus() {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  const acc = (x, y, z) => { const [a, b] = raw(x, y, z); if (a < mnx) mnx = a; if (a > mxx) mxx = a; if (b < mny) mny = b; if (b > mxy) mxy = b; };
  const q = [[FOCUS.x0, FOCUS.y0], [FOCUS.x1, FOCUS.y0], [FOCUS.x1, FOCUS.y1], [FOCUS.x0, FOCUS.y1]];
  for (const [x, y] of q) { acc(x, y, 0); acc(x, y, 1250); }
  const PX = 120, PT = 128, PB = 128;
  const wmm = mxx - mnx, hmm = mxy - mny;
  const Sc = Math.min((RW - PX * 2) / wmm, (RH - PT - PB) / hmm);
  return [Sc, PX + ((RW - PX * 2) - wmm * Sc) / 2 - mnx * Sc, PT + ((RH - PT - PB) - hmm * Sc) / 2 - mny * Sc];
}

/* 轴对齐线段裁剪到聚焦窗口 */
function clipSeg(x0, y0, x1, y1) {
  const W = FOCUS, dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy], q = [x0 - W.x0, W.x1 - x0, y0 - W.y0, W.y1 - y0];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) { if (q[i] < 0) return null; }
    else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  if (t1 - t0 < 0.001) return null;
  return [x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1];
}

/* 参考图墙体：白立面 + 一条细深色剖切顶线（不填充顶面） */
function wallRef(seg, z1) {
  const [x0, y0, x1, y1] = seg;
  const w = Math.max(Math.abs(x1 - x0), 26), d = Math.max(Math.abs(y1 - y0), 26);
  const q = quadOf((x0 + x1) / 2, (y0 + y1) / 2, 0, w, d);
  let s = extrude(q, 0, z1, REF.wall, { noShadow: true, noTop: true, side: .05, face: REF.wall });
  const top = q.map(c => px(c[0], c[1], z1));
  for (let i = 0; i < 4; i++) s += line(top[i], top[(i + 1) % 4], REF.wallTop, 2.1, null, .92);
  return s;
}

/* 整片平涂地面（聚焦窗口的投影平行四边形） */
function floorFocus() {
  const q = [[FOCUS.x0, FOCUS.y0], [FOCUS.x1, FOCUS.y0], [FOCUS.x1, FOCUS.y1], [FOCUS.x0, FOCUS.y1]];
  let s = poly(q.map(p => { const a = px(p[0], p[1], 0); return [a[0] + 5, a[1] + 8]; }), '#9b7b58', NS).replace('/>', ' opacity=".16"/>');
  s += poly(q.map(p => px(p[0], p[1], 0)), REF.floor, ' stroke="' + REF.ink + '" stroke-width="1.3" stroke-opacity=".55" stroke-linejoin="round"');
  return s;
}

/* 参考图窗：几乎透明的玻璃 + 白框细线 */
function windowsFocus() {
  let s = '';
  for (const win of D.WINS) {
    const c = clipSeg(win[0], win[1], win[2], win[3]);
    if (!c) continue;
    if (Math.abs(c[2] - c[0]) + Math.abs(c[3] - c[1]) < 90) continue;
    const sill = Math.round((win[4] ?? .9) * 1000);
    const z0 = sill > 60 ? Math.min(sill, 860) : 0, z1 = 1160;
    const w = Math.max(Math.abs(c[2] - c[0]), 26), d = Math.max(Math.abs(c[3] - c[1]), 26);
    const q = quadOf((c[0] + c[2]) / 2, (c[1] + c[3]) / 2, 0, w, d);
    s += extrude(q, z0, z1, REF.glass, { opacity: .22, noShadow: true, noTop: true, side: .02, soft: true, face: REF.glass });
    const top = q.map(p => px(p[0], p[1], z1)), bot = q.map(p => px(p[0], p[1], z0));
    for (let i = 0; i < 4; i++) s += line(bot[i], top[i], REF.frame, 2.4, null, .95);
    for (let i = 0; i < 4; i++) s += line(bot[i], top[i], REF.ink, .8, null, .32);
    /* 竖向分格 */
    const horiz = Math.abs(c[2] - c[0]) >= Math.abs(c[3] - c[1]);
    const a0 = horiz ? c[0] : c[1], a1 = horiz ? c[2] : c[3];
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) / 1150));
    for (let i = 1; i < n; i++) {
      const a = a0 + (a1 - a0) * i / n;
      const pp = horiz ? [a, (c[1] + c[3]) / 2] : [(c[0] + c[2]) / 2, a];
      s += line(px(pp[0], pp[1], z0), px(pp[0], pp[1], z1), REF.frame, 1.9, null, .9);
      s += line(px(pp[0], pp[1], z0), px(pp[0], pp[1], z1), REF.ink, .7, null, .3);
    }
    s += line(px(c[0], c[1], z0), px(c[2], c[3], z0), REF.ink, 1.1, null, .5);
  }
  return s;
}

/* 窗内门：门板 + 开启弧 */
function doorsFocus() {
  let s = '';
  for (const d of (D.DOORS || [])) {
    const [hx0, hy0] = d.h;
    if (hx0 < FOCUS.x0 - 200 || hx0 > FOCUS.x1 + 200 || hy0 < FOCUS.y0 - 200 || hy0 > FOCUS.y1 + 200) continue;
    const L = d.len, cx = d.c[0], cy = d.c[1], ox = d.o[0], oy = d.o[1];
    const arc = []; const a0 = Math.atan2(cy, cx);
    let da = Math.atan2(oy, ox) - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    for (let i = 0; i <= 14; i++) { const a = a0 + da * i / 14; arc.push(px(hx0 + Math.cos(a) * L, hy0 + Math.sin(a) * L, 0)); }
    s += '<path d="M' + arc.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + '" fill="none" stroke="' + REF.ink + '" stroke-width=".85" stroke-dasharray="4 4" opacity=".4"/>';
    const lf = L * .3;
    s += poly([px(hx0, hy0, 0), px(hx0 + ox * lf, hy0 + oy * lf, 0), px(hx0 + ox * lf, hy0 + oy * lf, 1040), px(hx0, hy0, 1040)],
      '#f3eee2', ' stroke="' + REF.ink + '" stroke-width=".9" stroke-opacity=".55" stroke-linejoin="round"');
  }
  return s;
}

/* 聚焦窗口内的家具 */
function furnFocus() {
  const W = FOCUS, skip = { tvstand: 1, plant: 1, dpiano: 1, pianostool: 1 };
  return FURN.filter(f => !skip[f.type] && f.cx > W.x0 - 380 && f.cx < W.x1 + 380 && f.cy > W.y0 - 380 && f.cy < W.y1 + 380);
}

/* 墙面挂画 */
function wallFrame(seg, u0, u1) {
  const [x0, y0, x1, y1] = seg;
  const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const a = horiz ? x0 : y0, b = horiz ? x1 : y1;
  const pt = t => horiz ? [a + (b - a) * t, (y0 + y1) / 2] : [(x0 + x1) / 2, a + (b - a) * t];
  const A = pt(u0), B = pt(u1), C = pt(u0 + (u1 - u0) * .15), D = pt(u1 - (u1 - u0) * .15);
  const zA = 230, zB = 620;
  let s = poly([px(A[0], A[1], zA), px(B[0], B[1], zA), px(B[0], B[1], zB), px(A[0], A[1], zB)],
    '#f8f5ee', ' stroke="' + REF.ink + '" stroke-width="1" stroke-opacity=".7" stroke-linejoin="round"');
  s += poly([px(C[0], C[1], zA + 66), px(D[0], D[1], zA + 66), px(D[0], D[1], zB - 66), px(C[0], C[1], zB - 66)],
    '#ded7c6', ' stroke="' + REF.ink + '" stroke-width=".75" stroke-opacity=".4"');
  s += line(px(C[0], C[1], zB - 92), px(D[0], D[1], zA + 92), '#b9ae97', 1, null, .75);
  return s;
}

const FF = (x, y, rot) => ({ cx: x, cy: y, rot: rot || 0 });

/* 锈红单人休闲椅（参考图的点睛色） */
function loungeChairAt(x, y) {
  const f = FF(x, y, 90), col = '#b4673d';
  let s = '';
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    s += B(f, su * 290, sv * 270, 52, 52, 0, 390, dark(col, .38), { noShadow: true });
  s += B(f, 0, 60, 700, 600, 390, 440, col);
  s += rpoly(Q(f, 0, 60, 700, 600).map(c => px(c[0], c[1], 440)), light(col, .12), 34, STROKE_T);
  s += B(f, 0, -265, 700, 76, 440, 900, dark(col, .08));
  s += rpoly(Q(f, 0, -265, 700, 76).map(c => px(c[0], c[1], 900)), light(col, .06), 24, STROKE_T);
  for (const sg of [-1, 1]) {
    s += B(f, sg * 345, 45, 52, 610, 440, 620, col, { noShadow: true });
    s += B(f, sg * 345, -248, 52, 52, 440, 660, dark(col, .28), { noShadow: true });
  }
  return s;
}

/* 靠墙边柜 + 层板摆件 */
function sideBoardAt(x, y) {
  const f = FF(x, y, 0), col = '#e6dcc9';
  let s = B(f, 0, 0, 900, 420, 0, 780, col);
  s += B(f, 0, 0, 920, 440, 780, 810, dark(col, .16));
  s += line(px(...AT(f, 0, 210), 40), px(...AT(f, 0, 210), 760), dark(col, .3), 1, null, .5);
  for (const u of [-220, 220]) s += line(px(...AT(f, u, 210), 430), px(...AT(f, u, 210), 480), '#8a7a62', 3.4, null, .85);
  /* 台面碗与杯 */
  s += ell(px(...AT(f, -180, 0), 812), 90 * S * Math.SQRT2, 90 * S * Math.SQRT2 * V, '#8d7a5f', STROKE_T);
  s += B(f, 200, 0, 90, 90, 810, 900, '#f2eee4', { noShadow: true });
  return s;
}

/* 客厅吊灯 */
function pendantAt(x, y) {
  const c1 = px(x, y, 1320), c2 = px(x, y, 1180), c3 = px(x, y, 1900);
  const r1 = 62 * S * Math.SQRT2, r2 = 150 * S * Math.SQRT2;
  let s = line(c3, [c1[0], c1[1]], REF.ink, 1.5, null, .65);
  s += poly([[c1[0] - r1, c1[1]], [c1[0] + r1, c1[1]], [c2[0] + r2, c2[1]], [c2[0] - r2, c2[1]]],
    '#fbf9f4', ' stroke="' + REF.ink + '" stroke-width="1.1" stroke-opacity=".8" stroke-linejoin="round"');
  s += ell([c2[0], c2[1] + 2], r2, r2 * V, '#efe9dd', ' stroke="' + REF.ink + '" stroke-width=".9" stroke-opacity=".6"');
  return s;
}

/* 地毯上的猫 */
function catAt(x, y) {
  const c = px(x, y, 0), U = 1000 * S;
  let s = ell([c[0] + 2, c[1] + 2], U * .28, U * .1, '#8a6a48', NS).replace('/>', ' opacity=".14"/>');
  s += ell(c, U * .26, U * .11, '#fbf9f4', ' stroke="' + REF.ink + '" stroke-width="1" stroke-opacity=".7"');
  const t = [c[0] - U * .25, c[1] - U * .02];
  s += '<path d="M' + f1(t[0]) + ' ' + f1(t[1]) + 'q' + f1(-U * .16) + ' ' + f1(-U * .16) + ' ' + f1(-U * .02) + ' ' + f1(-U * .21) + '" fill="none" stroke="' + REF.ink + '" stroke-width="' + f1(U * .042) + '" stroke-linecap="round" opacity=".72"/>';
  const hd = [c[0] + U * .2, c[1] - U * .1];
  s += '<circle cx="' + f1(hd[0]) + '" cy="' + f1(hd[1]) + '" r="' + f1(U * .11) + '" fill="#fbf9f4" stroke="' + REF.ink + '" stroke-width="1" stroke-opacity=".7"/>';
  s += poly([[hd[0] - U * .095, hd[1] - U * .06], [hd[0] - U * .08, hd[1] - U * .18], [hd[0] - U * .02, hd[1] - U * .095]], '#fbf9f4', ' stroke="' + REF.ink + '" stroke-width=".9" stroke-opacity=".7"');
  s += poly([[hd[0] + U * .02, hd[1] - U * .095], [hd[0] + U * .08, hd[1] - U * .18], [hd[0] + U * .095, hd[1] - U * .06]], '#fbf9f4', ' stroke="' + REF.ink + '" stroke-width=".9" stroke-opacity=".7"');
  s += '<circle cx="' + f1(hd[0] + U * .035) + '" cy="' + f1(hd[1]) + '" r="' + f1(U * .012) + '" fill="' + REF.ink + '"/>';
  return s;
}

function booksAt(x, y) {
  const cols = ['#cdb69c', '#8e9a86', '#b4673d'];
  let s = '';
  for (let i = 0; i < 3; i++) s += B(FF(x + i * 26, y + i * 18, 18), 0, 0, 280, 190, i * 32, i * 32 + 30, cols[i], { noShadow: true });
  return s;
}

function laundryBasketAt(x, y) {
  const f = FF(x, y, 0);
  let s = cyl(f, 0, 0, 0, 430, 215, '#d8c7aa');
  s += ell(px(x, y, 430), 215 * S * Math.SQRT2, 215 * S * Math.SQRT2 * V, '#eae0cb', STROKE_T);
  ['#fbf9f4', '#b4673d', '#8e9a86'].forEach((c, i) => {
    const a = i * 2.1;
    s += ell(px(x + Math.cos(a) * 95, y + Math.sin(a) * 95, 452), 78 * S * Math.SQRT2, 78 * S * Math.SQRT2 * V,
      c, ' stroke="' + REF.ink + '" stroke-width=".75" stroke-opacity=".4"');
  });
  return s;
}

function towelsAt(x, y) {
  const f = FF(x + 240, y, 270);
  let s = '';
  ['#fbf9f4', '#dfe6dc', '#eae0cb'].forEach((c, i) => { s += B(f, 0, 0, 320, 230, 470 + i * 36, 470 + i * 36 + 32, c, { noShadow: true }); });
  return s;
}

/* 单线虚线动线：无白底、无编号、无停留点 */
function flowRef(pts) {
  const P = pts.map(p => px(p[0], p[1], 50));
  const R = 26;
  let d = 'M' + f1(P[0][0]) + ' ' + f1(P[0][1]);
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], n = P[i + 1];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [n[0] - b[0], n[1] - b[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1, l2 = Math.hypot(v2[0], v2[1]) || 1;
    const r = Math.min(R, l1 / 2.2, l2 / 2.2);
    d += ' L' + f1(b[0] + v1[0] / l1 * r) + ' ' + f1(b[1] + v1[1] / l1 * r);
    d += ' Q' + f1(b[0]) + ' ' + f1(b[1]) + ' ' + f1(b[0] + v2[0] / l2 * r) + ' ' + f1(b[1] + v2[1] / l2 * r);
  }
  d += ' L' + f1(P[P.length - 1][0]) + ' ' + f1(P[P.length - 1][1]);
  let s = '<path d="' + d + '" fill="none" stroke="#4a4033" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="8 7" opacity=".95"/>';
  const a = P[P.length - 2], b = P[P.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const p1 = [b[0] - Math.cos(ang) * 10, b[1] - Math.sin(ang) * 10];
  s += poly([[b[0], b[1]], [p1[0] + Math.sin(ang) * 5.6, p1[1] - Math.cos(ang) * 5.6], [p1[0] - Math.sin(ang) * 5.6, p1[1] + Math.cos(ang) * 5.6]], REF.ink, NS);
  return s;
}

function refMinimap(x0, y0) {
  const ink = REF.ink;
  const P = (u, v) => [x0 + (u - v) * 20, y0 + (u + v) * 10];
  const cell = (a, b, c, d, fill) => '<polygon points="' + [P(a, b), P(c, b), P(c, d), P(a, d)].map(q => f1(q[0]) + ',' + f1(q[1])).join(' ') + '" fill="' + fill + '" stroke="' + ink + '" stroke-width="1" stroke-linejoin="round"/>';
  let s = '<g opacity=".85">';
  s += cell(0, 0, 3, 2, '#fbf9f4');
  s += cell(0, 1, 1, 2, REF.floor);
  for (let i = 1; i < 3; i++) s += line(P(i, 0), P(i, 2), ink, .75, null, .4);
  s += line(P(0, 1), P(3, 1), ink, .75, null, .4);
  [[0, 0], [3, 0], [0, 2], [3, 2], [1, 1]].forEach(([u, v]) => { const q = P(u, v); s += line(q, [q[0], q[1] - 14], ink, 1, null, .75); });
  s += line([P(0, 0)[0], P(0, 0)[1] - 14], [P(3, 0)[0], P(3, 0)[1] - 14], ink, 1, null, .75);
  s += line([P(0, 0)[0], P(0, 0)[1] - 14], [P(0, 2)[0], P(0, 2)[1] - 14], ink, 1, null, .75);
  s += '</g>';
  return s;
}

function refUI(no) {
  const ink = REF.ink;
  let s = '';
  /* 左上「实况」胶囊 */
  s += '<rect x="36" y="30" width="90" height="30" rx="15" fill="#e9e4d8" stroke="' + ink + '" stroke-width="1" stroke-opacity=".42"/>';
  s += '<circle cx="53" cy="45" r="6.6" fill="none" stroke="' + ink + '" stroke-width="1.1"/>';
  s += '<path d="M49.6 45l2.5 2.5 4.3-5.1" fill="none" stroke="' + ink + '" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>';
  s += '<text x="66" y="49.4" font-size="12.5" fill="' + ink + '">实况</text>';
  /* 右上序号 */
  s += '<text x="' + (RW - 36) + '" y="50" text-anchor="end" font-size="13.5" fill="' + ink + '" letter-spacing="2" font-family="Georgia,serif">' + no + ' / 05</text>';

  /* 左下：色块 + 图标 + 动线样本 */
  const ly = RH - 168;
  ['#eae0d0', '#c29874', '#5d6354', '#2e2b26'].forEach((c, i) => {
    s += '<rect x="36" y="' + (ly + i * 22) + '" width="14" height="14" rx="2.5" fill="' + c + '" stroke="' + ink + '" stroke-width=".9" stroke-opacity=".45"/>';
  });
  const ix = 64;
  /* 人 */
  s += '<circle cx="' + ix + '" cy="' + (ly + 3.4) + '" r="3" fill="none" stroke="' + ink + '" stroke-width="1.05"/>';
  s += '<path d="M' + (ix - 3.6) + ' ' + (ly + 19) + ' L' + (ix - 3) + ' ' + (ly + 8) + ' L' + (ix + 3) + ' ' + (ly + 8) + ' L' + (ix + 3.6) + ' ' + (ly + 19) + ' Z" fill="' + ink + '" opacity=".85"/>';
  /* 植物 */
  s += '<path d="M' + (ix - 4) + ' ' + (ly + 40) + ' L' + (ix + 4) + ' ' + (ly + 40) + ' L' + (ix + 3) + ' ' + (ly + 44) + ' L' + (ix - 3) + ' ' + (ly + 44) + ' Z" fill="' + ink + '" opacity=".8"/>';
  s += '<path d="M' + ix + ' ' + (ly + 40) + ' C' + (ix - 7) + ' ' + (ly + 35) + ' ' + (ix - 6) + ' ' + (ly + 29) + ' ' + ix + ' ' + (ly + 30) + ' C' + (ix + 6) + ' ' + (ly + 29) + ' ' + (ix + 7) + ' ' + (ly + 35) + ' ' + ix + ' ' + (ly + 40) + 'Z" fill="none" stroke="' + ink + '" stroke-width="1.05"/>';
  /* 座椅 */
  s += '<path d="M' + (ix - 6) + ' ' + (ly + 55) + ' L' + (ix + 6) + ' ' + (ly + 55) + ' L' + (ix + 6) + ' ' + (ly + 64) + ' L' + (ix - 6) + ' ' + (ly + 64) + 'Z" fill="none" stroke="' + ink + '" stroke-width="1.05"/>';
  s += '<path d="M' + (ix - 6) + ' ' + (ly + 55) + ' L' + (ix - 6) + ' ' + (ly + 49) + '" stroke="' + ink + '" stroke-width="1.05"/>';
  s += '<line x1="' + (ix + 12) + '" y1="' + (ly + 2) + '" x2="' + (ix + 12) + '" y2="' + (ly + 64) + '" stroke="' + ink + '" stroke-width=".8" opacity=".22"/>';

  const by = RH - 56;
  s += '<line x1="36" y1="' + by + '" x2="108" y2="' + by + '" stroke="' + ink + '" stroke-width="1.6" stroke-dasharray="5 5" opacity=".85"/>';
  s += '<path d="M108 ' + (by - 6) + 'L116 ' + by + 'L108 ' + (by + 6) + 'Z" fill="' + ink + '"/>';
  s += '<text x="126" y="' + (by + 4) + '" font-size="11" fill="' + ink + '" opacity=".8">生活动线</text>';

  s += refMinimap(RW - 150, RH - 128);
  return s;
}

function refSceneSVG(sc) {
  const V0 = V, S0 = S, OX0 = OX, OY0 = OY;
  V = FOCUS_V;
  const [Sc, OXc, OYc] = fitFocus();
  S = Sc; OX = OXc; OY = OYc;
  setRef(true);

  let s = '<svg viewBox="0 0 ' + RW + ' ' + RH + '" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="\'Noto Sans SC\',\'PingFang SC\',\'Microsoft YaHei\',sans-serif">';
  s += defs();
  s += '<rect width="' + RW + '" height="' + RH + '" fill="' + REF.paper + '"/>';
  s += floorFocus();

  const items = [];
  /* 真实内墙（裁到窗口内） */
  D.WALLS.forEach(w => {
    const c = clipSeg(w[0], w[1], w[2], w[3]);
    if (!c) return;
    const len = Math.abs(c[2] - c[0]) + Math.abs(c[3] - c[1]);
    if (len < 260) return;
    items.push({ d: (c[0] + c[1] + c[2] + c[3]) / 2, s: wallRef(c, 900) });
  });
  /* 窗口四边的剖切墙 */
  const T = 120;
  const edges = [
    [FOCUS.x0, FOCUS.y0, FOCUS.x1, FOCUS.y0, 760],
    [FOCUS.x0, FOCUS.y0, FOCUS.x0, FOCUS.y1, 760],
    [FOCUS.x1, FOCUS.y0, FOCUS.x1, FOCUS.y1, 330],
    [FOCUS.x0, FOCUS.y1, FOCUS.x1, FOCUS.y1, 330]
  ];
  for (const e of edges) {
    const horiz = Math.abs(e[2] - e[0]) >= Math.abs(e[3] - e[1]);
    const seg = horiz ? [e[0], e[1] - T / 2, e[2], e[3] + T / 2] : [e[0] - T / 2, e[1], e[2] + T / 2, e[3]];
    items.push({ d: (e[0] + e[1] + e[2] + e[3]) / 2 + (horiz ? 4000 : 4100), s: wallRef(seg, e[4]) });
  }
  /* 边界墙上的门洞与挂画（参考图的墙面细节） */
  const nw = [FOCUS.x0, FOCUS.y0, FOCUS.x1, FOCUS.y0];
  items.push({ d: 2e7, s: wallFrame(nw, .12, .19) + wallFrame(nw, .76, .83) });
  items.push({ d: 2e7 + 1, s: poly([
    px(7000, FOCUS.y0, 0), px(7920, FOCUS.y0, 0),
    px(7920, FOCUS.y0, 700), px(7000, FOCUS.y0, 700)
  ], '#e9dcc4', ' stroke="' + REF.ink + '" stroke-width="1.1" stroke-opacity=".65" stroke-linejoin="round"')
    + line(px(7000, FOCUS.y0, 700), px(7920, FOCUS.y0, 700), '#c9b391', 2, null, .8)
    + line(px(7460, FOCUS.y0, 0), px(7460, FOCUS.y0, 690), '#c9b391', 1, null, .45) });

  items.push({ d: -9e5, s: doorsFocus() });
  items.push({ d: -8.9e5, s: windowsFocus() });

  for (const f of furnFocus()) {
    if (f.type === 'rug') { items.push({ d: -1e6, s: furnItem(f).s }); continue; }
    items.push(furnItem(f));
  }

  /* 洗衣相关的小物 */
  /* 示意陈设：锈红单人椅 / 边柜 / 吊灯 */
  items.push({ d: 6650 + 8800, s: loungeChairAt(6650, 8800) });
  items.push({ d: 8900 + 8580, s: sideBoardAt(8900, 8580) });
  items.push({ d: 3e7, s: pendantAt(7650, 8550) });
  items.push({ d: 8600 + 9600, s: laundryBasketAt(8600, 9600) });
  items.push({ d: 6000 + 10280, s: towelsAt(6000, 10280) });
  items.push({ d: 7300 + 8200, s: catAt(7300, 8200) });
  items.push({ d: 6200 + 7900, s: booksAt(6200, 7900) });
  items.push({ d: 9250 + 11150, s: prop('pot', 9250, 11150, 0) });
  items.push({ d: 7100 + 9100, s: prop('slipper', 7100, 9100, 20) });

  const people = [
    { x: 6000, y: 8800, pose: 'walk', shirt: '#fbf9f4', pants: '#3d372f', hair: '#2f2a24', shoe: '#3d372f' },
    { x: 8200, y: 8600, pose: 'carry', shirt: '#fbf9f4', pants: '#3d372f', hair: '#2f2a24', shoe: '#3d372f' },
    { x: 5750, y: 10370, pose: 'sit', z: 470, h: 1560, shirt: '#fbf9f4', pants: '#3d372f', hair: '#9a9188', shoe: '#3d372f' },
    { x: 8800, y: 10600, pose: 'reach', shirt: '#fbf9f4', pants: '#3d372f', hair: '#2f2a24', shoe: '#3d372f' }
  ];
  for (const pp of people) items.push({ d: 4e7 + pp.x + pp.y, s: person(pp.x, pp.y, pp) });

  items.sort((a, b) => a.d - b.d);
  for (const it of items) s += it.s;

  const pts = [[5880, 8520], [6420, 8820], [7000, 9200], [7580, 9580], [8060, 9960], [8380, 10280], [8520, 10580], [8680, 10860], [8820, 11100]];
  s += flowRef(pts);
  s += refUI(sc.no);
  s += '</svg>';

  setRef(false);
  V = V0; S = S0; OX = OX0; OY = OY0;
  return s;
}

/* ---------------- 组装 ---------------- */
function roomLabels() {
  let s = '';
  for (const r of D.ROOMS) {
    if (!r.at) continue;
    const [x, y] = px(r.at[0], r.at[1], 10);
    s += '<text x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="middle" font-size="11.5" fill="' + INK2 + '" opacity=".5" font-family="Georgia,\'Noto Sans SC\',serif" letter-spacing="3">' + r.name + '</text>';
  }
  return s;
}

function sceneSVG(sc) {
  let s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="\'Noto Sans SC\',\'PingFang SC\',\'Microsoft YaHei\',sans-serif">';
  s += defs();
  s += '<rect width="' + VW + '" height="' + VH + '" fill="url(#paper)"/>';
  s += '<text x="' + PAD_X + '" y="42" font-size="13" fill="' + INK2 + '" letter-spacing="3.6" font-family="Georgia,serif">SCENARIO ' + sc.no + '</text>';
  s += '<text x="' + PAD_X + '" y="84" font-size="31" fill="' + INK + '" font-weight="600" letter-spacing="1">' + sc.title + '</text>';
  s += '<text x="' + (PAD_X + 198) + '" y="82" font-size="15" fill="' + INK2 + '" letter-spacing="2.2" font-family="Georgia,serif">' + sc.en + '</text>';
  s += '<line x1="' + PAD_X + '" y1="100" x2="' + (PAD_X + 280) + '" y2="100" stroke="' + INK + '" stroke-width="1" opacity=".28"/>';

  s += floors();
  s += roomLabels();

  const items = [];
  for (const w of walls()) {
    const cxw = (w.x0 + w.x1) / 2, cyw = (w.y0 + w.y1) / 2;
    const ww = Math.abs(w.x1 - w.x0), wd = Math.abs(w.y1 - w.y0);
    const body = extrude(quadOf(cxw, cyw, 0, ww, wd), w.z0, w.z1, w.col, { top: w.top, side: .19, face: w.face });
    /* 踢脚线：墙脚 86mm 略深，压一道细线 */
    const skirt = extrude(quadOf(cxw, cyw, 0, Math.max(ww - 26, 10), Math.max(wd - 26, 10)), 0, 86, dark(w.base, .3), { noShadow: true, noTop: true, side: .08 });
    items.push({ d: (w.x0 + w.x1 + w.y0 + w.y1) / 2, s: body + skirt });
  }
  for (const g of windows()) {
    items.push({
      d: (g.x0 + g.x1 + g.y0 + g.y1) / 2 + 6,
      s: extrude(quadOf((g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, 0, Math.abs(g.x1 - g.x0), Math.abs(g.y1 - g.y0)), g.z0, g.z1, g.col, { opacity: g.glass ? .22 : 0, side: .03, soft: g.glass, face: g.glass ? null : 'url(#wallFace)', top: g.glass ? '#f2f9fb' : undefined })
        + (g.glass ? glassBars(g) : '')
    });
  }
  items.push({ d: -9e5, k: 'doors', s: doors() });
  for (const f of FURN) {
    if (f.type === 'rug') { items.push({ d: -1e6, k: 'rug', s: furnItem(f).s }); continue; }
    items.push(Object.assign(furnItem(f), { k: f.type + '@' + Math.round(f.cx) + ',' + Math.round(f.cy) }));
  }
  for (const pr of (sc.props || [])) items.push({ d: pr[1] + pr[2], s: prop(pr[0], pr[1], pr[2], pr[3]) });
  /* 人物按深度插入同一序列：站在柜子后会被挡住，坐在家具上则整体靠前 */
  for (const pp of sc.people) {
    const dz = pp.dz !== undefined ? pp.dz : (pp.z ? 900 : 60);
    items.push({ d: pp.x + pp.y + dz, s: person(pp.x, pp.y, pp) });
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) s += (DBG && it.k ? '<!--' + it.k + '-->' : '') + it.s;
  s += flow(sc.pts, sc.stops);
  s += '<rect width="' + VW + '" height="' + VH + '" filter="url(#grain)" opacity=".55" style="mix-blend-mode:multiply"/>';
  s += '<rect width="' + VW + '" height="' + VH + '" fill="url(#vig)"/>';

  return s + '</svg>';
}

const cards = SCENES.map(sc => {
  const tags = sc.tags.map(t => '<span>' + t + '</span>').join('');
  return '<figure class="card">' + (sc.no === '04' ? refSceneSVG(sc) : sceneSVG(sc)) +
    '<figcaption><p class="note">' + sc.note + '</p><div class="tags">' + tags + '</div></figcaption></figure>';
}).join('\n');

const out = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>112㎡ 三居 · 五个生活动线</title>
<style>
  :root{ --bg:#f7f3ea; --ink:#3d372d; --ink2:#6b6153; --card:#fffdf8; --line:#e2d9c8; }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);
    font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  .wrap{max-width:1460px;margin:0 auto;padding:54px 30px 70px}
  header{border-bottom:1px solid var(--line);padding-bottom:26px;margin-bottom:30px}
  .kicker{font:600 12.5px/1 Georgia,serif;letter-spacing:.32em;color:var(--ink2)}
  h1{font-size:38px;line-height:1.26;margin:15px 0 12px;letter-spacing:.01em;font-weight:600}
  header p{margin:0;max-width:790px;color:var(--ink2);font-size:16px;line-height:1.8}
  .meta{display:flex;gap:44px;flex-wrap:wrap;margin-top:24px}
  .meta div{font-size:13px;color:var(--ink2)}
  .meta b{display:block;font-size:21px;color:var(--ink);font-weight:600;margin-top:5px}
  .card{margin:0 0 24px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px;
    box-shadow:0 1px 0 #fff inset,0 14px 34px -26px rgba(61,55,45,.55)}
  .card svg{display:block;border-radius:9px}
  figcaption{display:flex;justify-content:space-between;align-items:baseline;gap:24px;flex-wrap:wrap;
    padding:12px 16px 10px;border-top:1px solid var(--line);margin-top:2px}
  .note{margin:0;color:var(--ink2);font-size:14.5px;line-height:1.7;max-width:900px}
  .tags{display:flex;gap:8px;flex-wrap:wrap}
  .tags span{font-size:12.5px;color:#5f5646;background:#f2ecdf;border:1px solid #e4dac7;
    border-radius:99px;padding:4px 11px;white-space:nowrap}
  .legend{display:flex;gap:24px;align-items:center;flex-wrap:wrap;margin-top:22px;padding-top:17px;
    border-top:1px dashed var(--line);font-size:13px;color:var(--ink2)}
  .legend i{display:inline-block;width:15px;height:15px;border-radius:3px;border:1px solid #d8cebb;
    margin-right:7px;vertical-align:-3px}
  .legend .arrow{position:relative;padding-left:38px}
  .legend .arrow::before{content:"";position:absolute;left:0;top:7px;width:27px;border-top:2px dashed #3a3226}
  .legend em{width:17px;height:17px;border-radius:50%;background:#fdf9f0;border:1.4px solid #3a3226;
    display:inline-grid;place-items:center;font-size:10.5px;font-weight:600;font-style:normal;
    color:#3a3226;margin-right:6px;vertical-align:-3px}
  footer{margin-top:38px;padding-top:20px;border-top:1px solid var(--line);color:var(--ink2);font-size:13px;line-height:1.95}
  code{background:#efe7d9;padding:1px 6px;border-radius:5px;font-size:12.5px}
  @media (max-width:760px){ .wrap{padding:30px 12px 50px} h1{font-size:26px} .card{padding:3px} figcaption{padding:10px 8px} }
  @media print{ body{background:#fff} .card{break-inside:avoid;box-shadow:none} .wrap{max-width:none;padding:0} }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="kicker">CIRCULATION STUDY · 112 M² · 3 BED</div>
    <h1>五个场景，五条生活动线</h1>
    <p>按现有户型与家具布置 1:1 还原的剖切轴测图。虚线是同一条连续路径，编号是路径上的关键停留点 —— 要检查的不是"走得到"，而是每一步是否绕、是否折返、是否要跨过什么东西。</p>
    <div class="meta">
      <div>建筑面积<b>112 ㎡</b></div>
      <div>户型<b>三室两厅两卫</b></div>
      <div>居住<b>新婚夫妻 + 老人偶尔同住带娃</b></div>
      <div>层高<b>2.8 m</b></div>
    </div>
    <div class="legend">
      <span><i style="background:#e8e1d2"></i>地砖</span>
      <span><i style="background:#d9bc95"></i>木地板</span>
      <span><i style="background:#e9ddc6"></i>剖切墙体</span>
      <span><i style="background:#d9c7ab"></i>布艺</span>
      <span><i style="background:#dbeef3"></i>玻璃</span>
      <span class="arrow">生活动线</span>
      <span><em>1</em>关键停留点</span>
    </div>
  </header>
  ${cards}
  <footer>
    图由项目内 <code>index.html</code> 的墙体、门窗、家具坐标程序化生成（dimetric 轴测投影，墙体按 1.2 m 剖切），与 3D 版户型完全一致，改布局后重新运行 <code>build-flows.js</code> 即可。
  </footer>
</div>
</body>
</html>`;

fs.writeFileSync(DIR + '/flows.html', out, 'utf8');
console.log('写出 flows.html', (out.length / 1024).toFixed(1) + ' KB');

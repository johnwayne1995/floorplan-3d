'use strict';
/* 生成「生活动线」图解：2:1 等测剖切风格，复用 index.html 的真实户型与家具数据 */
const fs = require('fs');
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

/* ---------------- 投影（2:1 dimetric） ---------------- */
const VW = 1760, VH = 920, PAD_T = 116, PAD_B = 26, PAD_X = 46;
const K = 1, V = 0.36;
let S = 0.092, OX = 0, OY = 0;
const raw = (x, y, z) => [(x - y) * K, (x + y) * V - (z || 0)];
const px = (x, y, z) => { const r = raw(x, y, z); return [r[0] * S + OX, r[1] * S + OY]; };
const f1 = n => Math.round(n * 10) / 10;

/* ---------------- 颜色 ---------------- */
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
const light = (c, t) => mix(c, '#fffdf6', t);
const dark = (c, t) => mix(c, '#463827', t);

const INK = '#3b352c', INK2 = '#776c5c';
const STROKE = ' stroke="' + INK + '" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".85"';
const STROKE_SOFT = ' stroke="' + INK + '" stroke-width=".8" stroke-linejoin="round" stroke-opacity=".22"';
const poly = (pts, fill, st) => '<polygon points="' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" fill="' + fill + '"' + (st === undefined ? STROKE : (st || ' stroke="none"')) + '/>';
const line = (a, b, col, w, dash) => '<line x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '" stroke="' + (col || INK) + '" stroke-width="' + (w || .8) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' stroke-linecap="round"/>';

/* 四边形挤出体：只画朝向观察者的两面（+u 侧 / +v 侧）+ 顶面 */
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
  if (!o.noShadow) {
    const sh = corners.map(c => { const p = px(c[0], c[1], z0); return [p[0] + 4.5, p[1] + 5]; });
    s += '<polygon points="' + sh.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" fill="#8b7c62" opacity="' + (o.soft ? .07 : .15) + '" stroke="none"/>';
  }
  const st = o.soft ? STROKE_SOFT : undefined;
  for (const f2 of faces) s += poly(f2.pts, f2.i === 1 ? dark(col, o.side || .1) : col, st);
  s += poly(corners.map(c => px(c[0], c[1], z1)), o.top || light(col, .2), st);
  if (o.opacity) s = '<g opacity="' + o.opacity + '">' + s + '</g>';
  return s;
}

const quadOf = (cx, cy, rot, w, d) => {
  const r = rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), hw = w / 2, hd = d / 2;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [cx + u * co - v * si, cy + u * si + v * co]);
};

/* ---------------- 自动缩放 / 居中 ---------------- */
function autoFit() {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  const acc = (x, y, z) => { const [a, b] = raw(x, y, z); if (a < mnx) mnx = a; if (a > mxx) mxx = a; if (b < mny) mny = b; if (b > mxy) mxy = b; };
  for (const w of D.WALLS) { acc(w[0], w[1], 0); acc(w[2], w[3], 0); acc(w[0], w[1], 1200); acc(w[2], w[3], 1200); }
  for (const r of D.ROOMS) for (const p of r.poly) acc(p[0], p[1], 0);
  let hMin = 0, hMax = 0;
  for (const sc of SCENES) for (const p of sc.people) { acc(p.x, p.y, 0); acc(p.x, p.y, 1680 + (p.z || 0)); }
  const wmm = mxx - mnx, hmm = mxy - mny;
  S = Math.min((VW - PAD_X * 2) / wmm, (VH - PAD_T - PAD_B) / hmm);
  OX = PAD_X + ((VW - PAD_X * 2) - wmm * S) / 2 - mnx * S;
  OY = PAD_T + ((VH - PAD_T - PAD_B) - hmm * S) / 2 - mny * S;
  console.log('内容 ' + Math.round(wmm * S) + '×' + Math.round(hmm * S) + 'px  scale ' + S.toFixed(4));
}

/* ---------------- 地面 ---------------- */
const FLOOR = { wood: '#d7ba92', tile800: '#e7dfcb', tile600: '#e1d8c5', antislip: '#dad4c5' };
function floors() {
  let s = '';
  for (const r of D.ROOMS) s += '<polygon points="' + r.poly.map(p => { const q = px(p[0], p[1], 0); return f1(q[0]) + ',' + f1(q[1] + 13); }).join(' ') + '" fill="#c9bda6" opacity=".28" stroke="none"/>';
  for (const r of D.ROOMS) s += poly(r.poly.map(p => px(p[0], p[1], 0)), FLOOR[r.mat] || '#e3ddd0', ' stroke="none"');
  for (const r of D.ROOMS) s += '<polygon points="' + r.poly.map(p => { const q = px(p[0], p[1], 0); return f1(q[0]) + ',' + f1(q[1]); }).join(' ') + '" fill="none" stroke="' + INK + '" stroke-opacity=".22" stroke-width=".9" vector-effect="non-scaling-stroke"/>';
  return s;
}

/* ---------------- 墙体 + 窗 ---------------- */
const WALL_H = 1200, NEAR_H = 320;
/* 观察者在东南方：南侧靠右、东侧的外墙按剖切处理，只留 300 台沿 */
const isNear = (x0, y0, x1, y1) => {
  const cx = (x0 + x1) / 2, mx = Math.max(y0, y1);
  return (mx >= 9300 && cx >= 4000) || (cx >= 8900 && mx >= 3000);
};
const WALL_COL = { b: '#f0e8d8', e: '#f6f0e4', n: '#f6f1e6', low: '#f1eade' };
function walls() {
  const arr = [];
  for (const w of D.WALLS) {
    const [x0, y0, x1, y1, type] = w;
    const near = isNear(x0, y0, x1, y1);
    arr.push({ x0, y0, x1, y1, z0: 0, z1: near ? NEAR_H : WALL_H, near,
      col: near ? light(WALL_COL[type] || '#efe8da', .04) : (WALL_COL[type] || '#efe8da') });
  }
  return arr;
}
function windows() {
  const arr = [];
  for (const win of D.WINS) {
    const [x0, y0, x1, y1] = win;
    const sill = Math.round((win[4] ?? .9) * 1000);
    if (sill >= WALL_H - 40) continue;                       // 高窗在剖切面以上，不画
    if (isNear(x0, y0, x1, y1)) {                             // 近侧窗：随剖切只留台沿
      arr.push({ x0, y0, x1, y1, z0: 0, z1: Math.min(Math.max(sill, 240), 300), col: WALL_COL.e });
      continue;
    }
    if (sill > 60) arr.push({ x0, y0, x1, y1, z0: 0, z1: sill, col: WALL_COL.e });
    arr.push({ x0, y0, x1, y1, z0: Math.max(sill, 0), z1: WALL_H, col: '#dbeef3', glass: true });
  }
  return arr;
}
function glassBars(win) {
  const { x0, y0, x1, y1, z0, z1 } = win;
  const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const a0 = horiz ? x0 : y0, a1 = horiz ? x1 : y1;
  const n = Math.max(1, Math.round((a1 - a0) / 1000));
  let s = '';
  for (let i = 1; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const p = horiz ? [a, (y0 + y1) / 2] : [(x0 + x1) / 2, a];
    s += line(px(p[0], p[1], z0), px(p[0], p[1], z1), '#9fb9c4', .9);
  }
  s += line(px(...(horiz ? [(x0 + x1) / 2, (y0 + y1) / 2] : [(x0 + x1) / 2, (y0 + y1) / 2]), z1), px(...(horiz ? [(x0 + x1) / 2, (y0 + y1) / 2] : [(x0 + x1) / 2, (y0 + y1) / 2]), z1), '#9fb9c4', .9);
  return s;
}

/* ---------------- 家具 ---------------- */
const FH = {
  bed: 470, sofa: 800, armchair: 760, chair: 880, pianostool: 470, officechair: 880,
  table: 750, roundtable: 750, coffeetable: 400, sidetable: 500, nightstand: 500,
  desk: 750, standdesk: 750, wardrobe: 2150, opencloset: 1950, dresser: 760,
  bookshelf: 1780, cabinet: 850, shoecab: 1100, tvstand: 420, winecab: 1900,
  counter: 900, island: 900, ksink: 900, stove: 900, fridge: 1820,
  washtower: 1750, washer: 850, dryer: 850, toilet: 760, vanity: 850,
  shower: 1900, bathtub: 560, rug: 18, plant: 1250, aquarium: 850, pegboard: 1800,
  bayseat: 470, baycushion: 200, hangrail: 1700, hamper: 520, wallcab: 700,
  mugshelf: 700, coffeemaker: 340, dpiano: 780, piano: 1150, tv: 700, floorlamp: 1550,
  aircon: 1800, acwall: 300, purifier: 600, ovencol: 1800, dishwasher: 850,
  treadmill: 1300, bench: 450, barstool: 750, crib: 900, beanbag: 700, waterheater: 500,
};
const FC = {
  bed: '#d9ccb6', sofa: '#c6c6ba', armchair: '#c9b6a0', chair: '#cdc0ac', pianostool: '#6f6659',
  table: '#c8a57d', roundtable: '#c8a57d', coffeetable: '#cbae88', sidetable: '#cdaf8a',
  nightstand: '#c9ac86', desk: '#c9a982', standdesk: '#c7aa87', officechair: '#8e8476',
  wardrobe: '#e0d3bc', opencloset: '#e1d4be', dresser: '#d7ba99', bookshelf: '#cfb28b',
  cabinet: '#e2d6c0', shoecab: '#eadecc', tvstand: '#d2b992', winecab: '#9c8062',
  counter: '#ede7db', island: '#ede7db', ksink: '#dfe5e8', stove: '#dad6ce',
  fridge: '#eae8e2', washtower: '#e4e8e6', washer: '#e4e8e6', dryer: '#e4e8e6',
  toilet: '#f6f4ee', vanity: '#f0ede5', shower: '#cfe0e6', bathtub: '#f0f4f5',
  rug: '#e0d3be', plant: '#a9c39b', aquarium: '#cfe0e4', pegboard: '#d4b691',
  bayseat: '#dccfba', baycushion: '#e9decf', hangrail: '#dbc5a5', hamper: '#dac9aa',
  wallcab: '#e6dac6', mugshelf: '#e4d1b6', coffeemaker: '#8f8c86', dpiano: '#615e59',
  piano: '#55524d', tv: '#4c4943', floorlamp: '#716859', aircon: '#f4f2ec', acwall: '#f4f2ec',
  purifier: '#f3f1eb', treadmill: '#4c4943', crib: '#ede2cd', beanbag: '#ddba90',
  waterheater: '#f5f3ed', barstool: '#7c6e5c', bench: '#d7bb98', ovencol: '#e5d9c5', dishwasher: '#d9d7cf',
};
function furnItem(f) {
  const ex = f.ex || {};
  const corners = quadOf(f.cx, f.cy, f.rot, f.w, f.d);
  const h = (f.type === 'wardrobe' && ex.h) ? ex.h * 1000 : (FH[f.type] ?? 700);
  const z0 = ex.y0 ? ex.y0 * 1000 : 0;
  const col = FC[f.type] || '#ded3c1';
  const glass = f.type === 'aquarium' || f.type === 'shower';
  let s = extrude(corners, z0, z0 + h, col, { opacity: glass ? .62 : 0, side: .05, soft: glass });
  if (f.type === 'bed') {
    const r = f.rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
    const at = (u, v) => [f.cx + u * co - v * si, f.cy + u * si + v * co];
    const qz = at(0, f.d * .12);
    s += extrude(quadOf(qz[0], qz[1], f.rot, f.w * .94, f.d * .62), z0 + h, z0 + h + 105, light(col, .18));
    const hb = at(0, -(f.d / 2 - 34));
    s += extrude(quadOf(hb[0], hb[1], f.rot, f.w, 68), 0, 1020, dark(col, .12));
    const np = f.w >= 1500 ? 2 : 1;
    for (let i = 0; i < np; i++) {
      const u = np === 1 ? 0 : (i ? 1 : -1) * f.w * .22;
      const pc = at(u, -(f.d / 2 - 390));
      s += extrude(quadOf(pc[0], pc[1], f.rot, np === 1 ? f.w * .52 : f.w * .36, 420), z0 + h + 105, z0 + h + 205, '#fdfbf5');
    }
  }
  if (f.type === 'sofa' || f.type === 'armchair') {
    const r = f.rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
    const at = (u, v) => [f.cx + u * co - v * si, f.cy + u * si + v * co];
    const bc = at(0, -(f.d / 2 - 95));
    s += extrude(quadOf(bc[0], bc[1], f.rot, f.w, 190), 400, 820, light(col, .08));
    const aw = Math.min(160, f.w * .1);
    for (const sg of [-1, 1]) {
      const ac = at(sg * (f.w / 2 - aw / 2), -(f.d / 2 - 95) + 40);
      s += extrude(quadOf(ac[0], ac[1], f.rot, aw, f.d - 60), 0, 620, light(col, .04));
    }
    const cc = at(0, 40);
    s += extrude(quadOf(cc[0], cc[1], f.rot, f.w - aw * 2 - 20, f.d * .62), 380, 470, light(col, .14));
  }
  return { s, d: f.cx + f.cy };
}

/* ---------------- 人物 ---------------- */
function person(x, y, o) {
  const op = o || {}, pose = op.pose || 'stand', z = op.z || 0;
  const u = 1680 * S;
  const [cx, cy] = px(x, y, z);
  const shirt = op.shirt || '#f9f5ec', pants = '#6f6659', skin = '#efdcc6', hairc = '#3a3129';
  const W = w => ' stroke-width="' + f1(w) + '" stroke-linecap="round" fill="none"';
  let s = '<g>';
  if (pose === 'sit') {
    const hip = cy - u * .07, foot = px(x, y, 0)[1];
    const kneeX = cx + u * .15, kneeY = hip + u * .03;
    s += '<path d="M' + f1(cx - u * .03) + ' ' + f1(hip) + 'L' + f1(kneeX - u * .04) + ' ' + f1(kneeY) + 'L' + f1(kneeX - u * .04) + ' ' + f1(foot) + '" stroke="' + pants + '"' + W(u * .052) + '/>';
    s += '<path d="M' + f1(cx + u * .03) + ' ' + f1(hip) + 'L' + f1(kneeX + u * .04) + ' ' + f1(kneeY) + 'L' + f1(kneeX + u * .04) + ' ' + f1(foot) + '" stroke="' + pants + '"' + W(u * .052) + '/>';
    s += '<path d="M' + f1(cx - u * .1) + ' ' + f1(hip - u * .33) + 'Q' + f1(cx) + ' ' + f1(hip - u * .365) + ' ' + f1(cx + u * .1) + ' ' + f1(hip - u * .33)
      + 'L' + f1(cx + u * .075) + ' ' + f1(hip) + 'Q' + f1(cx) + ' ' + f1(hip + u * .025) + ' ' + f1(cx - u * .075) + ' ' + f1(hip) + 'Z" fill="' + shirt + '"' + STROKE + '/>';
    s += '<circle cx="' + f1(cx) + '" cy="' + f1(hip - u * .42) + '" r="' + f1(u * .072) + '" fill="' + skin + '"' + STROKE + '/>';
    s += '<path d="M' + f1(cx - u * .072) + ' ' + f1(hip - u * .44) + 'a' + f1(u * .072) + ' ' + f1(u * .072) + ' 0 0 1 ' + f1(u * .144) + ' 0z" fill="' + hairc + '"/>';
    s += '<path d="M' + f1(cx - u * .095) + ' ' + f1(hip - u * .3) + 'L' + f1(cx + u * .04) + ' ' + f1(hip - u * .18) + '" stroke="' + shirt + '"' + W(u * .046) + '/>';
    s += '<path d="M' + f1(cx + u * .095) + ' ' + f1(hip - u * .3) + 'L' + f1(cx + u * .11) + ' ' + f1(hip - u * .12) + '" stroke="' + shirt + '"' + W(u * .046) + '/>';
  } else {
    const hip = cy - u * .46, shY = hip - u * .33;
    const st = pose === 'walk' ? .085 : .05;
    s += '<ellipse cx="' + f1(cx) + '" cy="' + f1(cy + 2) + '" rx="' + f1(u * .15) + '" ry="' + f1(u * .035) + '" fill="#8b7c62" opacity=".16"/>';
    s += '<path d="M' + f1(cx - u * .032) + ' ' + f1(hip) + 'L' + f1(cx - u * st) + ' ' + f1(cy) + '" stroke="' + pants + '"' + W(u * .052) + '/>';
    s += '<path d="M' + f1(cx + u * .032) + ' ' + f1(hip) + 'L' + f1(cx + u * (pose === 'walk' ? .022 : .05)) + ' ' + f1(cy) + '" stroke="' + pants + '"' + W(u * .052) + '/>';
    s += '<ellipse cx="' + f1(cx - u * (st + .01)) + '" cy="' + f1(cy - 2) + '" rx="' + f1(u * .04) + '" ry="' + f1(u * .015) + '" fill="' + pants + '"/>';
    s += '<ellipse cx="' + f1(cx + u * (pose === 'walk' ? .03 : .06)) + '" cy="' + f1(cy - 2) + '" rx="' + f1(u * .04) + '" ry="' + f1(u * .015) + '" fill="' + pants + '"/>';
    s += '<path d="M' + f1(cx - u * .105) + ' ' + f1(shY) + 'Q' + f1(cx) + ' ' + f1(shY - u * .035) + ' ' + f1(cx + u * .105) + ' ' + f1(shY)
      + 'L' + f1(cx + u * .078) + ' ' + f1(hip) + 'Q' + f1(cx) + ' ' + f1(hip + u * .025) + ' ' + f1(cx - u * .078) + ' ' + f1(hip) + 'Z" fill="' + shirt + '"' + STROKE + '/>';
    s += '<path d="M' + f1(cx - u * .09) + ' ' + f1(hip - u * .3) + 'L' + f1(cx - u * .135) + ' ' + f1(hip - u * .06) + '" stroke="' + shirt + '"' + W(u * .046) + '/>';
    s += '<path d="M' + f1(cx + u * .09) + ' ' + f1(hip - u * .3) + 'L' + f1(cx + u * .135) + ' ' + f1(hip - u * .08) + '" stroke="' + shirt + '"' + W(u * .046) + '/>';
    s += '<circle cx="' + f1(cx) + '" cy="' + f1(hip - u * .42) + '" r="' + f1(u * .073) + '" fill="' + skin + '"' + STROKE + '/>';
    s += '<path d="M' + f1(cx - u * .073) + ' ' + f1(hip - u * .44) + 'a' + f1(u * .073) + ' ' + f1(u * .073) + ' 0 0 1 ' + f1(u * .146) + ' 0z" fill="' + hairc + '"/>';
  }
  if (pose === 'carry') {
    const by = cy - u * .5;
    s += '<ellipse cx="' + f1(cx + u * .1) + '" cy="' + f1(by) + '" rx="' + f1(u * .1) + '" ry="' + f1(u * .072) + '" fill="#f4e7d4"' + STROKE + '/>';
    s += '<circle cx="' + f1(cx + u * .145) + '" cy="' + f1(by - u * .055) + '" r="' + f1(u * .038) + '" fill="' + skin + '"' + STROKE + '/>';
  }
  return s + '</g>';
}

/* ---------------- 动线 ---------------- */
function flow(pts, stops) {
  const P = pts.map(p => px(p[0], p[1], 90));
  const c = '#42392d';
  let d = 'M' + f1(P[0][0]) + ' ' + f1(P[0][1]);
  const R = 40;
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], n = P[i + 1];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [n[0] - b[0], n[1] - b[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1, l2 = Math.hypot(v2[0], v2[1]) || 1;
    const r = Math.min(R, l1 / 2.2, l2 / 2.2);
    d += ' L' + f1(b[0] + v1[0] / l1 * r) + ' ' + f1(b[1] + v1[1] / l1 * r);
    d += ' Q' + f1(b[0]) + ' ' + f1(b[1]) + ' ' + f1(b[0] + v2[0] / l2 * r) + ' ' + f1(b[1] + v2[1] / l2 * r);
  }
  d += ' L' + f1(P[P.length - 1][0]) + ' ' + f1(P[P.length - 1][1]);

  let s = '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="8.5 6" opacity=".95"/>';
  const a = P[P.length - 2], b = P[P.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const p1 = [b[0] - Math.cos(ang) * 14, b[1] - Math.sin(ang) * 14];
  s += poly([[b[0], b[1]], [p1[0] + Math.sin(ang) * 9.5, p1[1] - Math.cos(ang) * 9.5], [p1[0] - Math.sin(ang) * 9.5, p1[1] + Math.cos(ang) * 9.5]], c, ' stroke="none"');
  if (stops) stops.forEach((idx, i) => {
    const p = P[idx];
    s += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="13" fill="#fdf9f0" stroke="' + c + '" stroke-width="1.6"/>';
    s += '<text x="' + f1(p[0]) + '" y="' + f1(p[1] + 4.6) + '" text-anchor="middle" font-size="13.5" font-weight="600" fill="' + c + '" font-family="Georgia,serif">' + (i + 1) + '</text>';
  });
  return s;
}

/* ---------------- 场景 ---------------- */
const SCENES = [
  {
    no: '01', title: '早高峰出门', en: 'MORNING RUSH',
    note: '起床 → 主卫洗漱 → 更衣区取衣 → 过道 → 玄关换鞋。一条线走完，全程不回头。',
    tags: ['6 个停留点', '主卧套内完成洗漱与换衣', '出门前不经过客厅'],
    pts: [[1300, 7300], [1265, 6650], [1235, 5920], [1010, 5280], [975, 4400], [1105, 5280], [1330, 6360],
    [2400, 5980], [3700, 5560], [5150, 5250], [6200, 3650], [6900, 3300], [7650, 3320], [8600, 2200], [8235, 320]],
    stops: [0, 4, 6, 9, 13, 14],
    people: [{ x: 640, y: 4380, pose: 'stand' }, { x: 8480, y: 2960, pose: 'walk' }],
  },
  {
    no: '02', title: '做饭上菜', en: 'COOK & SERVE',
    note: '冰箱取食材 → 水槽洗切 → 灶台烹饪 → 岛台摆盘 → 转身两步上桌。开放厨房的三角动线约 3.4 m。',
    tags: ['5 个停留点', '洗—切—炒—摆—上桌', '岛台兼当传菜台'],
    pts: [[8820, 4720], [8880, 4090], [8300, 3900], [7680, 3720], [7300, 3220], [7000, 830],
    [6880, 1720], [7150, 3280], [7120, 4260], [7060, 4790]],
    stops: [1, 5, 6, 7, 9],
    people: [{ x: 7120, y: 2020, pose: 'stand' }, { x: 7300, y: 3060, pose: 'stand' }],
  },
  {
    no: '03', title: '带娃日常', en: 'BABY ROUTINE',
    note: '主卧抱出 → 过道 → 客厅地垫爬行 → 阳台座位晒太阳。室内到阳台全程无门槛、无高差。',
    tags: ['5 个停留点', '推车可直通阳台', '阳台座位朝西南采光'],
    pts: [[1300, 7650], [2600, 6850], [3700, 5560], [5150, 5450], [5900, 6320], [6320, 7200],
    [7500, 8300], [7900, 9350], [7700, 9820], [6900, 10160], [6020, 10380]],
    stops: [0, 2, 4, 6, 10],
    people: [{ x: 2450, y: 8260, pose: 'carry' }, { x: 7280, y: 8520, pose: 'sit' }, { x: 5715, y: 10860, pose: 'sit', z: 470 }],
  },
  {
    no: '04', title: '洗衣晾晒', en: 'LAUNDRY LOOP',
    note: '次卧衣柜收衣 → 过道 → 客厅 → 阳台洗烘叠放 → 挂衣区。洗、烘、挂三件事在同一面墙上完成。',
    tags: ['6 个停留点', '脏衣不进客厅沙发区', '动线不折返'],
    pts: [[4300, 7060], [5100, 6520], [5320, 6130], [5760, 5920], [6300, 5580], [8150, 6120],
    [7300, 7000], [7900, 8600], [8420, 9400], [8720, 9880], [8830, 10300], [8960, 10700]],
    stops: [0, 3, 5, 7, 9, 11],
    people: [{ x: 7000, y: 6780, pose: 'carry' }, { x: 8750, y: 10230, pose: 'stand' }],
  },
  {
    no: '05', title: '晚间归家', en: 'EVENING HOME',
    note: '入户 → 玄关放包换鞋 → 餐厅 → 客厅沙发 → 阳台看夜景。回家的第一口气顺着空间松开。',
    tags: ['5 个停留点', '入户到落座 8 秒', '不穿过任何卧室'],
    pts: [[8235, 320], [8520, 1900], [8620, 3120], [8180, 5260], [7620, 6240], [7000, 7700],
    [7350, 8480], [8020, 9220], [8620, 9880], [8700, 10560]],
    stops: [0, 1, 4, 5, 8],
    people: [{ x: 6360, y: 7480, pose: 'sit', z: 420 }, { x: 8560, y: 10720, pose: 'stand' }],
  },
];

autoFit();

/* ---------------- 组装 ---------------- */
function roomLabels() {
  let s = '';
  for (const r of D.ROOMS) {
    if (!r.at) continue;
    const [x, y] = px(r.at[0], r.at[1], 10);
    s += '<text x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="middle" font-size="12.5" fill="' + INK2 + '" opacity=".55" font-family="Georgia,\'Noto Sans SC\',serif" letter-spacing="2.5">' + r.name + '</text>';
  }
  return s;
}

function legend() {
  const items = [['#e7e1d4', '地砖'], ['#f1eadb', '墙面'], ['#d1b08a', '木质'], ['#d1c5b2', '布艺']];
  let s = '';
  items.forEach(([c, t], i) => {
    const x = i * 108;
    s += '<rect x="' + x + '" y="0" width="24" height="24" rx="4" fill="' + c + '" stroke="' + INK + '" stroke-width=".9" stroke-opacity=".7"/>';
    s += '<text x="' + (x + 32) + '" y="17" font-size="13.5" fill="' + INK2 + '" font-family="Georgia,serif">' + t + '</text>';
  });
  s += person(0, 0, { pose: 'stand' }).replace('<g>', '<g transform="translate(470,-2) scale(.27)">');
  s += '<text x="500" y="17" font-size="13.5" fill="' + INK2 + '" font-family="Georgia,serif">居住者</text>';
  s += '<path d="M596 12H664" stroke="#42392d" stroke-width="2.3" stroke-dasharray="8 5"/>';
  s += '<polygon points="664,12 655,16.5 655,7.5" fill="#42392d"/>';
  s += '<text x="676" y="17" font-size="13.5" fill="' + INK2 + '" font-family="Georgia,serif">生活动线</text>';
  return s;
}

function sceneSVG(sc) {
  let s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="\'Noto Sans SC\',\'PingFang SC\',\'Microsoft YaHei\',sans-serif">';
  s += '<text x="' + PAD_X + '" y="44" font-size="14.5" fill="' + INK2 + '" letter-spacing="3.4" font-family="Georgia,serif">SCENARIO ' + sc.no + '</text>';
  s += '<text x="' + PAD_X + '" y="86" font-size="33" fill="' + INK + '" font-weight="600" letter-spacing="1.2">' + sc.title + '</text>';
  s += '<text x="' + (PAD_X + 206) + '" y="84" font-size="16" fill="' + INK2 + '" letter-spacing="2.2" font-family="Georgia,serif">' + sc.en + '</text>';
  s += '<line x1="' + PAD_X + '" y1="102" x2="' + (PAD_X + 286) + '" y2="102" stroke="' + INK + '" stroke-width="1.1" opacity=".32"/>';

  s += floors();
  s += roomLabels();

  const items = [];
  for (const w of walls()) {
    items.push({ d: (w.x0 + w.x1 + w.y0 + w.y1) / 2, s: extrude(quadOf((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, 0, Math.abs(w.x1 - w.x0), Math.abs(w.y1 - w.y0)), w.z0, w.z1, w.col, { top: w.near ? '#e7ddcb' : light(w.col, .16) }) });
  }
  for (const g of windows()) {
    items.push({ d: (g.x0 + g.x1 + g.y0 + g.y1) / 2 + 8, s: extrude(quadOf((g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, 0, Math.abs(g.x1 - g.x0), Math.abs(g.y1 - g.y0)), g.z0, g.z1, g.col, { opacity: g.glass ? .17 : 0, side: .03, soft: g.glass, top: g.glass ? '#f4fafb' : undefined }) + (g.glass ? glassBars(g) : '') });
  }
  for (const f of FURN) {
    if (f.type === 'rug' || f.type === 'baycushion') { items.push({ d: -1e6, s: furnItem(f).s }); continue; }
    items.push(furnItem(f));
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) s += it.s;

  for (const p of sc.people) s += person(p.x, p.y, p);
  s += flow(sc.pts, sc.stops);

  return s + '</svg>';
}

const cards = SCENES.map(sc => {
  const tags = sc.tags.map(t => '<span>' + t + '</span>').join('');
  return '<figure class="card">' + sceneSVG(sc) +
    '<figcaption><p class="note">' + sc.note + '</p><div class="tags">' + tags + '</div></figcaption></figure>';
}).join('\n');

const out = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>112㎡ 三居 · 五个生活动线</title>
<style>
  :root{ --bg:#f7f3ea; --ink:#3b352c; --ink2:#6b6153; --card:#fffdf8; --line:#e2d9c8; }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);
    font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  .wrap{max-width:1440px;margin:0 auto;padding:54px 32px 70px}
  header{border-bottom:1px solid var(--line);padding-bottom:26px;margin-bottom:30px}
  .kicker{font:600 12.5px/1 Georgia,serif;letter-spacing:.32em;color:var(--ink2)}
  h1{font-size:38px;line-height:1.26;margin:15px 0 12px;letter-spacing:.01em;font-weight:600}
  header p{margin:0;max-width:780px;color:var(--ink2);font-size:16px;line-height:1.8}
  .meta{display:flex;gap:44px;flex-wrap:wrap;margin-top:24px}
  .meta div{font-size:13px;color:var(--ink2)}
  .meta b{display:block;font-size:21px;color:var(--ink);font-weight:600;margin-top:5px}
  .card{margin:0 0 24px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px;
    box-shadow:0 1px 0 #fff inset,0 14px 34px -26px rgba(59,53,44,.55)}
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
  .legend .arrow::before{content:"";position:absolute;left:0;top:7px;width:27px;border-top:2px dashed #42392d}
  .legend em{width:17px;height:17px;border-radius:50%;background:#fdf9f0;border:1.4px solid #42392d;
    display:inline-grid;place-items:center;font-size:10.5px;font-weight:600;font-style:normal;
    color:#42392d;margin-right:6px;vertical-align:-3px}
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
      <span><i style="background:#eae2d0"></i>地砖</span>
      <span><i style="background:#f6f0e4"></i>墙面</span>
      <span><i style="background:#d1b08a"></i>木质</span>
      <span><i style="background:#d1c5b2"></i>布艺</span>
      <span><i style="background:#dbeef3"></i>玻璃</span>
      <span class="arrow">生活动线</span>
      <span><em>1</em>关键停留点</span>
    </div>
  </header>
  ${cards}
  <footer>
    图由项目内 <code>index.html</code> 的墙体、门窗、家具坐标程序化生成（2:1 等测投影，墙体按 1.2 m 剖切），与 3D 版户型完全一致，改布局后重新运行 <code>build-flows.js</code> 即可。
  </footer>
</div>
</body>
</html>`;

fs.writeFileSync(DIR + '/flows.html', out, 'utf8');
console.log('写出 flows.html', (out.length / 1024).toFixed(1) + ' KB');

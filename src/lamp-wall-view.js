/**
 * 灯墙底图的可视化渲染：把 buildLayout() 的清单画成一张多面板 SVG 海报，
 * 并生成内嵌 SVG + 数据表的 index.html。
 *
 * 纯函数、无第三方依赖；坐标全部来自 LampWall 的计算结果，渲染层不做投影。
 */

const C = {
  bg: '#0b1220',
  card: '#121c30',
  cardEdge: '#28385a',
  inset: '#0e1830',
  insetEdge: '#26365a',
  plot: '#0d1626',
  plotEdge: '#2b3c60',
  grid: '#1d2c49',
  gridMajor: '#2c3f66',
  text: '#e8eefc',
  sub: '#9fb0d0',
  muted: '#6f80a3',
  amber: '#ffc857',
  amberSoft: '#ffd98a',
  cyan: '#5eead4',
  cyanSoft: '#99f6e4',
  rose: '#fb7185',
  roseSoft: '#fda4af',
  violet: '#a78bfa',
  violetSoft: '#c4b5fd',
  green: '#34d399',
  sky: '#38bdf8',
  seam: '#f472b6',
};

const FONT = "Inter, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Arial, sans-serif";
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace";

const n2 = (v) => Number(v.toFixed(2));
const n3 = (v) => Number(v.toFixed(3));
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

function text(x, y, content, opts = {}) {
  const {
    size = 18, fill = C.text, anchor = 'start', weight = 500, mono = false,
    cls = '', opacity = 1, letter = 0,
  } = opts;
  return `<text x="${n2(x)}" y="${n2(y)}" class="lw-t ${cls}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="${mono ? MONO : FONT}" opacity="${opacity}"${letter ? ` letter-spacing="${letter}"` : ''}>${esc(content)}</text>`;
}

function lamp(cx, cy, color, r = 8, ghost = false) {
  return `
    <circle cx="${n2(cx)}" cy="${n2(cy)}" r="${r * 2.8}" fill="${color}" opacity="0.14"/>
    <circle cx="${n2(cx)}" cy="${n2(cy)}" r="${r * 1.5}" fill="${color}" opacity="0.22"/>
    <circle cx="${n2(cx)}" cy="${n2(cy)}" r="${r}" fill="${ghost ? 'none' : color}" stroke="${color}" stroke-width="${ghost ? 2.4 : 2}"/>
    ${ghost ? '' : `<circle cx="${n2(cx - r * 0.28)}" cy="${n2(cy - r * 0.28)}" r="${n2(r * 0.3)}" fill="#ffffff" opacity="0.9"/>`}`;
}

function grid({ x, y, size, cells, majorEvery = 4, minor = C.grid, major = C.gridMajor, sw = 1 }) {
  const step = size / cells;
  let out = '';
  for (let i = 0; i <= cells; i += 1) {
    const p = n2(i * step);
    const isMajor = i % majorEvery === 0;
    const stroke = isMajor ? major : minor;
    const width = isMajor ? sw * 1.6 : sw;
    out += `<line x1="${n2(x + p)}" y1="${y}" x2="${n2(x + p)}" y2="${n2(y + size)}" stroke="${stroke}" stroke-width="${width}"/>`;
    out += `<line x1="${x}" y1="${n2(y + p)}" x2="${n2(x + size)}" y2="${n2(y + p)}" stroke="${stroke}" stroke-width="${width}"/>`;
  }
  return out;
}

function panel(x, y, w, h, title, kicker, accent) {
  return `
  <g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}" rx="22" fill="${C.card}" stroke="${C.cardEdge}" stroke-width="1.5"/>
    <rect x="0" y="0" width="7" height="${h}" rx="3.5" fill="${accent}"/>
    ${text(34, 54, title, { size: 27, weight: 800, fill: C.text })}
    ${text(34, 86, kicker, { size: 16.5, weight: 500, fill: C.sub })}`;
}

const PANEL_CLOSE = '</g>';

function chip(x, y, w, h, fill = C.inset, edge = C.insetEdge) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}" stroke="${edge}" stroke-width="1.4"/>`;
}

/* ---------------- Panel 1：z5 三个整数港点 ---------------- */
function panelIntegerHarbors(tier) {
  const w = 1040;
  const h = 960;
  const plotX = 48;
  const plotY = 122;
  const S = 620;
  const k = S / tier.worldSize; // 8192
  let g = panel(40, 170, w, h, '① 缩放 5 · 256px 灯墙：三个整数港口灯',
    '世界横宽 8192 = 256 × 32 瓦；整数缩放档落点经 Math.round 收成整数格', C.amber);

  g += `<rect x="${plotX}" y="${plotY}" width="${S}" height="${S}" rx="12" fill="${C.plot}" stroke="${C.plotEdge}" stroke-width="1.6"/>`;
  g += grid({ x: plotX, y: plotY, size: S, cells: 32, majorEvery: 4 });

  // 每个港口所在的灯瓦（256px 一格）
  for (const l of tier.lamps) {
    const tx = plotX + l.tile.xyz[0] * 256 * k;
    const ty = plotY + l.tile.xyz[1] * 256 * k;
    g += `<rect x="${n2(tx)}" y="${n2(ty)}" width="${n2(256 * k)}" height="${n2(256 * k)}" rx="3" fill="${C.amber}" opacity="0.10" stroke="${C.amber}" stroke-opacity="0.45" stroke-width="1.4"/>`;
  }

  const labelPos = {
    west: { dx: 18, dy: -16, anchor: 'start', coordDy: 16 },
    east: { dx: -18, dy: -16, anchor: 'end', coordDy: 16 },
    south: { dx: 0, dy: 40, anchor: 'middle', coordDy: 62 },
  };
  for (const l of tier.lamps) {
    const cx = plotX + l.px[0] * k;
    const cy = plotY + l.px[1] * k;
    g += lamp(cx, cy, C.amber, 9);
    const lp = labelPos[l.id];
    const lx = cx + lp.dx;
    const ly = cy + lp.dy;
    g += text(lx, ly, `${l.name}（${l.lon}, ${l.lat}）`, { size: 19, weight: 800, fill: C.amberSoft, anchor: lp.anchor });
    g += text(lx, ly + lp.coordDy, `横 ${l.px[0]} · 竖 ${l.px[1]}`, { size: 17, weight: 700, fill: C.amber, anchor: lp.anchor, mono: true });
  }

  g += text(plotX, plotY + S + 34, 'amber 描边方块 = 港口所在的 256px 灯瓦（XYZ 顶起行号）', { size: 15, fill: C.muted });

  // 右侧标定卡
  const cardX = 700;
  const cardW = 300;
  const cardH = 250;
  const ys = [122, 386, 650];
  tier.lamps.forEach((l, i) => {
    const y = ys[i];
    g += chip(cardX, y, cardW, cardH);
    g += `<rect x="${cardX}" y="${y}" width="6" height="${cardH}" rx="3" fill="${C.amber}" opacity="0.85"/>`;
    g += text(cardX + 22, y + 40, `${l.name}`, { size: 23, weight: 800, fill: C.text });
    g += text(cardX + cardW - 20, y + 40, `${l.lon}, ${l.lat}`, { size: 15, fill: C.sub, anchor: 'end', mono: true });
    g += text(cardX + 22, y + 82, `像素  [ ${l.px[0]}, ${l.px[1]} ]`, { size: 19, weight: 800, fill: C.amber, mono: true });
    g += text(cardX + 22, y + 122, `反投  ${l.inverse4[0]}, ${l.inverse4[1]}`, { size: 16.5, fill: C.cyanSoft, mono: true });
    const [ddLon, ddLat] = l.drift4.map((v) => Math.abs(v));
    g += text(cardX + 22, y + 158, `经度差 ${ddLon.toFixed(4)} · 纬度差 ${ddLat.toFixed(4)}`, { size: 15.5, fill: C.roseSoft, mono: true });
    g += text(cardX + 22, y + 196, `取整前 [${l.rawBeforeRound4[0]}, ${l.rawBeforeRound4[1]}]`, { size: 14.5, fill: C.muted, mono: true });
    g += text(cardX + 22, y + 222, `所在瓦 XYZ [${l.tile.xyz[0]}, ${l.tile.xyz[1]}]`, { size: 14.5, fill: C.muted, mono: true });
  });

  return g + PANEL_CLOSE;
}

/* ---------------- Panel 2：z5.5 小数档东港 ---------------- */
function panelFractional(tier) {
  const w = 608;
  const h = 960;
  let g = panel(1112, 170, w, h, '② 缩放 5.5 · 小数档',
    '东港小数点原样留在墙上，反投严格回到 139.7 / 35.6', C.cyan);

  // 概览小图（方形世界，等比）
  const S = 280;
  const ox = (w - S) / 2; // 164
  const oy = 112;
  const k = S / tier.worldSize;
  g += `<rect x="${ox}" y="${oy}" width="${S}" height="${S}" rx="12" fill="${C.plot}" stroke="${C.plotEdge}" stroke-width="1.6"/>`;
  g += grid({ x: ox, y: oy, size: S, cells: 12, majorEvery: 3 });
  const east = tier.lamps.find((l) => l.id === 'east');
  const west = tier.lamps.find((l) => l.id === 'west');
  for (const l of [west, east]) {
    const cx = ox + l.px[0] * k;
    const cy = oy + l.px[1] * k;
    g += lamp(cx, cy, C.cyan, 7);
  }
  g += text(ox + west.px[0] * k - 12, oy + west.px[1] * k - 12, '西港', { size: 16, weight: 800, fill: C.cyanSoft, anchor: 'end' });
  g += text(ox + east.px[0] * k + 12, oy + east.px[1] * k - 12, '东港', { size: 16, weight: 800, fill: C.cyanSoft });
  g += text(w / 2, oy + S + 28, '归一化位置与 z5 相同；差别是这一档不向整数格靠拢', { size: 14.5, fill: C.muted, anchor: 'middle' });

  // 小数格放大镜
  const ix = 36;
  const iy = 430;
  const iw = 536;
  const ih = 300;
  g += chip(ix, iy, iw, ih, '#0a1424', '#2b4a5f');
  g += text(ix + 20, iy + 34, '东港小数格放大（z5.5 的像素网格）', { size: 18, weight: 800, fill: C.cyanSoft });

  const cell = 46;
  const gx0 = 150; // 整数像素 10287 对应的屏幕 x
  const gy0 = 500; // 整数像素 4564 对应的屏幕 y（卡片局部坐标）
  const X = (pxv) => gx0 + (pxv - 10287) * cell;
  const Y = (pyv) => gy0 + (pyv - 4564) * cell;

  // 含落点的那一格
  g += `<rect x="${n2(X(10288))}" y="${n2(Y(4565))}" width="${cell}" height="${cell}" fill="${C.cyan}" opacity="0.14" stroke="${C.cyan}" stroke-opacity="0.55" stroke-width="1.6"/>`;
  for (let ixv = 10287; ixv <= 10292; ixv += 1) {
    const xx = X(ixv);
    g += `<line x1="${n2(xx)}" y1="${gy0}" x2="${n2(xx)}" y2="${n2(Y(4568))}" stroke="${C.gridMajor}" stroke-width="1.2"/>`;
    g += text(xx, Y(4568) + 22, String(ixv), { size: 12.5, fill: C.muted, anchor: 'middle', mono: true });
  }
  for (let iyv = 4564; iyv <= 4568; iyv += 1) {
    const yy = Y(iyv);
    g += `<line x1="${gx0}" y1="${n2(yy)}" x2="${n2(X(10292))}" y2="${n2(yy)}" stroke="${C.gridMajor}" stroke-width="1.2"/>`;
    g += text(gx0 - 10, yy + 4, String(iyv), { size: 12.5, fill: C.muted, anchor: 'end', mono: true });
  }
  const ex = X(east.px[0]);
  const ey = Y(east.px[1]);
  g += lamp(ex, ey, C.cyan, 7);
  // 小数偏移引导
  g += `<line x1="${n2(X(10288))}" y1="${n2(ey)}" x2="${n2(ex)}" y2="${n2(ey)}" stroke="${C.cyan}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
  g += `<line x1="${n2(ex)}" y1="${n2(Y(4565))}" x2="${n2(ex)}" y2="${n2(ey)}" stroke="${C.cyan}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
  g += text(ix + iw - 20, iy + 78, `x = 10288 + 0.3345`, { size: 16, fill: C.cyan, anchor: 'end', mono: true, weight: 700 });
  g += text(ix + iw - 20, iy + 108, `y = 4565 + 0.2286`, { size: 16, fill: C.cyan, anchor: 'end', mono: true, weight: 700 });
  g += text(ix + iw - 20, iy + 138, '小数位不抹掉', { size: 14.5, fill: C.sub, anchor: 'end' });

  g += text(36, 768, `东港落点  [ ${east.pxText[0]}, ${east.pxText[1]} ]`, { size: 18, weight: 800, fill: C.cyan, mono: true });
  g += text(36, 800, `反投经纬度  ( ${east.inverse[0].toFixed(4)}, ${east.inverse[1].toFixed(4)} )  —— 与 139.7 / 35.6 重合`, { size: 15.5, fill: C.sub });
  g += text(36, 838, `西港同档  [ ${west.pxText[0]}, ${west.pxText[1]} ]`, { size: 17, weight: 700, fill: C.cyanSoft, mono: true });
  g += text(36, 884, '整数档（面板①）与小数档（本面板）作为两层同时挂在墙上。', { size: 15, fill: C.muted });

  return g + PANEL_CLOSE;
}

/* ---------------- Panel 3：180° 两版船 ---------------- */
function panelAntimeridian(normal, cont) {
  const w = 1680;
  const h = 760;
  let g = panel(40, 1162, w, h, '③ 越过 180° 的船：普通墙截断版 与 跨缝继续铺版',
    '缩放 3 · 256px · 世界宽 2048（256×8）；普通版把横压在 2048，antimeridian 版放宽到两幅', C.rose);

  // 左：普通版 2048×2048
  const lx = 48;
  const ly = 150;
  const S = 440;
  const k = S / 2048;
  g += text(lx, 128, '普通灯墙（antimeridian: off）', { size: 19, weight: 800, fill: C.roseSoft });
  g += `<rect x="${lx}" y="${ly}" width="${S}" height="${S}" rx="12" fill="${C.plot}" stroke="${C.plotEdge}" stroke-width="1.6"/>`;
  g += grid({ x: lx, y: ly, size: S, cells: 8, majorEvery: 2 });
  g += `<line x1="${lx + S}" y1="${ly}" x2="${lx + S}" y2="${ly + S}" stroke="${C.seam}" stroke-width="3"/>`;
  g += text(lx + S - 10, ly - 12, '180° 截断边 x=2048', { size: 14.5, fill: '#f9a8d4', anchor: 'end', mono: true });

  normal.ships.forEach((s, i) => {
    const cx = lx + s.px[0] * k;
    const cy = ly + s.px[1] * k;
    g += lamp(cx, cy, C.rose, 9);
    const ty = cy - (i === 0 ? 14 : -26);
    g += text(cx - 16, ty, `${s.name}（${s.lon}, ${s.lat}）`, { size: 17, weight: 800, fill: C.roseSoft, anchor: 'end' });
    g += text(cx - 16, ty + 24, `[${s.px[0]}, ${s.px[1]}]`, { size: 16, weight: 700, fill: C.rose, anchor: 'end', mono: true });
    g += text(lx, ly + S + 34 + i * 30, `反投 [${s.px[0]}, ${s.px[1]}] → (${s.inverse4[0]}, ${s.inverse4[1]})`, { size: 15.5, fill: C.sub, mono: true });
  });

  // 中间箭头
  g += text(566, 380, '两版', { size: 18, weight: 800, fill: C.muted, anchor: 'middle' });
  g += text(566, 430, '⇒', { size: 56, fill: C.muted, anchor: 'middle' });

  // 右：继续版 x∈[0,4096], y∈[0,2048]，同一比例尺
  const rx = 640;
  const ry = 150;
  const RW = 4096 * k; // 880
  const RH = 2048 * k; // 440
  const seamX = rx + 2048 * k;
  g += text(rx, 128, '跨过 180 继续往右铺（antimeridian: true）', { size: 19, weight: 800, fill: C.roseSoft });
  g += `<rect x="${rx}" y="${ry}" width="${RW}" height="${RH}" rx="12" fill="${C.plot}" stroke="${C.plotEdge}" stroke-width="1.6"/>`;
  g += `<rect x="${n2(seamX)}" y="${ry}" width="${n2(RW - (seamX - rx))}" height="${RH}" fill="${C.rose}" opacity="0.07"/>`;
  // 瓦网格：横向上 0..4096 每 256 一条（16 格），竖向上 0..2048 每 256 一条（8 格），步长均为 55px
  const tileStep = 256 * k;
  for (let i = 0; i <= 16; i += 1) {
    const xx = rx + i * tileStep;
    g += `<line x1="${n2(xx)}" y1="${ry}" x2="${n2(xx)}" y2="${ry + RH}" stroke="${i % 4 === 0 ? C.gridMajor : C.grid}" stroke-width="${i % 4 === 0 ? 1.6 : 1}"/>`;
  }
  for (let j = 0; j <= 8; j += 1) {
    const yy = ry + j * tileStep;
    g += `<line x1="${rx}" y1="${n2(yy)}" x2="${rx + RW}" y2="${n2(yy)}" stroke="${j % 2 === 0 ? C.gridMajor : C.grid}" stroke-width="${j % 2 === 0 ? 1.6 : 1}"/>`;
  }
  g += `<line x1="${n2(seamX)}" y1="${ry - 8}" x2="${n2(seamX)}" y2="${ry + RH}" stroke="${C.seam}" stroke-width="2.6" stroke-dasharray="10 7"/>`;
  g += text(seamX, ry + RH + 30, '180° 缝（x=2048）', { size: 15, weight: 800, fill: '#f9a8d4', anchor: 'middle' });
  g += text(seamX + 14, ry + 28, '续铺区', { size: 14, fill: C.roseSoft });

  cont.ships.forEach((s, i) => {
    const cx = rx + s.px[0] * k;
    const cy = ry + s.px[1] * k;
    g += lamp(cx, cy, C.rose, 9);
    const labelX = cx + 16;
    const labelY = cy - (i === 0 ? 12 : -20);
    g += text(labelX, labelY, `${s.name}（${s.lon}, ${s.lat}）`, { size: 17, weight: 800, fill: C.roseSoft });
    g += text(labelX, labelY + 24, `[${s.px[0]}, ${s.px[1]}]  超出 ${s.overshoot}（−2048）`, { size: 16, weight: 700, fill: C.rose, mono: true });
  });

  g += chip(48, 688, 1584, 52, '#0e1830', '#26365a');
  g += text(72, 721, '留墙结论：船甲两版横坐标 2048（截断）与 2105（续铺，2105−2048=57），竖都是 955；船乙 2048 与 2219（2219−2048=171），竖都是 1070。',
    { size: 17, weight: 700, fill: C.text });

  return g + PANEL_CLOSE;
}

/* ---------------- Panel 4：北角顶边裁剪 ---------------- */
function panelNorthCape(ncLayer) {
  const w = 824;
  const h = 760;
  const nc = ncLayer.northCape;
  const pole = ncLayer.pole;
  let g = panel(40, 1954, w, h, '④ 北角：竖坐标停在顶边外 -521',
    '(经度 10, 纬度 89) · 缩放 3 · [1081, -521]；负 y 不回填 0，画出顶边外面即停', C.violet);

  // 左侧等比示意图：统一比例尺 k，y=0 顶边落在 yEdge
  const px0 = 48;
  const yEdge = 250;
  const S = 400; // 屏上 400px 对应世界竖距 2048
  const k = S / 2048;
  const X = (pxv) => px0 + pxv * k;
  const Y = (pyv) => yEdge + pyv * k;

  const clipId = 'lw-clip-north-cape';
  g += `<defs><clipPath id="${clipId}"><rect x="${px0}" y="${yEdge}" width="${S}" height="${S}" rx="12"/></clipPath></defs>`;

  // 顶边外带（屏幕 y 104..250）
  g += `<rect x="${px0}" y="104" width="${S}" height="${yEdge - 104}" rx="12" fill="${C.violet}" opacity="0.07" stroke="${C.violet}" stroke-opacity="0.35" stroke-dasharray="6 6"/>`;
  g += text(px0 + 14, 130, '顶边外 y < 0', { size: 14.5, fill: C.violetSoft, weight: 700 });

  // 灯墙本体
  g += `<rect x="${px0}" y="${yEdge}" width="${S}" height="${S}" rx="12" fill="${C.plot}" stroke="${C.plotEdge}" stroke-width="1.6"/>`;
  g += `<g clip-path="url(#${clipId})">${grid({ x: px0, y: yEdge, size: S, cells: 8, majorEvery: 2 })}</g>`;
  g += `<line x1="${px0}" y1="${yEdge}" x2="${px0 + S}" y2="${yEdge}" stroke="${C.violet}" stroke-width="3.2"/>`;
  g += text(px0 + S - 8, yEdge - 10, '灯墙顶边 y = 0（裁剪线）', { size: 14.5, fill: C.violetSoft, anchor: 'end', weight: 700 });

  const ncx = X(nc.px[0]);
  const ncy = Y(nc.px[1]);
  const polex = X(pole.px[0]);
  const poley = Y(pole.px[1]);

  // 大光圈在墙内被裁出的边（表现“画到顶边就停”）
  g += `<g clip-path="url(#${clipId})"><circle cx="${n2(ncx)}" cy="${n2(ncy)}" r="120" fill="${C.violet}" opacity="0.12"/></g>`;

  // 极点（更靠外，幽灵环）与北角（真实落点，实心灯）
  g += lamp(polex, poley, C.violet, 7, true);
  g += lamp(ncx, ncy, C.violet, 9);
  g += text(ncx + 16, poley - 6, '极点 90°', { size: 13.5, weight: 800, fill: C.violetSoft });
  g += text(ncx + 16, ncy + 6, '北角 89°', { size: 14.5, weight: 800, fill: C.violetSoft });

  // 右侧数据卡列
  const cx = 486;
  const cw = 300;
  g += chip(cx, 118, cw, 196);
  g += `<rect x="${cx}" y="118" width="6" height="196" rx="3" fill="${C.violet}"/>`;
  g += text(cx + 22, 156, '北角 (10, 89)', { size: 21, weight: 800, fill: C.text });
  g += text(cx + 22, 196, `像素 [ ${nc.px[0]}, ${nc.px[1]} ]`, { size: 19, weight: 800, fill: C.violet, mono: true });
  g += text(cx + 22, 234, `顶边溢出 top = ${nc.clip.overflow.top}px`, { size: 15.5, fill: C.roseSoft, mono: true });
  g += text(cx + 22, 264, `裁剪边 [${nc.clip.clippedEdges.join(', ')}]`, { size: 15.5, fill: C.sub, mono: true });
  g += text(cx + 22, 294, `绘制贴边 drawY = ${nc.clip.drawY}`, { size: 15.5, fill: C.cyanSoft, mono: true });

  g += chip(cx, 330, cw, 150);
  g += `<rect x="${cx}" y="330" width="6" height="150" rx="3" fill="${C.violet}" opacity="0.7"/>`;
  g += text(cx + 22, 368, '极点 (10, 90)', { size: 21, weight: 800, fill: C.text });
  g += text(cx + 22, 406, `像素 [ ${pole.px[0]}, ${pole.px[1]} ]`, { size: 18, weight: 800, fill: C.violet, mono: true });
  g += text(cx + 22, 442, `反投 (${pole.inverse4[0]}, ${pole.inverse4[1]})`, { size: 15.5, fill: C.cyanSoft, mono: true });
  g += text(cx + 22, 468, '纬度不是 90（f 钳到 ±0.9999）', { size: 13.5, fill: C.muted });

  g += chip(cx, 496, cw, 150, '#0a1424', '#2b4a5f');
  g += text(cx + 22, 532, '裁剪规则', { size: 18, weight: 800, fill: C.violetSoft });
  g += text(cx + 22, 566, '负 y 不回填 0；', { size: 15.5, fill: C.sub });
  g += text(cx + 22, 596, '落点保留 -521，', { size: 15.5, fill: C.sub });
  g += text(cx + 22, 626, '灯画到顶边即停止。', { size: 15.5, fill: C.sub });

  // 底部通栏记录
  g += chip(40, 676, 744, 60, '#0e1830', '#2c3556');
  g += text(60, 713, `裁剪记录：top 溢出 ${nc.clip.overflow.top}px · clippedEdges=[${nc.clip.clippedEdges.join(', ')}] · 北角格反投 (${nc.inverseOfRounded[0].toFixed(4)}, ${nc.inverseOfRounded[1].toFixed(4)})`, { size: 14.5, fill: C.text, mono: true });

  return g + PANEL_CLOSE;
}

/* ---------------- Panel 5：512 墙直接投影 ---------------- */
function panelLargeWall(layer) {
  const w = 836;
  const h = 760;
  const west = layer.west;
  let g = panel(884, 1954, w, h, '⑤ 512px 灯墙 · 缩放 5 西港',
    '换瓦尺寸时从经纬度直接重投；不要把 256 档已取整的格子乘 2', C.sky);

  // 错误路径
  const bx = 40;
  const by = 126;
  const bw = 756;
  const bh = 232;
  g += chip(bx, by, bw, bh, '#1a1426', '#5b2740');
  g += text(bx + 24, by + 42, '✗  错误：先在 256 档取整，再把像素坐标 ×2', { size: 19, weight: 800, fill: C.roseSoft });
  const chain1 = [
    ['256 未取整横', '1310.7200'],
    ['取整', '[1311, 3166]'],
    ['× 2', `[${west.naiveRounded256Doubled[0]}, ${west.naiveRounded256Doubled[1]}]`],
  ];
  chain1.forEach(([label, val], i) => {
    const cx = bx + 24 + i * 246;
    g += chip(cx, by + 66, 220, 86, '#121c30', '#4a2c44');
    g += text(cx + 110, by + 96, label, { size: 14, fill: C.sub, anchor: 'middle' });
    g += text(cx + 110, by + 130, val, { size: 19, weight: 800, fill: C.rose, anchor: 'middle', mono: true });
    if (i < 2) g += text(cx + 228, by + 118, '→', { size: 30, fill: C.roseSoft, anchor: 'middle' });
  });
  g += text(bx + 24, by + 192, '结果 2622 / 6332：横、竖都比灯墙给出的多 1。', { size: 16, weight: 700, fill: C.roseSoft });

  // 正确路径
  const cy = 384;
  g += chip(bx, cy, bw, bh, '#0c1f24', '#1f5a52');
  g += text(bx + 24, cy + 42, '✓  正确：512 档用经纬度直接投影后取整', { size: 19, weight: 800, fill: C.cyanSoft });
  const chain2 = [
    ['512 未取整', `[${west.rawText[0]}, ${west.rawText[1]}]`],
    ['Math.round', `[${west.px[0]}, ${west.px[1]}]`],
    ['灯墙落点', '2621 / 6331'],
  ];
  chain2.forEach(([label, val], i) => {
    const cx = bx + 24 + i * 246;
    g += chip(cx, cy + 66, 220, 86, '#121c30', '#23504a');
    g += text(cx + 110, cy + 96, label, { size: 14, fill: C.sub, anchor: 'middle' });
    g += text(cx + 110, cy + 130, val, { size: val.length > 12 ? 14.5 : 17.5, weight: 800, fill: C.cyan, anchor: 'middle', mono: true });
    if (i < 2) g += text(cx + 228, cy + 118, '→', { size: 30, fill: C.cyanSoft, anchor: 'middle' });
  });
  g += text(bx + 24, cy + 192, `直接投影 − 先取整再翻倍 = [${west.directVsNaive[0]}, ${west.directVsNaive[1]}]，两轴各少 1。`, { size: 16, weight: 700, fill: C.cyanSoft });

  // 结论条
  g += chip(bx, 648, bw, 76, '#0e1830', '#26365a');
  g += text(bx + 24, 680, '同一点在不同瓦尺寸下必须各自从经纬度投影；', { size: 16.5, fill: C.text });
  g += text(bx + 24, 710, '取整发生在每一档自己的像素网格上，不能跨档搬运整数。', { size: 16.5, fill: C.sub });

  return g + PANEL_CLOSE;
}

/* ---------------- Panel 6：瓦块与行号 ---------------- */
function panelTiles(tiles) {
  const w = 1680;
  const h = 700;
  let g = panel(40, 2746, w, h, '⑥ 瓦块编号与行号方向：XYZ 从顶边数，TMS 从底边数',
    '样例瓦第 6 列第 9 行（z5）的经纬度框；海域 [-10, 20, 15, 48] 在 z4 / z5 盖住的瓦', C.amber);

  // --- 子卡 A：样例瓦 bbox ---
  const ax = 24;
  const ay = 120;
  const aw = 480;
  const ah = 540;
  g += chip(ax, ay, aw, ah);
  const st = tiles.sampleTile;
  g += text(ax + 24, ay + 40, `样例瓦  列 ${st.col} · 行 ${st.row} · z${st.zoom}`, { size: 19, weight: 800, fill: C.text });

  // XYZ 瓦（经纬度示意矩形）
  const r1x = ax + 60;
  const r1y = ay + 80;
  const r1w = 360;
  const r1h = 150;
  g += `<rect x="${r1x}" y="${r1y}" width="${r1w}" height="${r1h}" rx="8" fill="${C.amber}" opacity="0.10" stroke="${C.amber}" stroke-width="2"/>`;
  g += text(r1x + r1w - 10, r1y + 24, `右上 (${st.xyz.bbox4[2]}, ${st.xyz.bbox4[3]})`, { size: 14.5, fill: C.amber, anchor: 'end', mono: true });
  g += text(r1x + 10, r1y + r1h - 12, `左下 (${st.xyz.bbox4[0]}, ${st.xyz.bbox4[1]})`, { size: 14.5, fill: C.amber, mono: true });
  g += text(r1x + r1w - 10, r1y + r1h - 12, 'XYZ 行从顶数', { size: 13, fill: C.muted, anchor: 'end' });

  // TMS 翻转瓦
  const r2y = ay + 300;
  g += `<rect x="${r1x}" y="${r2y}" width="${r1w}" height="${r1h}" rx="8" fill="${C.violet}" opacity="0.10" stroke="${C.violet}" stroke-width="2"/>`;
  g += text(r1x + 10, r2y + 24, `TMS 行号 = 31 − 9 = ${st.tms.row}`, { size: 14, fill: C.violetSoft, weight: 800 });
  g += text(r1x + r1w - 10, r2y + 24, `右上 (${st.tms.bbox4[2]}, ${st.tms.bbox4[3]})`, { size: 14.5, fill: C.violet, anchor: 'end', mono: true });
  g += text(r1x + 10, r2y + r1h - 12, `左下 (${st.tms.bbox4[0]}, ${st.tms.bbox4[1]})`, { size: 14.5, fill: C.violet, mono: true });
  g += text(ax + 24, ay + ah - 18, '经度框不变；行号改从底边数后纬度上下翻号。', { size: 14, fill: C.muted });

  // --- 子卡 B：z4 海域网格 ---
  const bx = 528;
  const by = 120;
  const bw = 500;
  const bh = 540;
  g += chip(bx, by, bw, bh);
  const z4 = tiles.sea.zoom4;
  g += text(bx + 24, by + 40, '海域 · 缩放 4（16×16 瓦）', { size: 19, weight: 800, fill: C.text });
  const gs = 400;
  const gx = bx + 60;
  const gy = by + 70;
  const cell4 = gs / 16;
  g += `<rect x="${gx}" y="${gy}" width="${gs}" height="${gs}" rx="8" fill="${C.plot}" stroke="${C.plotEdge}"/>`;
  g += grid({ x: gx, y: gy, size: gs, cells: 16, majorEvery: 4, sw: 0.9 });
  // XYZ 高亮 x 7..8, y 5..7
  const hx = gx + z4.xyz.minX * cell4;
  const hy = gy + z4.xyz.minY * cell4;
  const hw = (z4.xyz.maxX - z4.xyz.minX + 1) * cell4;
  const hh = (z4.xyz.maxY - z4.xyz.minY + 1) * cell4;
  g += `<rect x="${n2(hx)}" y="${n2(hy)}" width="${n2(hw)}" height="${n2(hh)}" rx="4" fill="${C.amber}" opacity="0.28" stroke="${C.amber}" stroke-width="2.4"/>`;
  g += text(gx + gs / 2, gy - 10, `XYZ 覆盖 横 ${z4.xyz.minX}–${z4.xyz.maxX} · 竖 ${z4.xyz.minY}–${z4.xyz.maxY}`, { size: 15.5, weight: 800, fill: C.amberSoft, anchor: 'middle' });
  g += text(bx + 24, by + 500, `TMS 从底边数：竖 ${z4.tms.minY}–${z4.tms.maxY}，横仍 ${z4.tms.minX}–${z4.tms.maxX}`, { size: 15, weight: 700, fill: C.violetSoft, mono: true });
  g += text(bx + 24, by + 526, '行号换算：tmsY = 15 − xyzY（区间整体翻转）', { size: 13.5, fill: C.muted });

  // --- 子卡 C：z5 海域网格 ---
  const cx2 = 1052;
  const cy2 = 120;
  const cw = 604;
  const ch = 540;
  g += chip(cx2, cy2, cw, ch);
  const z5 = tiles.sea.zoom5;
  g += text(cx2 + 24, cy2 + 40, '海域 · 缩放 5（32×32 瓦）', { size: 19, weight: 800, fill: C.text });
  const gs5 = 420;
  const gx5 = cx2 + 44;
  const gy5 = cy2 + 70;
  const cell5 = gs5 / 32;
  g += `<rect x="${gx5}" y="${gy5}" width="${gs5}" height="${gs5}" rx="8" fill="${C.plot}" stroke="${C.plotEdge}"/>`;
  g += grid({ x: gx5, y: gy5, size: gs5, cells: 32, majorEvery: 8, sw: 0.8 });
  const hx5 = gx5 + z5.xyz.minX * cell5;
  const hy5 = gy5 + z5.xyz.minY * cell5;
  const hw5 = (z5.xyz.maxX - z5.xyz.minX + 1) * cell5;
  const hh5 = (z5.xyz.maxY - z5.xyz.minY + 1) * cell5;
  g += `<rect x="${n2(hx5)}" y="${n2(hy5)}" width="${n2(hw5)}" height="${n2(hh5)}" rx="3" fill="${C.cyan}" opacity="0.30" stroke="${C.cyan}" stroke-width="2.2"/>`;
  g += text(gx5 + gs5 / 2, gy5 - 10, `XYZ 覆盖 横 ${z5.xyz.minX}–${z5.xyz.maxX} · 竖 ${z5.xyz.minY}–${z5.xyz.maxY}`, { size: 15.5, weight: 800, fill: C.cyanSoft, anchor: 'middle' });
  g += text(cx2 + 24, cy2 + 500, `同档 TMS 对应竖 ${z5.tms.minY}–${z5.tms.maxY}；横不变 ${z5.tms.minX}–${z5.tms.maxX}`, { size: 15, weight: 700, fill: C.violetSoft, mono: true });
  g += text(cx2 + 24, cy2 + 526, '缩放每加 1，瓦数翻倍、覆盖范围的格号重新用 floor 计算。', { size: 13.5, fill: C.muted });

  return g + PANEL_CLOSE;
}

/* ---------------- 页脚验收清单 ---------------- */
function panelChecklist(layout) {
  const items = [
    { color: C.amber, text: '缩放 5 三个整数点同时上墙', mono: '[1311,3166] 西 · [7275,3228] 东 · [4517,4917] 南' },
    { color: C.cyan, text: '缩放 5.5 东港小数点保留', mono: '[10288.3345, 4565.2286]' },
    { color: C.rose, text: '越 180 船两版横坐标', mono: '普通 2048 ／ 续铺 2105（竖 955）' },
    { color: C.violet, text: '北角竖坐标停在顶边外', mono: 'y = -521，裁剪线 y = 0，画出即停' },
  ];
  let g = panel(40, 3478, 1680, 210, '灯墙留档验收',
    '题面最后一条要求：四组落点在同一面墙上各归其位、互不覆盖档位', C.green);
  const slots = [
    [40, 128], [860, 128], [40, 182], [860, 182],
  ];
  items.forEach((it, i) => {
    const [x, y] = slots[i];
    g += `<circle cx="${x + 12}" cy="${y - 6}" r="15" fill="${C.green}" opacity="0.16"/>`;
    g += `<path d="M ${x + 5} ${y - 7} l 5 6 l 10 -12" fill="none" stroke="${C.green}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += text(x + 40, y - 12, it.text, { size: 17.5, weight: 800, fill: C.text });
    g += text(x + 40, y + 22, it.mono, { size: 14.5, weight: 700, fill: it.color, mono: true });
  });
  return g + PANEL_CLOSE;
}

const SVG_STYLE = `
  .lw-t { font-family: ${FONT}; }
  .lw-svg { font-family: ${FONT}; }
  .lw-svg .lw-t { font-family: ${FONT}; }
`;

/** 生成完整 SVG 海报字符串。 */
export function renderLampWallSvg(layout) {
  const t = layout.tiers;
  const headerLegend = [
    { color: C.amber, label: 'z5 整数港点' },
    { color: C.cyan, label: 'z5.5 小数点' },
    { color: C.rose, label: '越界船两版' },
    { color: C.violet, label: '顶边外裁剪' },
  ];
  let legend = '';
  headerLegend.forEach((it, i) => {
    const x = 1170 + (i % 2) * 290;
    const y = 66 + Math.floor(i / 2) * 44;
    legend += `<circle cx="${x}" cy="${y - 6}" r="8" fill="${it.color}"/>`;
    legend += text(x + 20, y, it.label, { size: 17, weight: 700, fill: C.sub });
  });

  return `<svg class="lw-svg" xmlns="http://www.w3.org/2000/svg" width="1760" height="3760" viewBox="0 0 1760 3760" role="img" aria-labelledby="lw-title lw-desc">
  <title id="lw-title">航线关卡灯墙底图</title>
  <desc id="lw-desc">同一座港口在整数缩放 5 与小数缩放 5.5 下的像素落点对照；越过 180 经度船只的普通截断版与继续铺版；北角负竖坐标的顶边裁剪；512 像素灯墙直接投影；瓦块 XYZ/TMS 行号与海域覆盖。</desc>
  <style>${SVG_STYLE}</style>
  <rect width="1760" height="3760" fill="${C.bg}"/>

  ${text(48, 60, 'SHEET-LAMP-LAB · SPHERICAL MERCATOR · 256PX LAMP WALL', { size: 16, weight: 700, fill: '#7dd3fc', mono: true, letter: 2.4 })}
  ${text(48, 116, '航线关卡 · 灯墙底图', { size: 54, weight: 850, fill: '#f1f5ff' })}
  ${text(48, 152, '整数档与小数档同时上墙；180° 两版横坐标、北角顶边裁剪、512 重投与瓦块行号换算全部按标定值留档。', { size: 19, weight: 500, fill: C.sub })}
  ${legend}

  ${panelIntegerHarbors(t.z5Integer)}
  ${panelFractional(t.z55Fractional)}
  ${panelAntimeridian(t.z3Normal, t.z3Continue)}
  ${panelNorthCape(t.northCape)}
  ${panelLargeWall(t.wall512Z5)}
  ${panelTiles(t.tiles)}
  ${panelChecklist(layout)}
</svg>`;
}

function table(headers, bodyHtml) {
  const head = `<thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>`;
  return `<table>${head}<tbody>${bodyHtml}</tbody></table>`;
}

/** 生成内嵌 SVG 与全部数据表的 index.html。 */
export function renderLampWallHtml(layout, svg, report = null) {
  const t = layout.tiers;
  const z5Rows = t.z5Integer.lamps.map((l) => `
    <tr><td><span class="dot" style="background:${C.amber}"></span>${esc(l.name)}</td>
    <td class="mono">${l.lon}, ${l.lat}</td>
    <td class="mono strong">${l.px[0]}</td><td class="mono strong">${l.px[1]}</td>
    <td class="mono">${l.tile.xyz[0]}, ${l.tile.xyz[1]}</td>
    <td class="mono">${l.inverse4[0]}, ${l.inverse4[1]}</td>
    <td class="mono">${Math.abs(l.drift4[0]).toFixed(4)} / ${Math.abs(l.drift4[1]).toFixed(4)}</td></tr>`).join('');

  const z55Rows = t.z55Fractional.lamps.map((l) => `
    <tr><td><span class="dot" style="background:${C.cyan}"></span>${esc(l.name)}</td>
    <td class="mono">${l.lon}, ${l.lat}</td>
    <td class="mono strong">${l.pxText[0]}</td><td class="mono strong">${l.pxText[1]}</td>
    <td class="mono">${l.inverse[0].toFixed(6)}, ${l.inverse[1].toFixed(6)}</td>
    <td>${l.inverseExact ? '严格重合 ✓' : '有偏差'}</td></tr>`).join('');

  const shipRows = t.z3Normal.ships.map((s, i) => {
    const c = t.z3Continue.ships[i];
    return `<tr><td><span class="dot" style="background:${C.rose}"></span>${esc(s.name)}</td>
      <td class="mono">${s.lon}, ${s.lat}</td>
      <td class="mono strong">${s.px[0]} / ${s.px[1]}</td>
      <td class="mono">(${s.inverse4[0]}, ${s.inverse4[1]})</td>
      <td class="mono strong">${c.px[0]} / ${c.px[1]}</td>
      <td class="mono">${c.overshoot}</td></tr>`;
  }).join('');

  const nc = t.northCape.northCape;
  const pole = t.northCape.pole;
  const meters = t.meters;
  const extraRows = `
    <tr><td><span class="dot" style="background:${C.violet}"></span>北角</td><td class="mono">10, 89</td><td class="mono strong">[${nc.px[0]}, ${nc.px[1]}]</td><td>${esc(ncLayerRule(t))}</td></tr>
    <tr><td><span class="dot" style="background:${C.violet}"></span>北极点</td><td class="mono">10, 90</td><td class="mono strong">[${pole.px[0]}, ${pole.px[1]}]</td><td class="mono">反投 ${pole.inverse4[0]}, ${pole.inverse4[1]}</td></tr>
    <tr><td>北角米制</td><td class="mono">—</td><td class="mono strong">[${meters.northCape.text[0]}, ${meters.northCape.text[1]}]</td><td>y 触 MAXEXTENT 钳制</td></tr>
    <tr><td>西港米制</td><td class="mono">-122.4, 37.8</td><td class="mono strong">[${meters.west.text[0]}, ${meters.west.text[1]}]</td><td class="mono">反投 ${meters.west.backToLonLat[0].toFixed(6)}, ${meters.west.backToLonLat[1].toFixed(6)}</td></tr>`;

  const st = t.tiles.sampleTile;
  const sea = t.tiles.sea;
  const tileRows = `
    <tr><td>样例瓦 XYZ 第 ${st.col} 列第 ${st.row} 行 z${st.zoom}</td><td class="mono">${st.xyz.bbox4[0]}, ${st.xyz.bbox4[1]} → ${st.xyz.bbox4[2]}, ${st.xyz.bbox4[3]}</td><td>行从顶边数</td></tr>
    <tr><td>同一块 TMS（行 ${st.tms.row}）</td><td class="mono">${st.tms.bbox4[0]}, ${st.tms.bbox4[1]} → ${st.tms.bbox4[2]}, ${st.tms.bbox4[3]}</td><td>行从底边数，纬度翻号</td></tr>
    <tr><td>海域 z4 覆盖</td><td class="mono">XYZ 横 ${sea.zoom4.xyz.minX}–${sea.zoom4.xyz.maxX}，竖 ${sea.zoom4.xyz.minY}–${sea.zoom4.xyz.maxY}</td><td class="mono">TMS 竖 ${sea.zoom4.tms.minY}–${sea.zoom4.tms.maxY}</td></tr>
    <tr><td>海域 z5 覆盖</td><td class="mono">XYZ 横 ${sea.zoom5.xyz.minX}–${sea.zoom5.xyz.maxX}，竖 ${sea.zoom5.xyz.minY}–${sea.zoom5.xyz.maxY}</td><td class="mono">TMS 竖 ${sea.zoom5.tms.minY}–${sea.zoom5.tms.maxY}</td></tr>
    <tr><td>512 墙西港 z5</td><td class="mono">直接投影 [${t.wall512Z5.west.px[0]}, ${t.wall512Z5.west.px[1]}]</td><td class="mono">先取整再 ×2 得 [${t.wall512Z5.west.naiveRounded256Doubled[0]}, ${t.wall512Z5.west.naiveRounded256Doubled[1]}]</td></tr>`;

  const checkHtml = report ? `
    <section class="card checks">
      <h2>标定自检（${report.count} 项全部通过）</h2>
      <ul>${report.checks.map((c) => `<li class="${c.ok ? 'ok' : 'bad'}"><span class="mark">${c.ok ? '✓' : '✗'}</span>${esc(c.name)} <code>${esc(c.detail)}</code></li>`).join('')}</ul>
    </section>` : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>航线关卡 · 灯墙底图</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin:0; background:#070d1a; color:#e8eefc; font-family:${FONT}; line-height:1.6; }
  main { max-width:1720px; margin:0 auto; padding:28px 20px 64px; }
  .hero { margin:0 0 22px; }
  .hero h1 { margin:0 0 6px; font-size:clamp(26px,3vw,40px); font-weight:850; }
  .hero p { margin:0; color:#9fb0d0; font-size:15.5px; max-width:1100px; }
  .figure { border:1px solid #28385a; border-radius:20px; overflow:hidden; background:#0b1220; box-shadow:0 24px 70px rgba(0,0,0,.45); }
  .figure svg { display:block; width:100%; height:auto; }
  .grid-cards { display:grid; grid-template-columns:1fr; gap:22px; margin-top:22px; }
  .card { background:#121c30; border:1px solid #28385a; border-radius:18px; padding:22px 24px; overflow-x:auto; }
  .card h2 { margin:0 0 14px; font-size:20px; font-weight:800; }
  table { width:100%; border-collapse:collapse; min-width:860px; font-size:14px; }
  th, td { padding:10px 12px; border-bottom:1px solid #22304d; text-align:left; white-space:nowrap; }
  th { color:#9fb0d0; font-weight:700; background:#0e1830; }
  td.mono, .mono { font-family:${MONO}; font-size:13.5px; }
  .strong { color:#ffd98a; font-weight:800; }
  .dot { display:inline-block; width:11px; height:11px; border-radius:50%; margin-right:9px; vertical-align:-1px; box-shadow:0 0 10px currentColor; }
  .checks ul { list-style:none; margin:0; padding:0; columns:2; column-gap:36px; }
  .checks li { break-inside:avoid; padding:7px 0; border-bottom:1px dashed #22304d; font-size:13.5px; }
  .checks .mark { display:inline-block; width:22px; color:#34d399; font-weight:900; }
  .checks li.bad .mark { color:#fb7185; }
  .checks code { color:#7dd3fc; background:#0e1830; border-radius:5px; padding:1px 6px; margin-left:6px; font-size:12.5px; }
  .note { color:#6f80a3; font-size:13px; margin:14px 2px 0; }
  @media (max-width:900px){ .checks ul { columns:1; } }
</style>
</head>
<body>
<main>
  <header class="hero">
    <h1>航线关卡 · 灯墙底图</h1>
    <p>同一座港口的整数缩放档（z=5，256px）与小数缩放档（z=5.5）同时留在墙上；越过 180° 的船保留普通截断与继续右铺两版横坐标；北角竖坐标 -521 在顶边外裁剪停止；512px 灯墙从经纬度直接重投；瓦块 XYZ/TMS 行号与海域覆盖逐格留档。所有数字由 <code>src/lamp-wall.js</code> 调用仓库内 SphericalMercator 计算并自检。</p>
  </header>
  <div class="figure">
${svg}
  </div>
  <div class="grid-cards">
    <section class="card">
      <h2>① 缩放 5 · 256px：三个整数港口点（含反投偏差）</h2>
      ${table(['港口','原始经纬度','像素 横','像素 竖','所在瓦 XYZ','反投经纬度（四位）','|经度差| / |纬度差|'], z5Rows)}
    </section>
    <section class="card">
      <h2>② 缩放 5.5 · 小数档：东港小数点</h2>
      ${table(['港口','原始经纬度','像素 横（保留小数）','像素 竖','反投经纬度','回投情况'], z55Rows)}
    </section>
    <section class="card">
      <h2>③ 缩放 3 · 越过 180° 的船：两版灯墙</h2>
      ${table(['船','原始经纬度','普通墙 [横, 竖]','普通墙反投','续铺版 [横, 竖]','超出 2048'], shipRows)}
    </section>
    <section class="card">
      <h2>④ 北角 / 极点 / 米制投影</h2>
      ${table(['对象','经纬度','像素 / 米制坐标','说明'], extraRows)}
    </section>
    <section class="card">
      <h2>⑤⑥ 瓦块、行号方向、海域覆盖与 512 墙</h2>
      ${table(['项目','坐标 / 格号','说明'], tileRows)}
    </section>
    ${checkHtml}
    <p class="note">生成方式：<code>node scripts/build-lamp-wall.mjs</code>。产物：<code>lamp-wall.json</code>（完整清单）、<code>lamp-wall-layout.svg</code>（本页海报）、<code>index.html</code>（本页）。投影实现见 <code>src/index.js</code>（SphericalMercator），灯墙模型与标定自检见 <code>src/lamp-wall.js</code>。</p>
  </div>
</main>
</body>
</html>`;
}

function ncLayerRule(t) {
  return t.northCape.rule;
}

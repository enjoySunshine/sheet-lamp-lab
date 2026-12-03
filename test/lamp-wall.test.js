import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SphericalMercator,
  LampWall,
  buildLampWall,
  rawPixel,
  clipToWall,
  renderLampWallSvg,
  renderLampWallHtml,
} from '../src/index.js';

const f4 = (n) => Number(n.toFixed(4));
const approx = (a, b, tol = 5e-5) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b} (±${tol})`);

test('题面标定：缩放 5 / 256px 的三个整数港口点', () => {
  const sm = new SphericalMercator();
  assert.deepEqual(sm.px([-122.4, 37.8], 5), [1311, 3166]); // 西港
  assert.deepEqual(sm.px([139.7, 35.6], 5), [7275, 3228]); // 东港
  assert.deepEqual(sm.px([18.5, -33.9], 5), [4517, 4917]); // 南港
  assert.equal(256 * 2 ** 5, 8192); // 世界横宽 = 256 × 32
});

test('题面标定：整数点投回经纬度的偏差', () => {
  const sm = new SphericalMercator();
  const wBack = sm.ll([1311, 3166], 5).map(f4);
  const eBack = sm.ll([7275, 3228], 5).map(f4);
  assert.deepEqual(wBack, [-122.3877, 37.7881]);
  assert.deepEqual(eBack, [139.7021, 35.6037]);
  approx(Math.abs(f4(sm.ll([1311, 3166], 5)[0] + 122.4)), 0.0123, 1e-9);
  approx(Math.abs(f4(sm.ll([1311, 3166], 5)[1] - 37.8)), 0.0119, 1e-9);
  approx(Math.abs(f4(sm.ll([7275, 3228], 5)[0] - 139.7)), 0.0021, 1e-9);
  approx(Math.abs(f4(sm.ll([7275, 3228], 5)[1] - 35.6)), 0.0037, 1e-9);
});

test('题面标定：东港缩放 5 取整前的小数与取整差', () => {
  const raw = rawPixel(139.7, 35.6, 5);
  assert.equal(raw[0].toFixed(4), '7274.9511');
  assert.equal(raw[1].toFixed(4), '3228.1041');
  assert.ok(Math.abs((7275 - raw[0]) - 0.0489) < 5e-5);
  const wRaw = rawPixel(-122.4, 37.8, 5);
  assert.equal(wRaw[0].toFixed(4), '1310.7200');
});

test('题面标定：缩放 5.5 小数档保留小数并严格回投', () => {
  const sm = new SphericalMercator();
  const e = sm.px([139.7, 35.6], 5.5);
  assert.equal(e[0].toFixed(4), '10288.3345');
  assert.equal(e[1].toFixed(4), '4565.2286');
  assert.ok(e[0] % 1 !== 0 && e[1] % 1 !== 0, '小数档不得取整');
  const back = sm.ll(e, 5.5);
  assert.ok(Math.abs(back[0] - 139.7) < 1e-9);
  assert.ok(Math.abs(back[1] - 35.6) < 1e-9);
  const w = sm.px([-122.4, 37.8], 5.5);
  assert.equal(w[0].toFixed(4), '1853.6380');
  assert.equal(w[1].toFixed(4), '4476.9148');
});

test('题面标定：越过 180 的船在两版灯墙上的横坐标', () => {
  const sm = new SphericalMercator();
  const smAnti = new SphericalMercator({ antimeridian: true });
  assert.equal(256 * 2 ** 3, 2048);

  // 船 (190, 12)
  assert.deepEqual(sm.px([190, 12], 3), [2048, 955]); // 普通墙压在 2048
  assert.deepEqual(smAnti.px([190, 12], 3), [2105, 955]); // 继续右铺
  assert.equal(2105 - 2048, 57);
  const back1 = sm.ll([2048, 955], 3).map(f4);
  assert.deepEqual(back1, [180, 12.0393]);

  // 船 (210, -8)
  assert.deepEqual(sm.px([210, -8], 3), [2048, 1070]);
  assert.deepEqual(smAnti.px([210, -8], 3), [2219, 1070]);
  assert.equal(2219 - 2048, 171);
  const back2 = sm.ll([2048, 1070], 3).map(f4);
  assert.deepEqual(back2, [180, -8.0592]);
});

test('题面标定：北角 -521 顶边外停止；极点 -590 与反投', () => {
  const sm = new SphericalMercator();
  assert.deepEqual(sm.px([10, 89], 3), [1081, -521]);
  const clip = clipToWall([1081, -521], 2048, 2048);
  assert.equal(clip.overflow.top, 521);
  assert.deepEqual(clip.clippedEdges, ['top']);
  assert.equal(clip.drawY, 0); // 绘制贴到顶边即停

  assert.deepEqual(sm.px([10, 90], 3), [1081, -590]);
  assert.deepEqual(sm.ll([1081, -590], 3).map(f4), [10.0195, 89.1897]);
});

test('题面标定：米制投影对照', () => {
  const sm = new SphericalMercator();
  assert.deepEqual(sm.forward([10, 89]).map(f4), [1113194.9079, 20037508.3428]);
  assert.deepEqual(sm.forward([-122.4, 37.8]).map(f4), [-13625505.6731, 4551210.9197]);
  const back = sm.inverse(sm.forward([-122.4, 37.8]));
  approx(back[0], -122.4, 1e-8);
  approx(back[1], 37.8, 1e-8);
});

test('题面标定：第 6 列第 9 行 z5 样例瓦 XYZ / TMS', () => {
  const sm = new SphericalMercator();
  assert.deepEqual(
    sm.bbox(6, 9, 5, false, 'WGS84').map(f4),
    [-112.5, 55.7766, -101.25, 61.6064],
  );
  assert.deepEqual(
    sm.bbox(6, 9, 5, true, 'WGS84').map(f4),
    [-112.5, -61.6064, -101.25, -55.7766],
  );
});

test('题面标定：海域 [-10,20,15,48] 的盖瓦范围', () => {
  const sm = new SphericalMercator();
  const sea = [-10, 20, 15, 48];
  assert.deepEqual(sm.xyz(sea, 4, false, 'WGS84'), { minX: 7, minY: 5, maxX: 8, maxY: 7 });
  assert.deepEqual(sm.xyz(sea, 4, true, 'WGS84'), { minX: 7, minY: 8, maxX: 8, maxY: 10 });
  assert.deepEqual(sm.xyz(sea, 5, false, 'WGS84'), { minX: 15, minY: 11, maxX: 17, maxY: 14 });
});

test('题面标定：512px 墙 z5 西港直接投影 [2621,6331]，不二次取整', () => {
  const sm512 = new SphericalMercator({ size: 512 });
  assert.deepEqual(sm512.px([-122.4, 37.8], 5), [2621, 6331]);
  const raw512 = rawPixel(-122.4, 37.8, 5, 512);
  assert.equal(raw512[0].toFixed(4), '2621.4400');
  assert.ok(Math.abs(raw512[1] - 6331.3136) < 5e-5);
  // 先收 1311/3166 再乘 2 是错误路径
  assert.deepEqual([1311 * 2, 3166 * 2], [2622, 6332]);
  assert.deepEqual([2621 - 2622, 6331 - 6332], [-1, -1]);
});

test('LampWall.buildLayout + verify：全部标定项通过且清单可序列化', () => {
  const { layout, report } = buildLampWall();
  assert.equal(report.ok, true);
  assert.ok(report.count >= 30, `自检项数 ${report.count}`);
  for (const c of report.checks) assert.ok(c.ok, `自检失败：${c.name} ${c.detail}`);
  assert.doesNotThrow(() => JSON.stringify(layout));

  const t = layout.tiers;
  assert.deepEqual(t.z5Integer.lamps.map((l) => l.px), [
    [1311, 3166],
    [7275, 3228],
    [4517, 4917],
  ]);
  assert.deepEqual(t.z55Fractional.lamps.find((l) => l.id === 'east').px4, [10288.3345, 4565.2286]);
  assert.deepEqual(t.z3Normal.ships[0].px, [2048, 955]);
  assert.deepEqual(t.z3Continue.ships[0].px, [2105, 955]);
  assert.deepEqual(t.northCape.northCape.px, [1081, -521]);

  // 直接使用类也可以重复自检
  const wall = new LampWall();
  assert.doesNotThrow(() => wall.verify());
});

test('渲染产物：SVG 海报与 HTML 包含全部留档数字', () => {
  const { layout } = buildLampWall();
  const svg = renderLampWallSvg(layout);
  const html = renderLampWallHtml(layout, svg);
  for (const needle of [
    '1311', '3166', '7275', '3228', '4517', '4917',
    '10288.3345', '4565.2286', '1853.6380', '4476.9148',
    '7274.9511', '3228.1041', '1310.7200',
    '2048', '2105', '2219', '955', '1070', '57', '171',
    '-521', '-590', '10.0195', '89.1897',
    '1113194.9079', '20037508.3428', '-13625505.6731', '4551210.9197',
    '-112.5', '55.7766', '-101.25', '61.6064',
    '-61.6064', '-55.7766',
    '2621', '6331', '2622', '6332', '2621.4400',
    '7–8', '5–7', '8–10', '15–17', '11–14',
    '12.0393', '-8.0592', '122.3877', '37.7881', '139.7021', '35.6037',
  ]) {
    assert.ok(svg.includes(needle) || html.includes(needle), `产物缺少标定值：${needle}`);
  }
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.ok(html.includes('<!doctype html>') && html.includes(svg));
  // 每个面板都闭合
  assert.equal((svg.match(/<g transform="/g) || []).length >= 7, true);
});

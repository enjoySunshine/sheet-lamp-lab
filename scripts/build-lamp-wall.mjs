#!/usr/bin/env node
/**
 * 灯墙底图构建入口。
 *
 *   node scripts/build-lamp-wall.mjs
 *
 * 流程：
 *   1. 用 src/lamp-wall.js 的 LampWall 按题面全部档位落点组装清单；
 *   2. 按题面标定值逐项自检（任一不符直接非零退出）；
 *   3. 写出 lamp-wall.json（完整清单）、lamp-wall-layout.svg（海报）、index.html（可浏览页）。
 *
 * 该脚本不依赖任何第三方包，可在干净的 Node 22 环境直接运行。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LampWall, renderLampWallSvg, renderLampWallHtml } from '../src/index.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, '..');

const wall = new LampWall();
const layout = wall.buildLayout();
const report = wall.verify(layout);

const svg = renderLampWallSvg(layout);
const html = renderLampWallHtml(layout, svg, report);

mkdirSync(rootDir, { recursive: true });
writeFileSync(resolve(rootDir, 'lamp-wall.json'), `${JSON.stringify(layout, null, 2)}\n`, 'utf8');
writeFileSync(resolve(rootDir, 'lamp-wall-layout.svg'), `${svg}\n`, 'utf8');
writeFileSync(resolve(rootDir, 'index.html'), `${html}\n`, 'utf8');

console.log(`灯墙标定自检通过：${report.count} 项`);
console.log('已写出：');
console.log('  lamp-wall.json        —— 全档位落点 / 反投 / 裁剪 / 瓦块清单');
console.log('  lamp-wall-layout.svg  —— 灯墙底图海报（六面板 + 验收清单）');
console.log('  index.html            —— 内嵌海报与数据表的浏览页');

const z5 = Object.fromEntries(layout.tiers.z5Integer.lamps.map((l) => [l.id, l.px]));
const e55 = layout.tiers.z55Fractional.lamps.find((l) => l.id === 'east');
const s1n = layout.tiers.z3Normal.ships[0];
const s1c = layout.tiers.z3Continue.ships[0];
const nc = layout.tiers.northCape.northCape;
console.log('');
console.log('四条留档不变量：');
console.log(`  z5 整数三港   西 ${JSON.stringify(z5.west)} 东 ${JSON.stringify(z5.east)} 南 ${JSON.stringify(z5.south)}`);
console.log(`  z5.5 东港小数 ${JSON.stringify(e55.px4)}（原值 ${e55.pxText.join(', ')}）`);
console.log(`  190,12 船两版 普通 ${JSON.stringify(s1n.px)} / 续铺 ${JSON.stringify(s1c.px)}`);
console.log(`  北角顶边外    ${JSON.stringify(nc.px)}，裁剪边 ${nc.clip.clippedEdges.join('+')}，top 溢出 ${nc.clip.overflow.top}`);

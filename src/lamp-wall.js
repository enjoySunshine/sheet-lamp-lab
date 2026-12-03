import { SphericalMercator } from './index.js';

/**
 * sheet-lamp-lab —— 灯墙底图模型
 *
 * 同一座港口在「整数缩放」与「带小数缩放」下投出的格子不同；
 * 灯墙把每一档的落点都原样留住，再由渲染层按灯墙边界裁剪。
 *
 * 所有投影计算都委托给 SphericalMercator（与仓库自带测试同一套实现），
 * 本模块只负责：
 *   1. 登记关卡里的港口 / 船 / 北角 / 海域 / 样例瓦；
 *   2. 按每一档灯墙的配置（256 / 512 像素、整数 / 小数缩放、是否越过 180）落点；
 *   3. 记录取整前后、反投偏差、越界裁剪、XYZ/TMS 行号换算；
 *   4. 用题面给出的标定值做自检（verifyLampWall）。
 */

export const D2R = Math.PI / 180;

/** 题面给定的全部地理实体（坐标即原始经纬度）。 */
export const WALL_ENTITIES = Object.freeze({
  tileSize: 256,
  largeTileSize: 512,
  harbors: [
    { id: 'west', name: '西港', lon: -122.4, lat: 37.8 },
    { id: 'east', name: '东港', lon: 139.7, lat: 35.6 },
    { id: 'south', name: '南港', lon: 18.5, lat: -33.9 },
  ],
  ships: [
    { id: 'ship-190', name: '越界船甲', lon: 190, lat: 12, note: '越过经度 180' },
    { id: 'ship-210', name: '越界船乙', lon: 210, lat: -8, note: '越过经度 180' },
  ],
  northCape: { id: 'north-cape', name: '北角', lon: 10, lat: 89 },
  pole: { id: 'pole', name: '北极点', lon: 10, lat: 90 },
  sea: { id: 'sea', name: '海域', bbox: [-10, 20, 15, 48] },
  sampleTile: { col: 6, row: 9, zoom: 5 },
});

/** 保留四位小数（与题面展示口径一致）。 */
export function round4(value) {
  return Number(value.toFixed(4));
}

export function fixed4(value) {
  return value.toFixed(4);
}

/**
 * 未取整的像素坐标。
 * 与 SphericalMercator#px 的小数缩放分支同一公式；整数缩放分支在库内部
 * 直接 Math.round，这里把「取整前」的原始值单独算出来用于标定对照。
 */
export function rawPixel(lon, lat, zoom, tileSize = WALL_ENTITIES.tileSize) {
  const size = tileSize * Math.pow(2, zoom);
  const d = size / 2;
  const bc = size / 360;
  const cc = size / (2 * Math.PI);
  const f = Math.min(Math.max(Math.sin(lat * D2R), -0.9999), 0.9999);
  const x = d + lon * bc;
  const y = d + 0.5 * Math.log((1 + f) / (1 - f)) * -cc;
  return [x, y];
}

/**
 * 灯墙边界裁剪信息。
 * 库的 px 只对 x/y 上界做截断（y<0 的回填写法在源码里是注释掉的），
 * 所以北角的竖坐标 -521 会原样保留；渲染时由灯墙顶边把画到外面的部分裁掉，
 * 即「这一格画出顶边外面就停」。
 */
export function clipToWall([x, y], width, height) {
  const overflow = {
    top: Math.max(0, -y),
    bottom: Math.max(0, y - height),
    left: Math.max(0, -x),
    right: Math.max(0, x - width),
  };
  const clippedEdges = Object.keys(overflow).filter((edge) => overflow[edge] > 0);
  return {
    width,
    height,
    overflow,
    clippedEdges,
    onWall: clippedEdges.length === 0,
    // 绘制时贴到墙内的坐标（真正的落点仍以 x/y 为准）。
    drawX: Math.min(Math.max(x, 0), width),
    drawY: Math.min(Math.max(y, 0), height),
  };
}

function near(actual, expected, tol = 5e-5) {
  return typeof expected === 'number'
    && Number.isFinite(actual)
    && Math.abs(actual - expected) <= tol;
}

/**
 * LampWall：按灯墙档位落点并组装整面墙的清单。
 *
 * @example
 * const wall = new LampWall();
 * const layout = wall.buildLayout();
 * wall.verify(layout); // 标定不符时抛错
 */
export class LampWall {
  constructor(options = {}) {
    this.tileSize = options.size ?? WALL_ENTITIES.tileSize;
    this.sm = new SphericalMercator({ size: this.tileSize });
    this.smContinue = new SphericalMercator({
      size: this.tileSize,
      antimeridian: true,
    });
    this.smLarge = new SphericalMercator({ size: WALL_ENTITIES.largeTileSize });
  }

  /** 某一档灯墙上的落点（整数缩放自动取整，小数缩放保留小数）。 */
  place(lon, lat, zoom, { continuePastAntimeridian = false, large = false } = {}) {
    const sm = large ? this.smLarge : continuePastAntimeridian ? this.smContinue : this.sm;
    const tileSize = large ? WALL_ENTITIES.largeTileSize : this.tileSize;
    const px = sm.px([lon, lat], zoom);
    return {
      lon,
      lat,
      zoom,
      tileSize,
      rounding: Number.isInteger(zoom) ? 'round' : 'decimal',
      px,
      x: px[0],
      y: px[1],
    };
  }

  tileBBox(col, row, zoom, tmsStyle = false) {
    return this.sm.bbox(col, row, zoom, tmsStyle, 'WGS84');
  }

  coveredTiles(bbox, zoom, tmsStyle = false) {
    return this.sm.xyz(bbox, zoom, tmsStyle, 'WGS84');
  }

  toMeters(lon, lat) {
    return this.sm.forward([lon, lat]);
  }

  fromMeters(x, y) {
    return this.sm.inverse([x, y]);
  }

  /** 组装题面要求的整面灯墙清单（纯数据，可 JSON 序列化）。 */
  buildLayout() {
    const { harbors, ships, northCape, pole, sea, sampleTile } = WALL_ENTITIES;
    const world5 = this.tileSize * 2 ** 5; // 8192

    // ---- 档位一：缩放 5、256 像素墙，三个整数港口点 ----
    const z5Lamps = harbors.map((h) => {
      const placed = this.place(h.lon, h.lat, 5);
      const back = this.sm.ll(placed.px, 5);
      const raw = rawPixel(h.lon, h.lat, 5, this.tileSize);
      return {
        id: h.id,
        name: h.name,
        lon: h.lon,
        lat: h.lat,
        zoom: 5,
        tileSize: this.tileSize,
        px: placed.px,
        tile: {
          xyz: [Math.floor(placed.x / this.tileSize), Math.floor(placed.y / this.tileSize)],
          tms: [Math.floor(placed.x / this.tileSize), 2 ** 5 - 1 - Math.floor(placed.y / this.tileSize)],
        },
        rawBeforeRound: raw.map((v) => Number(v.toFixed(6))),
        rawBeforeRound4: raw.map(fixed4),
        inverse: back.map((v) => Number(v.toFixed(6))),
        inverse4: back.map(round4),
        drift4: [round4(back[0] - h.lon), round4(back[1] - h.lat)],
      };
    });

    // ---- 档位二：缩放 5.5 小数档，东港小数点原样保留 ----
    const z55Lamps = [harbors[1], harbors[0]].map((h) => {
      const placed = this.place(h.lon, h.lat, 5.5);
      const back = this.sm.ll(placed.px, 5.5);
      return {
        id: h.id,
        name: h.name,
        lon: h.lon,
        lat: h.lat,
        zoom: 5.5,
        tileSize: this.tileSize,
        px: placed.px.map((v) => Number(v.toFixed(6))),
        px4: placed.px.map(round4),
        pxText: placed.px.map(fixed4),
        inverse: back.map((v) => Number(v.toFixed(10))),
        inverseExact: Math.abs(back[0] - h.lon) < 1e-9 && Math.abs(back[1] - h.lat) < 1e-9,
      };
    });

    // ---- 档位三：缩放 3，越过 180 的船，普通墙截断版 ----
    const z3NormalShips = ships.map((s) => {
      const placed = this.place(s.lon, s.lat, 3);
      const roundedUnclamped = rawPixel(s.lon, s.lat, 3, this.tileSize).map(Math.round);
      const back = this.sm.ll(placed.px, 3);
      return {
        id: s.id,
        name: s.name,
        lon: s.lon,
        lat: s.lat,
        zoom: 3,
        px: placed.px,
        roundedUnclamped,
        clampedAtWorldEdge: placed.x === this.tileSize * 2 ** 3,
        inverse: back.map((v) => Number(v.toFixed(6))),
        inverse4: back.map(round4),
      };
    });

    // ---- 档位四：同一艘船，跨过 180 继续往右铺的那一版 ----
    const z3ContinueShips = ships.map((s) => {
      const placed = this.place(s.lon, s.lat, 3, { continuePastAntimeridian: true });
      const worldWidth = this.tileSize * 2 ** 3;
      return {
        id: s.id,
        name: s.name,
        lon: s.lon,
        lat: s.lat,
        zoom: 3,
        antimeridian: true,
        px: placed.px,
        overshoot: placed.x - worldWidth,
      };
    });

    // ---- 北角 / 极点：竖坐标落在顶边外面 ----
    const ncPlaced = this.place(northCape.lon, northCape.lat, 3);
    const polePlaced = this.place(pole.lon, pole.lat, 3);
    const z3World = this.tileSize * 2 ** 3;
    const northCapeLayer = {
      northCape: {
        ...ncPlaced,
        clip: clipToWall(ncPlaced.px, z3World, z3World),
        inverseOfRounded: this.sm.ll(ncPlaced.px, 3).map((v) => Number(v.toFixed(6))),
      },
      pole: {
        ...polePlaced,
        clip: clipToWall(polePlaced.px, z3World, z3World),
        inverse: this.sm.ll(polePlaced.px, 3).map((v) => Number(v.toFixed(6))),
        inverse4: this.sm.ll(polePlaced.px, 3).map(round4),
      },
      rule: '负 y 不回填空 0；落点保留 -521，绘制时由灯墙顶边裁剪，画出顶边外面即停。',
    };

    // ---- 512 像素灯墙：缩放 5 西港必须直接投影，不能先取整再乘 2 ----
    const w512 = this.place(-122.4, 37.8, 5, { large: true });
    const w512Raw = rawPixel(-122.4, 37.8, 5, WALL_ENTITIES.largeTileSize);
    const west256 = z5Lamps.find((l) => l.id === 'west');
    const z512Layer = {
      tileSize: WALL_ENTITIES.largeTileSize,
      zoom: 5,
      worldSize: WALL_ENTITIES.largeTileSize * 2 ** 5,
      west: {
        px: w512.px,
        rawBeforeRound: w512Raw.map((v) => Number(v.toFixed(6))),
        rawText: w512Raw.map(fixed4),
        naiveRounded256Doubled: [west256.px[0] * 2, west256.px[1] * 2],
        directVsNaive: [w512.px[0] - west256.px[0] * 2, w512.px[1] - west256.px[1] * 2],
        rule: '先在 256 档收成 1311/3166 再乘 2 会得到 2622/6332；512 档直接投影是 2621/6331，两轴都少 1。',
      },
    };

    // ---- 瓦块：样例瓦 bbox + 海域覆盖范围（XYZ 顶起 / TMS 底起） ----
    const tileBBoxXyz = this.tileBBox(sampleTile.col, sampleTile.row, sampleTile.zoom, false);
    const tileBBoxTms = this.tileBBox(sampleTile.col, sampleTile.row, sampleTile.zoom, true);
    const seaZ4Xyz = this.coveredTiles(sea.bbox, 4, false);
    const seaZ4Tms = this.coveredTiles(sea.bbox, 4, true);
    const seaZ5Xyz = this.coveredTiles(sea.bbox, 5, false);
    const seaZ5Tms = this.coveredTiles(sea.bbox, 5, true);
    const tilesLayer = {
      sampleTile: {
        col: sampleTile.col,
        row: sampleTile.row,
        zoom: sampleTile.zoom,
        xyz: {
          bbox: tileBBoxXyz.map((v) => Number(v.toFixed(6))),
          bbox4: tileBBoxXyz.map(round4),
        },
        tms: {
          row: 2 ** sampleTile.zoom - 1 - sampleTile.row,
          bbox: tileBBoxTms.map((v) => Number(v.toFixed(6))),
          bbox4: tileBBoxTms.map(round4),
        },
      },
      sea: {
        bbox: sea.bbox,
        zoom4: { xyz: seaZ4Xyz, tms: seaZ4Tms },
        zoom5: { xyz: seaZ5Xyz, tms: seaZ5Tms },
      },
    };

    // ---- 米制投影对照 ----
    const ncMeters = this.toMeters(10, 89);
    const westMeters = this.toMeters(-122.4, 37.8);
    const metersLayer = {
      northCape: { xy: ncMeters.map((v) => Number(v.toFixed(4))), text: ncMeters.map(fixed4) },
      west: {
        xy: westMeters.map((v) => Number(v.toFixed(4))),
        text: westMeters.map(fixed4),
        backToLonLat: this.fromMeters(westMeters[0], westMeters[1]).map((v) => Number(v.toFixed(10))),
      },
    };

    return {
      meta: {
        project: 'sheet-lamp-lab',
        artifact: 'lamp-wall',
        projection: 'Spherical Mercator (EPSG:3857 / 900913)',
        tileSize: this.tileSize,
        largeTileSize: WALL_ENTITIES.largeTileSize,
        worldWidthZ5: world5,
        worldWidthZ3: this.tileSize * 2 ** 3,
      },
      harbors: harbors.map((h) => ({ ...h })),
      tiers: {
        z5Integer: {
          id: 'z5-integer-256',
          label: '缩放 5 · 256px · 整数格子',
          zoom: 5,
          tileSize: this.tileSize,
          worldSize: world5,
          rounding: 'round',
          lamps: z5Lamps,
        },
        z55Fractional: {
          id: 'z5.5-fractional-256',
          label: '缩放 5.5 · 256px · 小数格子',
          zoom: 5.5,
          tileSize: this.tileSize,
          worldSize: this.tileSize * 2 ** 5.5,
          rounding: 'decimal',
          lamps: z55Lamps,
        },
        z3Normal: {
          id: 'z3-normal-256',
          label: '缩放 3 · 普通灯墙 · 180° 截断',
          zoom: 3,
          tileSize: this.tileSize,
          worldSize: z3World,
          antimeridian: false,
          ships: z3NormalShips,
        },
        z3Continue: {
          id: 'z3-continue-256',
          label: '缩放 3 · 跨 180 继续右铺',
          zoom: 3,
          tileSize: this.tileSize,
          worldSize: z3World,
          antimeridian: true,
          expansion: 2,
          clampWidth: z3World * 2,
          ships: z3ContinueShips,
        },
        northCape: northCapeLayer,
        wall512Z5: z512Layer,
        tiles: tilesLayer,
        meters: metersLayer,
      },
    };
  }

  /**
   * 按题面标定值逐项自检。任一不符即抛出包含全部失败项的错误。
   * @returns {{ ok: true, checks: Array<{name:string, ok:boolean, detail:string}> }}
   */
  verify(layout = this.buildLayout()) {
    const t = layout.tiers;
    const checks = [];
    const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });
    const eq = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);

    // 世界宽
    add('缩放5 世界横宽 = 256×32 = 8192', t.z5Integer.worldSize === 8192, String(t.z5Integer.worldSize));
    add('缩放3 世界横宽 = 256×8 = 2048', t.z3Normal.worldSize === 2048, String(t.z3Normal.worldSize));

    // 三个整数港口点
    const z5 = Object.fromEntries(t.z5Integer.lamps.map((l) => [l.id, l.px]));
    add('西港 z5 整数点 = [1311, 3166]', eq(z5.west, [1311, 3166]), JSON.stringify(z5.west));
    add('东港 z5 整数点 = [7275, 3228]', eq(z5.east, [7275, 3228]), JSON.stringify(z5.east));
    add('南港 z5 整数点 = [4517, 4917]', eq(z5.south, [4517, 4917]), JSON.stringify(z5.south));

    // 反投偏差
    const w = t.z5Integer.lamps[0];
    const e = t.z5Integer.lamps[1];
    add('西港反投四位 = [-122.3877, 37.7881]', eq(w.inverse4, [-122.3877, 37.7881]), JSON.stringify(w.inverse4));
    add('西港经度差 0.0123 / 纬度差 0.0119',
      near(Math.abs(w.drift4[0]), 0.0123, 1e-9) && near(Math.abs(w.drift4[1]), 0.0119, 1e-9),
      JSON.stringify(w.drift4));
    add('东港反投四位 = [139.7021, 35.6037]', eq(e.inverse4, [139.7021, 35.6037]), JSON.stringify(e.inverse4));
    add('东港经度差 0.0021 / 纬度差 0.0037',
      near(Math.abs(e.drift4[0]), 0.0021, 1e-9) && near(Math.abs(e.drift4[1]), 0.0037, 1e-9),
      JSON.stringify(e.drift4));

    // 东港取整前
    add('东港 z5 取整前 = [7274.9511, 3228.1041]',
      eq(e.rawBeforeRound4, ['7274.9511', '3228.1041']), JSON.stringify(e.rawBeforeRound4));
    add('东港横取整差 7275-7274.9511 = 0.0489',
      near(e.px[0] - e.rawBeforeRound[0], 0.0489, 5e-5), String(e.px[0] - e.rawBeforeRound[0]));
    add('西港 z5 取整前横四位 = 1310.7200', eq(w.rawBeforeRound4[0], '1310.7200'), w.rawBeforeRound4[0]);

    // 5.5 小数档
    const e55 = t.z55Fractional.lamps.find((l) => l.id === 'east');
    const w55 = t.z55Fractional.lamps.find((l) => l.id === 'west');
    add('东港 z5.5 = [10288.3345, 4565.2286]（四位）',
      eq(e55.px4, [10288.3345, 4565.2286]), JSON.stringify(e55.px4));
    add('东港 z5.5 保留小数位（非整数）', e55.px[0] % 1 !== 0 && e55.px[1] % 1 !== 0, JSON.stringify(e55.px));
    add('东港 z5.5 反投严格回到 139.7 / 35.6', e55.inverseExact, JSON.stringify(e55.inverse));
    add('西港 z5.5 = [1853.6380, 4476.9148]（四位）',
      eq(w55.px4, [1853.638, 4476.9148]), JSON.stringify(w55.px4));

    // 越界船 · 普通版
    const s1n = t.z3Normal.ships[0];
    const s2n = t.z3Normal.ships[1];
    add('船(190,12) 普通墙 = [2048, 955]', eq(s1n.px, [2048, 955]), JSON.stringify(s1n.px));
    add('船(190,12) 反投 = [180, 12.0393]', eq(s1n.inverse4, [180, 12.0393]), JSON.stringify(s1n.inverse4));
    add('船(210,-8) 普通墙 = [2048, 1070]', eq(s2n.px, [2048, 1070]), JSON.stringify(s2n.px));
    add('船(210,-8) 反投 = [180, -8.0592]', eq(s2n.inverse4, [180, -8.0592]), JSON.stringify(s2n.inverse4));

    // 越界船 · 继续版
    const s1c = t.z3Continue.ships[0];
    const s2c = t.z3Continue.ships[1];
    add('船(190,12) 继续右铺 = [2105, 955]，超出 57',
      eq(s1c.px, [2105, 955]) && s1c.overshoot === 57, JSON.stringify({ px: s1c.px, overshoot: s1c.overshoot }));
    add('船(210,-8) 继续右铺 = [2219, 1070]，超出 171',
      eq(s2c.px, [2219, 1070]) && s2c.overshoot === 171, JSON.stringify({ px: s2c.px, overshoot: s2c.overshoot }));

    // 北角 / 极点
    const nc = t.northCape.northCape;
    const pole = t.northCape.pole;
    add('北角(10,89) z3 = [1081, -521]', eq(nc.px, [1081, -521]), JSON.stringify(nc.px));
    add('北角竖坐标停在顶边外（top 溢出 521，裁剪边 top）',
      nc.clip.overflow.top === 521 && eq(nc.clip.clippedEdges, ['top']),
      JSON.stringify(nc.clip));
    add('极点(10,90) z3 = [1081, -590]', eq(pole.px, [1081, -590]), JSON.stringify(pole.px));
    add('极点反投四位 = [10.0195, 89.1897]', eq(pole.inverse4, [10.0195, 89.1897]), JSON.stringify(pole.inverse4));
    add('北角米制 = [1113194.9079, 20037508.3428]',
      eq(t.meters.northCape.text, ['1113194.9079', '20037508.3428']), JSON.stringify(t.meters.northCape.text));
    add('西港米制 = [-13625505.6731, 4551210.9197]',
      eq(t.meters.west.text, ['-13625505.6731', '4551210.9197']), JSON.stringify(t.meters.west.text));
    add('西港米制反投仍为 [-122.4, 37.8]',
      near(t.meters.west.backToLonLat[0], -122.4, 1e-8) && near(t.meters.west.backToLonLat[1], 37.8, 1e-8),
      JSON.stringify(t.meters.west.backToLonLat));

    // 样例瓦
    const st = t.tiles.sampleTile;
    add('第6列第9行 z5 XYZ bbox4 = [-112.5, 55.7766, -101.25, 61.6064]',
      eq(st.xyz.bbox4, [-112.5, 55.7766, -101.25, 61.6064]), JSON.stringify(st.xyz.bbox4));
    add('同一块 TMS（底边数行号=22）bbox4 = [-112.5, -61.6064, -101.25, -55.7766]',
      st.tms.row === 22 && eq(st.tms.bbox4, [-112.5, -61.6064, -101.25, -55.7766]),
      JSON.stringify({ row: st.tms.row, bbox4: st.tms.bbox4 }));

    // 海域覆盖
    const sea = t.tiles.sea;
    add('海域 z4 XYZ 盖瓦 横7–8 竖5–7',
      eq(sea.zoom4.xyz, { minX: 7, minY: 5, maxX: 8, maxY: 7 }), JSON.stringify(sea.zoom4.xyz));
    add('海域 z4 TMS 竖变 8–10，横仍 7–8',
      eq(sea.zoom4.tms, { minX: 7, minY: 8, maxX: 8, maxY: 10 }), JSON.stringify(sea.zoom4.tms));
    add('海域 z5 XYZ 盖瓦 横15–17 竖11–14',
      eq(sea.zoom5.xyz, { minX: 15, minY: 11, maxX: 17, maxY: 14 }), JSON.stringify(sea.zoom5.xyz));

    // 512 墙
    const w512 = t.wall512Z5.west;
    add('512 墙缩放5 西港 = [2621, 6331]', eq(w512.px, [2621, 6331]), JSON.stringify(w512.px));
    add('512 档西港取整前 = [2621.4400, 6331.3136…]',
      w512.rawText[0] === '2621.4400' && near(w512.rawBeforeRound[1], 6331.3136, 5e-5),
      JSON.stringify(w512.rawText));
    add('先取整再乘2 得到 [2622, 6332]，比直接投影多 1',
      eq(w512.naiveRounded256Doubled, [2622, 6332]) && eq(w512.directVsNaive, [-1, -1]),
      JSON.stringify({ naive: w512.naiveRounded256Doubled, diff: w512.directVsNaive }));

    const failures = checks.filter((c) => !c.ok);
    if (failures.length) {
      const err = new Error(
        `灯墙标定自检失败 ${failures.length}/${checks.length} 项：\n`
          + failures.map((c) => `  ✗ ${c.name} —— ${c.detail}`).join('\n'),
      );
      err.checks = checks;
      throw err;
    }
    return { ok: true, count: checks.length, checks };
  }
}

/** 便捷工厂：建好墙、组装清单并自检。 */
export function buildLampWall(options = {}) {
  const wall = new LampWall(options);
  const layout = wall.buildLayout();
  const report = wall.verify(layout);
  return { wall, layout, report };
}

export default LampWall;

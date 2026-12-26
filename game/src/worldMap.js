// worldMap.js — the geography of Tilt Atlas: regions, height field, rivers, landmarks, route, craters and sockets.

export const WORLD = { width: 3400, height: 2200 };

export const REGIONS = [
  { id: 'salt', name: 'SALT FLATS', from: 0, to: 1150, ground: '#e6dcc2', shade: '#d4c5a3', accent: '#c9a86a' },
  { id: 'orchard', name: 'TERRACED ORCHARDS', from: 1150, to: 2300, ground: '#c8bd86', shade: '#a69a60', accent: '#7b8a46' },
  { id: 'quarry', name: 'SUNKEN QUARRY', from: 2300, to: 3400, ground: '#9a9a99', shade: '#777a7c', accent: '#5b6368' }
];

export function regionAt(x) {
  return x < 1150 ? REGIONS[0] : x < 2300 ? REGIONS[1] : REGIONS[2];
}

export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// A smooth analytic height field shared by the terrain shading, contour minimap and rolling physics.
export function heightAt(x, y) {
  let h = 0.55 * Math.sin(x / 260) * Math.cos(y / 230) + 0.28 * Math.sin((x + y) / 190);
  if (x > 1150 && x < 2300) {
    const t = (x - 1150) / 150;
    h += 0.8 * (Math.floor(t) + smoothstep(0.62, 0.98, t - Math.floor(t)));
    h += 0.18 * Math.sin(y / 130);
  } else if (x >= 2300) {
    const bench = Math.floor((x - 2300) / 170);
    h -= 1.1 + 0.55 * bench;
    h += 0.22 * Math.cos(y / 160);
  } else {
    h += 0.12 * Math.sin(y / 95);
  }
  for (const c of CRATERS) {
    const dx = x - c.x, dy = y - c.y;
    h -= 2.1 * Math.exp(-(dx * dx + dy * dy) / (2 * 155 * 155));
  }
  for (const s of SOCKETS) {
    const dx = x - s.x, dy = y - s.y;
    h -= 1.3 * Math.exp(-(dx * dx + dy * dy) / (2 * 95 * 95));
  }
  return h;
}

export function slopeAt(x, y) {
  const e = 8;
  return {
    gx: (heightAt(x + e, y) - heightAt(x - e, y)) / (2 * e),
    gy: (heightAt(x, y + e) - heightAt(x, y - e)) / (2 * e)
  };
}

export function smoothstep(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// The brine river runs diagonally through all three regions; its centreline bends with the terrain.
export function riverCenter(y) {
  return 240 + y * 0.82 + 130 * Math.sin(y / 290) + 60 * Math.cos(y / 130);
}

export function riverDistance(x, y) {
  return Math.abs(x - riverCenter(y)) / Math.sqrt(1 + 0.82 * 0.82);
}

export const LANDMARKS = [
  { x: 320, y: 1760, name: 'SALT KILN', kind: 'kiln' },
  { x: 1240, y: 690, name: 'BRINE WEIR', kind: 'weir' },
  { x: 1480, y: 1650, name: 'TERRACE STEPS', kind: 'terrace' },
  { x: 2290, y: 930, name: 'CEDAR VIADUCT', kind: 'viaduct' },
  { x: 3050, y: 390, name: 'QUARRY HEADFRAME', kind: 'headframe' },
  { x: 2580, y: 1860, name: 'BASIN SLUICE', kind: 'sluice' }
];

// The visible route line: crater -> socket -> next crater -> next socket, through the landmarks.
export const ROUTE = [
  { x: 320, y: 1760 }, { x: 480, y: 1210 }, { x: 620, y: 820 },
  { x: 820, y: 1080 }, { x: 980, y: 1180 }, { x: 1240, y: 690 },
  { x: 1750, y: 520 }, { x: 1880, y: 980 }, { x: 2050, y: 1380 },
  { x: 2290, y: 930 }, { x: 2750, y: 620 }, { x: 2960, y: 1120 },
  { x: 3130, y: 1580 }
];

export const CRATERS = [
  { id: 0, region: 'SALT', x: 620, y: 820, radius: 170 },
  { id: 1, region: 'ORCHARD', x: 1750, y: 520, radius: 170 },
  { id: 2, region: 'QUARRY', x: 2750, y: 620, radius: 170 }
];

export const SOCKETS = [
  { id: 0, region: 'SALT', x: 980, y: 1180, radius: 66, needs: 0 },
  { id: 1, region: 'ORCHARD', x: 2050, y: 1380, radius: 66, needs: 1 },
  { id: 2, region: 'QUARRY', x: 3130, y: 1580, radius: 66, needs: 2 }
];

// Shared colour and symbol code: each globe, its crater and its socket carry the same mark.
export const GLOBE_MARKS = [
  { numeral: 'I', name: 'AMBER', color: '#f5ad3b', dark: '#5e3405' },
  { numeral: 'II', name: 'TEAL', color: '#3fc7cb', dark: '#0c4a4d' },
  { numeral: 'III', name: 'CORAL', color: '#f36d5b', dark: '#5d1d14' }
];

export const CART_START = { x: 1120, y: 1060 };
export const PLAYER_START = { x: 1050, y: 1020 };

export function cargoSeeds() {
  const seeds = [];
  for (let i = 0; i < 30; i++) {
    const region = i < 10 ? 0 : i < 21 ? 1 : 2;
    const x = 260 + region * 1020 + hash(i * 3 + 1) * 760;
    const y = 240 + hash(i * 3 + 2) * 1720;
    seeds.push({ x, y, size: 16 + hash(i * 7) * 10, tone: i % 3 });
  }
  return seeds;
}

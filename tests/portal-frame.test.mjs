import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../dist/blocks.js';
import { findPortalFrame } from '../dist/portal-frame.js';

const key = p => `${p.x},${p.y},${p.z}`;
function makeWorld() {
  const cells = new Map(), reads = [];
  return {
    cells, reads,
    get(x, y, z) { reads.push({ x, y, z }); return cells.get(`${x},${y},${z}`) ?? B.AIR; },
    set(p, id) { if (id === B.AIR) cells.delete(key(p)); else cells.set(key(p), id); },
  };
}
function frame(w, { width = 2, height = 3, axis = 'x', origin = { x: 12, y: 20, z: -9 },
  corners = false, fill = B.AIR } = {}) {
  const point = (u, v) => ({ x: origin.x + (axis === 'x' ? u : 0),
    y: origin.y + v, z: origin.z + (axis === 'z' ? u : 0) });
  const interior = [], edge = [], corner = [];
  for (let v = 0; v <= height + 1; v++) for (let u = 0; u <= width + 1; u++) {
    const p = point(u, v), side = u === 0 || u === width + 1,
      cap = v === 0 || v === height + 1;
    if (side && cap) { corner.push(p); if (corners) w.set(p, B.OBSIDIAN); }
    else if (side || cap) { edge.push(p); w.set(p, B.OBSIDIAN); }
    else { interior.push(p); w.set(p, fill); }
  }
  return { point, interior, edge, corner, axis, width, height };
}
function match(w, target, f) {
  const before = JSON.stringify([...w.cells]);
  const got = findPortalFrame(w, target);
  assert.deepEqual(got, f.interior);
  assert.equal(new Set(got.map(key)).size, f.width * f.height);
  assert.equal(JSON.stringify([...w.cells]), before, 'validator must not mutate world');
  return got;
}

test('minimum x/y and z/y rectangles return ordered interior coordinates', () => {
  for (const axis of ['x', 'z']) {
    const w = makeWorld(), f = frame(w, { axis });
    for (const target of f.interior) match(w, target, f);
  }
});

test('every supported width/height works in both orientations, including far-edge seeds', () => {
  for (const axis of ['x', 'z']) for (let width = 2; width <= 21; width++) {
    for (let height = 3; height <= 21; height++) {
      const w = makeWorld(), f = frame(w, { axis, width, height });
      for (const p of [f.point(1, 1), f.point(width, height),
        f.point(Math.ceil(width / 2), Math.ceil(height / 2))]) match(w, p, f);
    }
  }
});

test('four corners are independently optional and may contain unrelated materials', () => {
  for (const axis of ['x', 'z']) for (let mask = 0; mask < 16; mask++) {
    const w = makeWorld(), f = frame(w, { axis, width: 5, height: 6 });
    f.corner.forEach((p, i) => w.set(p, mask & (1 << i) ? B.OBSIDIAN : B.WATER));
    match(w, f.point(2, 2), f);
  }
});

test('bottom, top and side inner-face hits resolve the adjacent ignition cell', () => {
  for (const axis of ['x', 'z']) {
    const w = makeWorld(), f = frame(w, { axis, width: 7, height: 8 });
    for (const target of [
      { ...f.point(3, 0), normal: { x: 0, y: 1, z: 0 } },
      { ...f.point(3, 9), normal: { x: 0, y: -1, z: 0 } },
      { ...f.point(0, 3), normal: { [axis]: 1 } },
      { ...f.point(8, 3), normal: { [axis]: -1 } },
    ]) match(w, target, f);
  }
});

test('normal-less obsidian hits recover only face-adjacent frame openings', () => {
  for (const axis of ['x', 'z']) {
    const w = makeWorld(), f = frame(w, { axis, width: 6, height: 7 });
    for (const p of [f.point(3, 0), f.point(3, 8), f.point(0, 3), f.point(7, 3)]) match(w, p, f);
    // A corner alone has no face-adjacent interior ignition cell.
    w.set(f.corner[0], B.OBSIDIAN);
    assert.equal(findPortalFrame(w, f.corner[0]), null);
  }
});

test('authoritative backing-block normal can reach the opening, but cannot skip a gap', () => {
  for (const axis of ['x', 'z']) {
    const w = makeWorld(), f = frame(w, { axis }), normalAxis = axis === 'x' ? 'z' : 'x';
    const backing = { ...f.point(1, 1) }; backing[normalAxis]--;
    w.set(backing, B.STONE);
    match(w, { ...backing, normal: { [normalAxis]: 1 } }, f);
    assert.equal(findPortalFrame(w, backing), null);
    assert.equal(findPortalFrame(w, { ...backing, normal: { [normalAxis]: -1 } }), null);
    const farther = { ...backing }; farther[normalAxis]--;
    w.set(farther, B.STONE);
    assert.equal(findPortalFrame(w, { ...farther, normal: { [normalAxis]: 1 } }), null);
  }
});

test('front-facing and outer-facing clicks on the obsidian frame preserve ignition', () => {
  const w = makeWorld(), f = frame(w);
  match(w, { ...f.point(1, 0), normal: { y: -1 } }, f);
  match(w, { ...f.point(0, 2), normal: { z: 1 } }, f);
  match(w, f.point(1, 0), f);
});

test('existing portal cells and partially lit interiors are accepted', () => {
  const w = makeWorld(), f = frame(w, { width: 10, height: 12, fill: B.NETHER_PORTAL });
  f.interior.forEach((p, i) => { if (i % 3 === 0) w.set(p, B.AIR); });
  for (const p of [f.point(1, 1), f.point(5, 6), f.point(10, 12)]) match(w, p, f);
});

test('water, lava, solid blocks, obsidian and End portal cells invalidate any interior position', () => {
  for (const axis of ['x', 'z']) for (const id of [B.WATER, B.LAVA, B.STONE, B.OBSIDIAN, B.END_PORTAL]) {
    const w = makeWorld(), f = frame(w, { axis, width: 6, height: 7 });
    for (const p of f.interior) {
      w.set(p, id);
      assert.equal(findPortalFrame(w, f.point(1, 1)), null, `${axis}: ${key(p)} id=${id}`);
      w.set(p, B.AIR);
    }
  }
});

test('every required edge cell is validated, including maximum-size remote corners', () => {
  for (const axis of ['x', 'z']) {
    const w = makeWorld(), f = frame(w, { axis, width: 21, height: 21 });
    for (const p of f.edge) {
      w.set(p, B.AIR);
      assert.equal(findPortalFrame(w, f.point(11, 11)), null, key(p));
      w.set(p, B.OBSIDIAN);
    }
  }
});

test('undersize and oversize rectangles are rejected, including misleading near-edge seeds', () => {
  const sizes = [[1, 3], [2, 1], [2, 2], [22, 3], [2, 22], [22, 22], [42, 42]];
  for (const axis of ['x', 'z']) for (const [width, height] of sizes) {
    const w = makeWorld(), f = frame(w, { axis, width, height });
    for (const p of [f.point(1, 1), f.point(width, height),
      f.point(Math.ceil(width / 2), Math.ceil(height / 2))]) assert.equal(findPortalFrame(w, p), null);
  }
});

test('a horizontal obsidian rectangle is not a vertical portal', () => {
  const w = makeWorld();
  for (let x = 0; x <= 5; x++) for (let z = 0; z <= 6; z++) {
    if (x === 0 || x === 5 || z === 0 || z === 6) w.set({ x, y: 10, z }, B.OBSIDIAN);
  }
  assert.equal(findPortalFrame(w, { x: 2, y: 10, z: 3 }), null);
});

test('broken, staggered, and disconnected frames cannot use a nearby valid frame', () => {
  const w = makeWorld(), f = frame(w);
  const outside = f.point(-1, 1);
  assert.equal(findPortalFrame(w, outside), null);
  const broken = f.point(1, 4);
  w.set(broken, B.AIR); w.set({ ...broken, z: broken.z + 1 }, B.OBSIDIAN);
  frame(w, { origin: { x: 100, y: 20, z: -9 } });
  assert.equal(findPortalFrame(w, f.point(1, 1)), null);
});

test('malformed targets/normals fail before any scan', () => {
  const w = makeWorld();
  for (const target of [null, {}, { x: 0.5, y: 0, z: 0 }, { x: NaN, y: 0, z: 0 },
    { x: Infinity, y: 0, z: 0 }, { x: '0', y: 0, z: 0 },
    { x: Number.MAX_SAFE_INTEGER, y: 0, z: 0 },
    ...[{}, { x: 1, y: 1 }, { x: 2 }, { x: .5 }, { z: NaN }, 'x']
      .map(normal => ({ x: 0, y: 0, z: 0, normal }))]) {
    assert.equal(findPortalFrame(w, target), null);
  }
  assert.equal(w.reads.length, 0);
  assert.equal(findPortalFrame({}, { x: 0, y: 0, z: 0 }), null);
});

test('all reads stay bounded, memoized, integer, and local to the ignition target', t => {
  let observedMax = 0;
  for (const hasFrame of [false, true]) for (const normal of [undefined,
    { x: -1 }, { x: 1 }, { y: -1 }, { y: 1 }, { z: -1 }, { z: 1 }]) {
    const w = makeWorld(), target = { x: -10000, y: 40, z: 10000 };
    if (hasFrame) frame(w, { width: 21, height: 21,
      origin: { x: target.x - 11, y: target.y, z: target.z } });
    else w.set(target, B.OBSIDIAN);
    findPortalFrame(w, { ...target, normal });
    // Nine candidates × (four 21-cell rays + at most 525 rectangle cells),
    // plus seven target/neighbour probes = 5,488 before memoization.
    assert.ok(w.reads.length <= 5488, `read count ${w.reads.length}`);
    observedMax = Math.max(observedMax, w.reads.length);
    assert.equal(new Set(w.reads.map(key)).size, w.reads.length, 'repeated world.get');
    for (const p of w.reads) for (const axis of ['x', 'y', 'z']) {
      assert.ok(Number.isSafeInteger(p[axis]));
      assert.ok(Math.abs(p[axis] - target[axis]) <= 22);
    }
  }
  t.diagnostic(`Maximum observed world.get calls in bounded fixtures: ${observedMax}`);
});

test('ambiguous crossing frames resolve deterministically without combining their planes', () => {
  const w = makeWorld(), origin = { x: 0, y: 0, z: 0 };
  const xFrame = frame(w, { width: 5, height: 5, origin });
  // A second independent plane shares one opening cell, not any mixed edges.
  const zFrame = frame(w, { axis: 'z', width: 5, height: 5,
    origin: { x: 3, y: 0, z: -3 } });
  match(w, xFrame.point(3, 2), xFrame);
  assert.equal(zFrame.interior.length, 25);
});

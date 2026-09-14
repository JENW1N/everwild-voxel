import { B } from './blocks.js?v=23';

const MAX_WIDTH = 21;
const MAX_HEIGHT = 21;
const AXES = ['x', 'z'];
const open = id => id === B.AIR || id === B.NETHER_PORTAL;

/**
 * Find a vertical obsidian rectangle containing the ignition cell.
 * Returns its interior cells in bottom-to-top, left-to-right order, or null.
 *
 * Interior: 2..21 wide, 3..21 high; only air / Nether portal blocks.
 * The four outer corners are optional and may contain any block.
 *
 * target may be an air/portal ignition cell or a clicked block with a unit
 * face normal. An obsidian hit may also use an immediately adjacent opening
 * in the same plane (including a front-face hit). No remote search is done.
 * Callers must enforce reach, line of sight and authority for target/normal.
 */
export function findPortalFrame(world, target) {
  if (!world || typeof world.get !== 'function' || !target) return null;
  // Leave room for bounded offsets without overflowing integer precision.
  if (!['x', 'y', 'z'].every(k => Number.isSafeInteger(target[k]) &&
      Math.abs(target[k]) <= Number.MAX_SAFE_INTEGER - 22)) return null;

  let normal = null;
  if (target.normal != null) {
    if (typeof target.normal !== 'object') return null;
    const values = ['x', 'y', 'z'].map(k => target.normal[k] ?? 0);
    if (!values.every(v => Number.isInteger(v) && Math.abs(v) <= 1) ||
        values.reduce((sum, v) => sum + Math.abs(v), 0) !== 1) return null;
    normal = Object.fromEntries(['x', 'y', 'z'].map((k, i) => [k, values[i]]));
  }

  const cache = new Map();
  const get = (x, y, z) => {
    const key = `${x},${y},${z}`;
    if (!cache.has(key)) cache.set(key, world.get(x, y, z));
    return cache.get(key);
  };
  const id = get(target.x, target.y, target.z);
  if (!Number.isInteger(id) || id < 0) return null;
  const candidates = [], candidateKeys = new Set();
  const add = (x, y, z, axes = AXES) => {
    if (!open(get(x, y, z))) return;
    for (const axis of axes) {
      const key = `${x},${y},${z},${axis}`;
      if (!candidateKeys.has(key)) {
        candidateKeys.add(key);
        candidates.push({ x, y, z, axis });
      }
    }
  };
  if (open(id)) {
    add(target.x, target.y, target.z);
  } else if (normal) {
    // This also allows a clicked backing block one cell behind the opening.
    add(target.x + normal.x, target.y + normal.y, target.z + normal.z);
  }
  if (id === B.OBSIDIAN) {
    // Preserve frame-front clicking: the obsidian fallback must itself
    // belong to the frame plane. The normal's ignition cell still wins.
    // Six neighbours yield eight planes, plus at most one extra normal plane.
    add(target.x, target.y + 1, target.z);
    add(target.x, target.y - 1, target.z);
    add(target.x - 1, target.y, target.z, ['x']);
    add(target.x + 1, target.y, target.z, ['x']);
    add(target.x, target.y, target.z - 1, ['z']);
    add(target.x, target.y, target.z + 1, ['z']);
  }

  for (const seed of candidates) {
    const point = (u, v) => ({
      x: seed.x + (seed.axis === 'x' ? u : 0),
      y: seed.y + v,
      z: seed.z + (seed.axis === 'z' ? u : 0),
    });
    const at = (u, v) => {
      const p = point(u, v);
      return get(p.x, p.y, p.z);
    };
    const edge = (du, dv, limit) => {
      for (let step = 1; step <= limit; step++) {
        const value = at(du * step, dv * step);
        if (!open(value)) return value === B.OBSIDIAN ? step : 0;
      }
      return 0;
    };
    const left = edge(-1, 0, MAX_WIDTH);
    if (!left) continue;
    const right = edge(1, 0, MAX_WIDTH);
    const width = left + right - 1;
    if (!right || width < 2 || width > MAX_WIDTH) continue;
    const down = edge(0, -1, MAX_HEIGHT);
    if (!down) continue;
    const up = edge(0, 1, MAX_HEIGHT);
    const height = down + up - 1;
    if (!up || height < 3 || height > MAX_HEIGHT) continue;

    let valid = true;
    const interior = [];
    for (let v = -down; v <= up && valid; v++) {
      for (let u = -left; u <= right; u++) {
        const side = u === -left || u === right;
        const cap = v === -down || v === up;
        if (side && cap) continue;
        const value = at(u, v);
        if (side || cap) {
          if (value !== B.OBSIDIAN) { valid = false; break; }
        } else {
          if (!open(value)) { valid = false; break; }
          interior.push(point(u, v));
        }
      }
    }
    if (valid) return interior;
  }
  return null;
}

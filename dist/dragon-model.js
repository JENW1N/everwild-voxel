import * as THREE from 'three';

// Original procedural asset. +Z is forward; the root is the perch/flight anchor.
// Every GPU resource is owned by one dragon. Animation never changes root's
// transform, a camera, a scene, or game state. No textures or external assets.
const rigs = new WeakMap();
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;

export function createDragonModel() {
  const root = new THREE.Group();
  root.name = 'EverwildDragon';
  const ownedGeometries = new Set(), ownedMaterials = new Set(), boxCache = new Map();
  const material = (color, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: .91, ...extra });
    ownedMaterials.add(m); return m;
  };
  const hide = material(0x17151e), armor = material(0x302c3b), belly = material(0x393141);
  const bone = material(0x50475d), horn = material(0x867b91);
  const membrane = material(0x211929, { side: THREE.DoubleSide, roughness: 1 });
  const eye = material(0xb34bff, { emissive: 0x8a21e8, emissiveIntensity: 1.5, roughness: .65 });
  const darkEye = material(0x050408);
  const baseColors = new Map([...ownedMaterials].map(m => [m, m.color.clone()]));
  const geometry = dims => {
    const key = dims.join(',');
    if (!boxCache.has(key)) {
      const g = new THREE.BoxGeometry(...dims); ownedGeometries.add(g); boxCache.set(key, g);
    }
    return boxCache.get(key);
  };
  const joint = (parent, name, pos = [0, 0, 0]) => {
    const g = new THREE.Group(); g.name = name; g.position.set(...pos); parent.add(g); return g;
  };
  const box = (parent, dims, pos, mat = hide, name = '') => {
    const mesh = new THREE.Mesh(geometry(dims), mat); mesh.name = name;
    mesh.position.set(...pos); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const bar = (parent, from, to, width, mat = bone) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), delta = b.clone().sub(a);
    const mesh = box(parent, [width, delta.length(), width], a.clone().add(b).multiplyScalar(.5).toArray(), mat);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return mesh;
  };
  const visual = joint(root, 'dragon-pose', [0, 2.6, 0]);
  const body = joint(visual, 'body');
  box(body, [1.85, 1.55, 4.0], [0, 0, -.05]);
  box(body, [2.03, 1.35, 1.55], [0, .06, 1.05]);
  box(body, [1.6, 1.25, 1.2], [0, -.03, -1.95]);
  box(body, [1.23, .19, 3.45], [0, -.77, -.05], belly);
  for (let i = 0; i < 5; i++) {
    box(body, [1.88 - i * .075, .18, .44], [0, .75, 1.45 - i * .73], armor);
    const spine = box(body, [.22, .43, .39], [0, 1.0, 1.35 - i * .78], bone);
    spine.rotation.x = -.24;
  }
  // Short linked neck segments put the head well ahead of the wing roots.
  const neck = []; let parent = body;
  for (let i = 0; i < 3; i++) {
    const n = joint(parent, 'neck-' + i, [0, i ? 0 : .17, i ? 1.05 : 1.95]);
    box(n, [1.13 - i * .1, .99 - i * .09, 1.13], [0, 0, .48]);
    box(n, [.18, .31, .30], [0, .62 - i * .04, .27], bone);
    neck.push(n); parent = n;
  }
  const head = joint(parent, 'head', [0, .03, 1.02]);
  box(head, [1.48, 1.04, 1.40], [0, .1, .44]);
  box(head, [1.22, .55, 1.45], [0, -.10, 1.44]);
  box(head, [1.34, .19, .87], [0, .48, 1.10], armor);
  for (const s of [-1, 1]) {
    box(head, [.045, .34, .61], [s * .755, .20, .86], darkEye);
    box(head, [.055, .19, .43], [s * .779, .21, .91], eye);
    box(head, [.36, .18, .035], [s * .41, .06, 2.179], darkEye);
    const brow = box(head, [.26, .20, .81], [s * .65, .47, .91], armor);
    brow.rotation.z = s * .11;
    const h = box(head, [.23, .91, .26], [s * .56, .94, -.04], horn);
    h.rotation.x = -.5; h.rotation.z = -s * .2;
    box(head, [.33, .16, .52], [s * .54, .40, -.3], armor);
  }
  const jaw = joint(head, 'jaw', [0, -.37, .51]);
  box(jaw, [1.11, .24, 1.70], [0, -.04, .66], belly);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    box(jaw, [.105, .19, .13], [s * .48, .13, .25 + i * .51], horn);
  }
  const tail = []; parent = body;
  for (let i = 0; i < 7; i++) {
    const size = 1.19 - i * .145;
    const t = joint(parent, 'tail-' + i, [0, 0, i ? -1.06 : -2.38]);
    box(t, [size, size * .79, 1.16], [0, 0, -.48]);
    box(t, [.17, .29 - i * .024, .29], [0, size * .44 + .08, -.45], bone);
    tail.push(t); parent = t;
  }
  const legs = [];
  for (const rear of [false, true]) for (const side of [-1, 1]) {
    const hip = joint(body, `${rear ? 'rear' : 'front'}-leg-${side}`, [side * .79, -.58, rear ? -1.55 : 1.15]);
    const upper = rear ? .94 : .84, lower = rear ? .85 : .95;
    box(hip, [rear ? .62 : .49, upper, .57], [0, -upper / 2, 0], hide);
    const knee = joint(hip, 'knee', [0, -upper, 0]);
    box(knee, [.36, lower, .40], [0, -lower / 2, 0], armor);
    const foot = joint(knee, 'foot', [0, -lower, .10]);
    box(foot, [.53, .24, .73], [0, -.08, .15]);
    for (let i = -1; i <= 1; i++) box(foot, [.12, .15, .33], [i * .18, -.12, .58], horn);
    legs.push({ hip, knee, foot, side, rear });
  }
  // The membrane vertices follow the elbow fold, so folding never leaves a
  // detached rigid triangle floating between the moving finger bones.
  const wings = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(body, 'wing-' + side, [side * .91, .51, .60]);
    const elbow = joint(shoulder, 'elbow', [side * 2.36, 0, -.32]);
    const wrist = [side * 2.17, 0, .16];
    const tips = [[side * 4.44, 0, .74], [side * 3.74, -.04, -1.54], [side * 2.51, -.08, -3.31], [side * .66, 0, -3.11]];
    bar(shoulder, [0, 0, 0], elbow.position.toArray(), .24);
    bar(elbow, [0, 0, 0], wrist, .20);
    for (let i = 0; i < tips.length; i++) bar(elbow, wrist, tips[i], i === 0 ? .16 : .105);
    box(elbow, [.28, .27, .31], wrist, horn);
    const g = new THREE.BufferGeometry(); ownedGeometries.add(g);
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(8 * 3), 3));
    g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    // 0 body rear, 1 shoulder, 2 elbow, 3 wrist, 4..7 finger tips.
    g.setIndex(side > 0 ? [3,4,5,3,5,6,3,6,7,3,7,0,3,0,1,3,1,2] : [3,5,4,3,6,5,3,7,6,3,0,7,3,1,0,3,2,1]);
    const mesh = new THREE.Mesh(g, membrane); mesh.name = 'angular-wing-membrane';
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; shoulder.add(mesh);
    wings.push({ side, shoulder, elbow, geometry: g, wrist: new THREE.Vector3(...wrist), tips: tips.map(p => new THREE.Vector3(...p)), scratch: new THREE.Vector3() });
  }
  // Merge rigid boxes per material within each joint. Animation joints and the
  // two deforming membranes remain separate; no cross-dragon resources exist.
  function mergeRigid(group) {
    for (const child of [...group.children]) if (child.isGroup) mergeRigid(child);
    const buckets = new Map();
    for (const m of group.children) if (m.isMesh && m.geometry.index && m.geometry.attributes.uv) {
      if (!buckets.has(m.material)) buckets.set(m.material, []); buckets.get(m.material).push(m);
    }
    for (const [mat, parts] of buckets) {
      if (parts.length < 2) continue;
      const positions = [], normals = [], uvs = [], indices = []; let offset = 0;
      for (const part of parts) {
        part.updateMatrix(); const g = part.geometry.clone().applyMatrix4(part.matrix);
        positions.push(...g.attributes.position.array); normals.push(...g.attributes.normal.array); uvs.push(...g.attributes.uv.array);
        for (const index of g.index.array) indices.push(index + offset);
        offset += g.attributes.position.count; g.dispose(); group.remove(part);
      }
      const g = new THREE.BufferGeometry(); ownedGeometries.add(g);
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(indices);
      g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'rigid-dragon-parts'; group.add(mesh);
    }
  }
  mergeRigid(root);
  const rig = { visual, body, neck, head, jaw, tail, legs, wings, ownedGeometries, ownedMaterials, baseColors,
    eye, time: 0, perch: 0, death: 0, hurt: 0, initialized: false, disposed: false, hurtColor: new THREE.Color(0x92254f) };
  rigs.set(root, rig);
  root.userData.dragonModel = { version: 1, forward: '+Z', rootAnchor: 'perch surface', wingSpan: 15.5,
    phases: ['flying', 'perching', 'perched', 'landing', 'takingOff', 'dying', 'dead'] };
  animateDragonModel(root, { time: 0, phase: 'flying' }, 0);
  return root;
}

/**
 * time: seconds; phase: flying/perching/perched/landing/takingOff/dying/dead.
 * wingSpeed: flap-rate multiplier, 0 freezes the flight flap at its neutral pose.
 * hurt: 0..1 bounded tint. dying: 0..1 explicit death progress, or true to advance
 * over 3.2 seconds. The owner controls translation, heading and final removal.
 */
export function animateDragonModel(root, state = {}, dt = 0) {
  const r = rigs.get(root); if (!r || r.disposed) return root;
  state = state && typeof state === 'object' ? state : {};
  const step = clamp(finite(dt, 0), 0, .1), time = finite(state.time, r.time + step);
  const phase = state.phase || 'flying', speed = clamp(finite(state.wingSpeed, 1), 0, 4);
  const perchTarget = ['perching', 'perched', 'landing'].includes(phase) ? 1 : 0;
  const blend = r.initialized ? 1 - Math.exp(-step * 5) : 1;
  r.perch += (perchTarget - r.perch) * blend;
  if (typeof state.dying === 'number') r.death = clamp(finite(state.dying, 0), 0, 1);
  else if (phase === 'dead') r.death = 1;
  else if (state.dying === true || phase === 'dying') r.death = Math.min(1, r.death + step / 3.2);
  else r.death = 0;
  r.hurt = clamp(finite(state.hurt, 0), 0, 1);
  const death = r.death, alive = 1 - death, perch = r.perch;
  const flap = speed === 0 ? 0 : Math.sin(time * 3.9 * speed);
  const lag = speed === 0 ? 0 : Math.sin(time * 3.9 * speed - .72);
  r.visual.position.set(0, 2.6 + Math.sin(time * 2.0) * .11 * (1 - perch) * alive - death * 1.2, 0);
  r.visual.rotation.set((-.045 + flap * .018) * (1 - perch) * alive - death * .28, 0, death * 1.32);
  r.body.rotation.set(Math.sin(time * .9) * .018 * alive, 0, 0);
  for (let i = 0; i < r.neck.length; i++) {
    r.neck[i].rotation.set((-.055 + Math.sin(time * 1.25 - i * .55) * .026) * alive + perch * .075 + death * .12,
      Math.sin(time * .63 - i * .38) * .038 * alive, 0);
  }
  r.head.rotation.set(.045 + perch * .04 + death * .27, Math.sin(time * .48) * .065 * alive, 0);
  r.jaw.rotation.x = .04 + Math.max(0, Math.sin(time * .85)) * .055 * alive + r.hurt * .12 + death * .39;
  for (let i = 0; i < r.tail.length; i++) {
    r.tail[i].rotation.set((.025 + Math.sin(time * 1.35 - i * .44) * .035) * alive + perch * .035,
      Math.sin(time * 1.10 - i * .48) * (.06 + i * .008) * alive, death * .06);
  }
  for (const l of r.legs) {
    const fly = l.rear ? .73 : .43, kneeFly = l.rear ? -.91 : -.70;
    l.hip.rotation.set(fly * (1 - perch) * alive + (l.rear ? -.07 : .06) * perch - death * .55, 0, l.side * (.12 * (1 - perch) + death * .23));
    l.knee.rotation.x = kneeFly * (1 - perch) * alive + (l.rear ? .10 : -.09) * perch;
    l.foot.rotation.x = .16 * (1 - perch) * alive;
  }
  for (const w of r.wings) {
    w.shoulder.rotation.set(0, w.side * (.20 * perch + .36 * death),
      w.side * ((.18 + flap * .47) * (1 - perch) * alive + .80 * perch + .57 * death));
    w.elbow.rotation.set(0, w.side * (1.47 * perch + .71 * death), w.side * (.08 + lag * .19) * (1 - perch) * alive);
    w.elbow.updateMatrix(); const a = w.geometry.attributes.position, v = w.scratch;
    a.setXYZ(0, -w.side * .10, 0, -1.94); a.setXYZ(1, 0, 0, 0);
    a.setXYZ(2, w.elbow.position.x, w.elbow.position.y, w.elbow.position.z);
    v.copy(w.wrist).applyMatrix4(w.elbow.matrix); a.setXYZ(3, v.x, v.y, v.z);
    for (let i = 0; i < w.tips.length; i++) { v.copy(w.tips[i]).applyMatrix4(w.elbow.matrix); a.setXYZ(i + 4, v.x, v.y, v.z); }
    a.needsUpdate = true; w.geometry.computeVertexNormals();
    // Non-culling meshes still need current bounds for callers' Box3/inspectors.
    w.geometry.computeBoundingBox(); w.geometry.computeBoundingSphere();
  }
  for (const [m, color] of r.baseColors) m.color.copy(color).lerp(r.hurtColor, r.hurt * .42);
  r.eye.emissiveIntensity = (1.5 + r.hurt * .25) * alive;
  r.time = time; r.initialized = true;
  root.updateMatrixWorld(true);
  return root;
}

export function disposeDragonModel(root) {
  const r = rigs.get(root); if (!r || r.disposed) return;
  r.disposed = true;
  for (const g of r.ownedGeometries) g.dispose();
  for (const m of r.ownedMaterials) m.dispose();
  r.ownedGeometries.clear(); r.ownedMaterials.clear(); r.baseColors.clear();
  root.removeFromParent(); root.clear(); rigs.delete(root);
}

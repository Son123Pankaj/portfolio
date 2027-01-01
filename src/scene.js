/*
 * The 3D layer: one transparent canvas over the page. Each .scene element marks where a set stands,
 * and the character flies from one to the next as the visitor scrolls.
 * Build with "npm install && npm run build" (writes js/scene.js).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import textures from './textures.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { skin: '#c68a63', skinDark: '#b27650', hair: '#211b1c', beard: '#4a352c', vest: '#2b3d49', collar: '#1b2831',
  teal: '#14808f', navy: '#33477a', white: '#ffffff', orange: '#f26a1b', peach: '#ffc48a', rust: '#b5451b', gold: '#f2b134', metal: '#c9ab93', ink: '#2c1a12' };

/* ---------- Small helpers ---------- */
const materials = {};
function mat(color, rough = 0.55, metal = 0) {
  const key = color + rough + metal;
  return materials[key] ||= new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
function mesh(geometry, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
const ball = (r, w = 32) => new THREE.SphereGeometry(r, w, Math.round(w * 0.75));
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20);
const box = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}
function picture(src) {
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function screen(src, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 8);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: picture(src), toneMapped: false }));
}
function label(text, { w = 256, h = 96, size = 44, color = '#ffffff' } = {}) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  const x = c.getContext('2d');
  x.scale(2, 2);
  x.fillStyle = color;
  x.font = `700 ${size}px "Instrument Sans", Arial, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false });
}
const shadowTexture = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(8,15,30,.5)'); g.addColorStop(1, 'rgba(8,15,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function shadow(parent, w, d, x = 0, y = 0.01, z = 0) {
  const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }), x, y, z, parent);
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ---------- The character: feet at 0, about 3.1 units tall ---------- */
function buildCharacter() {
  const root = new THREE.Group();
  const body = group(root);
  shadow(root, 2.2, 1.3);

  for (const s of [-1, 1]) {
    mesh(pill(0.19, 0.42), C.navy, s * 0.23, 0.5, 0, body);
    const shoe = mesh(ball(0.24), mat(C.white, 0.4), s * 0.25, 0.13, 0.1, body);
    shoe.scale.set(0.9, 0.62, 1.4);
    const sole = mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.07, 28), C.orange, s * 0.25, 0.045, 0.1, body);
    sole.scale.set(0.9, 1, 1.42);
  }

  // Shirt, Nehru jacket, collar, buttons
  const profile = [[0.0, 0.62], [0.47, 0.62], [0.52, 0.7], [0.5, 1.0], [0.47, 1.28], [0.4, 1.47], [0.24, 1.58], [0, 1.6]].map(p => new THREE.Vector2(...p));
  const jacket = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 48), mat(C.vest, 0.75), 0, 0, 0, body);
  jacket.scale.z = 0.78;
  const neck = mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.24, 24), C.skinDark, 0, 1.62, 0, body);
  neck.scale.z = 0.95;
  const shirtCollar = mesh(new THREE.CylinderGeometry(0.235, 0.27, 0.13, 32, 1, true), new THREE.MeshStandardMaterial({ color: C.teal, side: THREE.DoubleSide, roughness: 0.6 }), 0, 1.6, 0.01, body);
  shirtCollar.scale.z = 0.95;
  const collar = mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 32, 1, true, 0.35, Math.PI * 2 - 0.7), new THREE.MeshStandardMaterial({ color: C.collar, side: THREE.DoubleSide, roughness: 0.6 }), 0, 1.56, 0, body);
  collar.scale.z = 0.95;
  const placket = mesh(box(0.02, 0.8, 0.02, 0.01), C.collar, 0, 1.05, 0.392, body);
  placket.rotation.x = -0.06;
  [1.33, 1.1, 0.87].forEach((y, i) => mesh(ball(0.032, 16), mat(C.gold, 0.25, 0.8), 0.05, y, [0.36, 0.392, 0.405][i], body));
  const pocket = mesh(box(0.2, 0.025, 0.02, 0.01), C.collar, 0.26, 1.2, 0.335, body);
  pocket.rotation.y = 0.5;

  // Arms
  const arms = [-1, 1].map(s => {
    const shoulder = group(body, s * 0.45, 1.4, 0);
    mesh(ball(0.17), mat(C.teal, 0.65), 0, 0, 0, shoulder);
    mesh(pill(0.145, 0.3), mat(C.teal, 0.65), 0, -0.2, 0, shoulder);
    const elbow = group(shoulder, 0, -0.42, 0);
    mesh(ball(0.145), mat(C.teal, 0.65), 0, 0, 0, elbow);
    mesh(pill(0.135, 0.16), mat(C.teal, 0.65), 0, -0.13, 0, elbow);
    const cuff = mesh(new THREE.TorusGeometry(0.115, 0.04, 12, 28), mat(C.teal, 0.65), 0, -0.27, 0, elbow);
    cuff.rotation.x = Math.PI / 2;
    const hand = group(elbow, 0, -0.42, 0);
    mesh(ball(0.13), C.skin, 0, 0, 0, hand).scale.set(1, 1.1, 0.75);
    const fingers = group(hand);
    [-0.075, -0.025, 0.025, 0.075].forEach((x, i) => {
      const f = mesh(pill(0.032, 0.1), C.skin, x, -0.16, 0, fingers);
      f.rotation.z = x * 2.4;
      f.userData.point = i === 1;
    });
    const thumb = mesh(pill(0.036, 0.08), C.skin, -s * 0.13, -0.03, 0.03, hand);
    thumb.rotation.z = -s * 0.8;
    if (s === 1) {
      const strap = mesh(new THREE.TorusGeometry(0.105, 0.028, 10, 28), C.ink, 0, -0.33, 0, elbow);
      strap.rotation.x = Math.PI / 2;
      const dial = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24), mat(C.ink, 0.2, 0.4), 0, -0.33, 0.12, elbow);
      dial.rotation.x = Math.PI / 2;
    }
    return { shoulder, elbow, fingers };
  });

  // Head
  const head = group(body, 0, 1.72, 0);
  const skull = group(head, 0, 0.62, 0);
  mesh(ball(0.68, 48), C.skin, 0, 0, 0, skull).scale.set(0.95, 1.02, 0.9);
  for (const s of [-1, 1]) {
    mesh(ball(0.13), C.skin, s * 0.65, -0.04, 0, skull).scale.set(0.6, 1, 0.8);
    // Sideburns join hair and beard
    const burn = mesh(pill(0.06, 0.16), mat(C.beard, 0.95), s * 0.592, -0.15, 0.14, skull);
    burn.scale.set(0.7, 1, 1.9);
  }
  // Short beard: the lower part of a slightly larger head
  const beard = mesh(new THREE.SphereGeometry(0.692, 48, 24, 0, Math.PI * 2, Math.PI * 0.655, Math.PI * 0.345), mat(C.beard, 0.95), 0, 0, 0, skull);
  beard.scale.set(0.955, 1.02, 0.91);
  beard.rotation.x = -0.1;
  mesh(ball(0.075), C.skinDark, 0, -0.06, 0.62, skull).scale.set(1, 0.95, 0.85);
  for (const s of [-1, 1]) {
    const tache = mesh(pill(0.034, 0.13), mat(C.beard, 0.95), s * 0.082, -0.19, 0.6, skull);
    tache.rotation.set(0, s * 0.18, Math.PI / 2 - s * 0.22);
  }
  const grin = new THREE.Shape();
  grin.moveTo(-0.13, 0.035); grin.quadraticCurveTo(0, 0, 0.13, 0.035); grin.quadraticCurveTo(0.09, -0.085, 0, -0.085); grin.quadraticCurveTo(-0.09, -0.085, -0.13, 0.035);
  const smile = mesh(new THREE.ExtrudeGeometry(grin, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), mat(C.white, 0.3), 0, -0.3, 0.55, skull);
  smile.rotation.x = 0.3;

  const eyes = [-1, 1].map(s => {
    const eye = group(skull, s * 0.225, 0.055, 0.545);
    eye.rotation.y = s * 0.26;
    mesh(ball(0.115), mat(C.white, 0.25), 0, 0, 0, eye).scale.set(0.95, 1.05, 0.5);
    const pupil = group(eye, 0, 0, 0.048);
    mesh(ball(0.06, 24), mat('#2a1a14', 0.15), 0, 0, 0, pupil).scale.z = 0.4;
    mesh(ball(0.017, 12), new THREE.MeshBasicMaterial({ color: '#fff' }), 0.02, 0.025, 0.024, pupil);
    const brow = mesh(pill(0.027, 0.17), mat(C.hair, 0.9), s * 0.235, 0.235, 0.57, skull);
    brow.rotation.set(0, s * 0.3, Math.PI / 2 - s * 0.12);
    return { eye, pupil };
  });

  // Hair: a cap over the crown and back, then locks swept across the forehead
  const hairMat = mat(C.hair, 0.5);
  const cap = mesh(new THREE.SphereGeometry(0.73, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.53), hairMat, 0, 0.05, -0.05, skull);
  cap.scale.set(0.98, 1.04, 0.95);
  cap.rotation.x = -0.52;
  // Sides and back of the head
  mesh(ball(0.69, 48), hairMat, 0, 0.07, -0.15, skull).scale.set(0.975, 0.98, 0.9);
  // [x, y, z, width, length, sweep]
  [[0.4, 0.47, 0.4, 0.3, 0.4, -0.55], [0.2, 0.5, 0.48, 0.3, 0.46, -0.85], [-0.02, 0.48, 0.51, 0.28, 0.48, -1.05], [-0.24, 0.42, 0.47, 0.26, 0.42, -1.0],
    [-0.42, 0.33, 0.38, 0.22, 0.36, -0.75], [-0.55, 0.18, 0.25, 0.17, 0.32, -0.3], [0.54, 0.32, 0.25, 0.2, 0.34, 0.25],
    [0.16, 0.6, 0.3, 0.42, 0.6, -1.25], [-0.16, 0.57, 0.28, 0.4, 0.56, -1.2], [0.1, 0.66, 0.02, 0.5, 0.62, -1.45]
  ].forEach(([x, y, z, w, l, r]) => {
    const lock = mesh(ball(1, 32), hairMat, x, y, z, skull);
    lock.scale.set(w * 0.72, l * 0.72, 0.14);
    lock.rotation.set(-0.45 - Math.max(0, 0.4 - z) * 2, x * 1.1, r);
  });

  // Things he can wear or hold
  const gradCap = group(skull, 0, 0.78, -0.04);
  mesh(new THREE.CylinderGeometry(0.47, 0.52, 0.24, 36), C.ink, 0, -0.06, 0, gradCap);
  const board = mesh(box(1.25, 0.06, 1.25, 0.03), C.ink, 0, 0.09, 0, gradCap);
  board.rotation.y = Math.PI / 4;
  const cord = mesh(pill(0.014, 0.42), C.gold, 0.72, -0.13, 0.15, gradCap);
  mesh(pill(0.035, 0.1), C.gold, 0.72, -0.39, 0.15, gradCap);
  mesh(box(0.72, 0.02, 0.02, 0.01), C.gold, 0.36, 0.13, 0.075, gradCap).rotation.y = -0.2;
  gradCap.rotation.set(-0.12, 0, 0.06);

  const laptop = group(body, 0, 0.98, 0.72);
  mesh(box(0.92, 0.045, 0.58, 0.02), mat(C.metal, 0.35, 0.5), 0, 0, 0, laptop);
  const lid = group(laptop, 0, 0.02, 0.28);
  lid.rotation.x = 0.28;
  mesh(box(0.92, 0.6, 0.04, 0.03), mat(C.metal, 0.35, 0.5), 0, 0.3, 0, lid);
  mesh(new THREE.PlaneGeometry(0.42, 0.21), label('</>', { w: 192, h: 96, size: 72, color: '#c2410c' }), 0, 0.31, 0.022, lid);

  return { root, body, head, skull, arms, eyes, gradCap, laptop };
}

// Shoulder x, shoulder z, elbow x, elbow z for the arm on screen left, then screen right
const POSES = {
  wave: [[0, -2.25, 0, -0.45], [0.05, 0.28, -0.25, 0]],
  point: [[-0.15, -1.42, -0.1, -0.05], [0.05, 0.28, -0.25, 0]],
  laptop: [[-0.5, -0.12, -1.0, 0.3], [-0.5, 0.12, -1.0, -0.3]],
  think: [[-0.95, -0.1, -1.75, 0.35], [-0.45, 0.35, -1.25, -0.9]],
  present: [[0.05, -0.3, -0.3, 0.1], [-0.25, 1.35, -0.3, 0.35]],
  fly: [[0.25, -1.0, -0.2, 0], [0.25, 1.0, -0.2, 0]]
};

/* ---------- One set per section ---------- */
const floaters = [];
function float(obj, amount = 0.06, speed = 1, spin = 0) {
  floaters.push({ obj, y: obj.position.y, ry: obj.rotation.y, amount, speed, spin, phase: floaters.length * 1.7 });
  return obj;
}
// Things that turn once all the way round when clicked, and once by themselves when first seen
const spinners = [];
function spinnable(obj, auto = null) {
  const turn = group(obj.parent, obj.position.x, obj.position.y, obj.position.z);
  turn.add(obj);
  obj.position.set(0, 0, 0);
  Object.assign(turn.userData, { spin: 1, z: turn.position.z, auto, hover: 0 });
  spinners.push(turn);
  return obj;
}
function bracket(parent, x, y, z, flip, color, size = 1) {
  const g = group(parent, x, y, z);
  for (const s of [-1, 1]) {
    const arm = mesh(pill(0.065 * size, 0.34 * size), color, 0, s * 0.145 * size, 0, g);
    arm.rotation.z = s * 0.75 * (flip ? -1 : 1);
  }
  return g;
}

// The laptop opens whichever project the visitor points at; until then it runs through them
let showroom = null;
function makeShowroom(pc, lid, phone) {
  const cards = [...document.querySelectorAll('[data-screen]')];
  const caption = document.getElementById('showing');
  const maps = {};
  const load = src => maps[src] ||= picture(src);
  const pair = (parent, w, h, r, y, z) => [0, 0.006].map((lift, i) => {
    const s = screen(textures.projects.ahinsa[w > 2 ? 'web' : 'phone'], w, h, r);
    s.position.set(0, y, z + lift);
    s.material.transparent = !!i;
    parent.add(s);
    return s;
  });
  const web = pair(lid, 4.3, 2.69, 0.05, 1.5, 0.062);
  const mob = pair(phone, 0.78, 1.69, 0.07, 0, 0.056);
  let now = null, fade = 1, idle = 0, chosen = false, size = 1;
  function open(card) {
    if (!card || card === now) return;
    now?.classList.remove('showing-now');
    now = card;
    card.classList.add('showing-now');
    caption.textContent = card.querySelector('h3').textContent;
    const art = textures.projects[card.dataset.screen];
    [[web, art.web], [mob, art.phone]].forEach(([[back, front], src]) => {
      if (!src) return;
      back.material.map = front.material.map;
      front.material.map = load(src);
    });
    fade = calm ? 1 : 0;
    idle = 0;
    if (calm) dispatchEvent(new Event('resize'));
  }
  cards.forEach(card => {
    const pick = () => { chosen = true; open(card); };
    card.addEventListener('pointerenter', pick);
    card.addEventListener('focusin', pick);
    card.addEventListener('pointerleave', () => { chosen = false; idle = -4; });
  });
  open(cards[0]);
  return (dt, lean) => {
    fade = Math.min(1, fade + dt * 3);
    web[1].material.opacity = mob[1].material.opacity = fade;
    const want = textures.projects[now.dataset.screen].phone ? 1 : 0.001;
    size += (want - size) * (calm ? 1 : Math.min(1, dt * 9));
    phone.scale.setScalar(size);
    pc.rotation.y = 0.16 + lean * 0.25 + Math.sin(fade * Math.PI) * 0.07;
    if (calm || chosen) return;
    idle += dt;
    const open_ = cards.filter(c => c.offsetParent);
    if (idle > 3.2 || !now.offsetParent) open(open_[(open_.indexOf(now) + 1) % open_.length]);
  };
}

const SETS = {
  home: { tall: 5.3, pose: 'wave', at: [0.15, 0, 1.3], size: 1.12, build(g) {
    shadow(g, 7.5, 3.4, 0, 0.005, -0.2);
    const pc = group(g, -0.75, 0, -0.9);
    pc.rotation.y = 0.22;
    mesh(box(3.9, 2.56, 0.14, 0.1), mat(C.ink, 0.35, 0.3), 0, 2.55, 0, pc);
    const s = screen(textures.desktop, 3.68, 2.3, 0.05);
    s.position.set(0, 2.56, 0.08);
    pc.add(s);
    mesh(box(0.5, 1.2, 0.1, 0.05), mat(C.metal, 0.35, 0.5), 0, 0.85, -0.14, pc);
    mesh(box(1.5, 0.08, 0.9, 0.04), mat(C.metal, 0.35, 0.5), 0, 0.05, 0, pc);
    const phone = group(g, 2.1, 1.85, 0.5);
    phone.rotation.set(0.04, -0.38, -0.07);
    mesh(box(1.12, 2.34, 0.13, 0.15), mat(C.ink, 0.3, 0.3), 0, 0, 0, phone);
    const m = screen(textures.mobile, 1.02, 2.2, 0.11);
    m.position.z = 0.072;
    phone.add(m);
    spinnable(pc, 1.1);
    spinnable(phone, 0.3);
    float(phone, 0.09, 0.9);
    const tag = group(g, 1.75, 4.55, -0.2);
    bracket(tag, -0.62, 0, 0, true, C.orange, 1.35);
    mesh(pill(0.085, 0.6), C.gold, 0, 0, 0, tag).rotation.z = -0.32;
    bracket(tag, 0.62, 0, 0, false, C.rust, 1.35);
    tag.rotation.z = -0.06;
    spinnable(tag);
    float(tag, 0.09, 1.1);
    float(mesh(new THREE.TorusGeometry(0.24, 0.09, 20, 40), C.peach, -2.95, 1.1, 0.7, g), 0.08, 1, 0.6);
  } },
  about: { tall: 4.1, pose: 'point', at: [0.15, 0, 0], size: 1, build(g) {
    [[0.95, 0.24, 0.7, C.orange, 0.1], [0.82, 0.2, 0.64, C.gold, -0.18], [0.88, 0.22, 0.6, C.rust, 0.2]].reduce((y, [w, h, d, color, r]) => {
      const b = group(g, 1.35, y + h / 2, 0.1);
      b.rotation.y = r;
      mesh(box(w, h, d, 0.04), color, 0, 0, 0, b);
      mesh(box(w - 0.06, h - 0.09, d, 0.01), C.white, 0.05, 0, 0.012, b);
      return y + h;
    }, 0);
    shadow(g, 1.7, 1.2, 1.35, 0.005, 0.1);
  } },
  projects: { tall: 6.4, wide: 5.5, pose: 'point', at: [1.35, 0, 1.1], size: 0.74, build(g) {
    const pc = group(g, 0, 2.95, 0);
    pc.rotation.set(0.2, 0.16, 0);
    const shell = mat(C.metal, 0.35, 0.45);
    mesh(box(4.5, 0.15, 2.5, 0.07), shell, 0, 0, 0, pc);
    mesh(box(4.05, 0.03, 1.15, 0.01), mat(C.ink, 0.6), 0, 0.075, -0.4, pc);
    const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.04, 0.21), mat('#4a3022', 0.6), 52);
    for (let i = 0; i < 52; i++) keys.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-1.83 + i % 13 * 0.305, 0.1, -0.81 + Math.floor(i / 13) * 0.27));
    pc.add(keys);
    mesh(box(1.3, 0.02, 0.72, 0.01), mat('#b39680', 0.4, 0.3), 0, 0.075, 0.68, pc);
    const lid = group(pc, 0, 0.06, -1.2);
    lid.rotation.x = -0.24;
    // The laptop opens as it arrives
    g.userData.open = near => { lid.rotation.x = -0.24 + (1 - THREE.MathUtils.smoothstep(near, 0.35, 0.95)) * 1.75; };
    mesh(box(4.5, 2.95, 0.11, 0.1), mat(C.ink, 0.35, 0.2), 0, 1.5, 0, lid);
    const phone = group(pc, 2.15, 0.85, 1.25);
    phone.rotation.set(-0.1, -0.35, -0.05);
    mesh(box(0.86, 1.78, 0.1, 0.1), mat(C.ink, 0.3, 0.3), 0, 0, 0, phone);
    spinnable(phone);
    spinnable(pc, 0.2);
    float(pc, 0.05, 0.9);
    showroom = makeShowroom(pc, lid, phone);
  } },
  experience: { tall: 5.9, pose: 'present', at: [1.25, 2.02, 0], size: 0.98, build(g) {
    shadow(g, 5.4, 2.4, 0, 0.005, 0);
    [['Training', -1.35, 0.72, C.peach, '#3b1d0c'], ['Internship', 0, 1.37, C.rust, '#ffffff'], ['Developer', 1.35, 2.02, C.orange, '#3b1d0c']].forEach(([text, x, h, color, ink]) => {
      mesh(box(1.3, h, 1.3, 0.09), color, x, h / 2, 0, g);
      mesh(new THREE.PlaneGeometry(1.14, 0.3), label(text, { w: 320, h: 84, size: 52, color: ink }), x, h - 0.3, 0.655, g);
    });
    const bag = float(spinnable(group(g, -1.35, 1.35, 0.1)), 0.07, 1, 0);
    bag.rotation.y = 0.35;
    mesh(box(0.82, 0.56, 0.26, 0.08), '#8a5a36', 0, 0, 0, bag);
    mesh(box(0.84, 0.06, 0.28, 0.02), '#6c4426', 0, 0.03, 0, bag);
    mesh(box(0.13, 0.13, 0.3, 0.03), mat(C.gold, 0.3, 0.7), 0, 0.02, 0, bag);
    mesh(new THREE.TorusGeometry(0.15, 0.035, 12, 24, Math.PI), '#6c4426', 0, 0.28, 0, bag);
  } },
  skills: { tall: 5.1, pose: 'think', at: [0, 0, 0], size: 1.12, build(g) {
    const ring = group(g, 0, 2.0, 0);
    Object.values(textures.icons).forEach((src, i, list) => {
      const cube = group(ring);
      mesh(box(0.68, 0.68, 0.68, 0.13), mat(C.white, 0.35), 0, 0, 0, cube);
      const face = new THREE.MeshBasicMaterial({ map: picture(src), transparent: true, toneMapped: false });
      for (let k = 0; k < 4; k++) {
        const side = group(cube);
        side.rotation.y = k * Math.PI / 2;
        mesh(new THREE.PlaneGeometry(0.44, 0.44), face, 0, 0, 0.345, side);
      }
      cube.userData.turn = i / list.length * Math.PI * 2;
    });
    g.userData.orbit = ring;
  } },
  contact: { tall: 4.0, pose: 'wave', at: [-0.55, 0, 0], size: 1.05, build(g) {
    const mail = float(spinnable(group(g, 1.25, 1.35, 0.1), 0.3), 0.09, 1);
    mail.rotation.set(0.05, -0.4, 0.08);
    mesh(box(1.5, 1.0, 0.14, 0.07), C.white, 0, 0, 0, mail);
    for (const s of [-1, 1]) {
      const fold = mesh(pill(0.022, 0.84), C.orange, s * 0.35, 0.17, 0.075, mail);
      fold.rotation.z = -s * 0.98;
    }
    mesh(ball(0.19), mat('#d9443f', 0.4), 0.7, 0.48, 0.08, mail);
    mesh(new THREE.PlaneGeometry(0.3, 0.3), label('1', { w: 96, h: 96, size: 64 }), 0.7, 0.48, 0.275, mail);
    shadow(g, 1.9, 1, 1.25, 0.005, 0.1);
  } }
};

/* ---------- What surrounds every set: a turning floor and objects circling in depth ---------- */
const floorTexture = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.translate(512, 512);
  const glow = x.createRadialGradient(0, 0, 20, 0, 0, 500);
  glow.addColorStop(0, 'rgba(255,170,80,.55)'); glow.addColorStop(0.55, 'rgba(255,170,80,.2)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
  x.fillStyle = glow;
  x.beginPath(); x.arc(0, 0, 500, 0, 7); x.fill();
  x.strokeStyle = '#ee7a22';
  x.lineWidth = 3;
  for (let r = 80; r <= 480; r += 80) { x.globalAlpha = 1 - r / 560; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  const fade = x.createRadialGradient(0, 0, 60, 0, 0, 490);
  fade.addColorStop(0, 'rgba(238,122,34,.75)'); fade.addColorStop(1, 'rgba(238,122,34,0)');
  x.globalAlpha = 1;
  x.strokeStyle = fade;
  for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, 80); x.lineTo(0, 490); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
})();
// [kind, size]
const ORBIT = {
  home: [['gear', 0.95], ['ball', 0.75], ['cube', 0.7], ['ring', 0.8], ['gear', 0.6], ['ball', 0.4], ['cube', 0.45]],
  about: [['ball', 0.5], ['ring', 0.55], ['cube', 0.45], ['pen', 0.6]],
  projects: [['gear', 1.0], ['cube', 0.75], ['ball', 0.8], ['code', 0.9], ['ring', 0.8], ['ball', 0.4], ['gear', 0.6]],
  experience: [['gear', 0.95], ['ball', 0.65], ['cube', 0.6], ['ring', 0.7], ['ball', 0.35], ['gear', 0.55]],
  skills: [['ball', 0.4], ['gear', 0.55], ['ring', 0.45]],
  contact: [['ball', 0.5], ['ring', 0.55], ['cube', 0.5], ['gear', 0.6]]
};
function surround(g, name, tall) {
  const tilt = group(g, 0, 0.02, -0.3);
  tilt.rotation.x = -Math.PI / 2 + 0.16;
  const floor = mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: floorTexture, transparent: true, depthWrite: false, toneMapped: false }), 0, 0, 0, tilt);
  floor.renderOrder = -1;
  const things = ORBIT[name].map(([kind, size], i, list) => {
    const o = group(g);
    LOOSE[kind](o);
    o.scale.setScalar(size);
    return { o, i, turn: i / list.length * Math.PI * 2, wide: i % 2 ? 0.86 : 1 };
  });
  // near: 1 when the set has arrived, 0 while its parts are still scattered
  return (time, near, half) => {
    const reach = Math.min(half, 4.1);
    floor.scale.setScalar(reach * (0.5 + near * 0.5));
    floor.rotation.z = time * 0.08 + scrollY * 0.0009;
    floor.material.opacity = near;
    for (const { o, i, turn, wide } of things) {
      const a = turn + time * 0.2 + scrollY * 0.0016 + (1 - near) * 1.6;
      // A tilted ring: low in front of the set, high behind it
      const far = 1 + (1 - near) * 0.5;
      o.position.set(Math.cos(a) * (reach - 0.45) * wide * far, tall * 0.5 - Math.sin(a) * tall * 0.37 * wide * far, Math.sin(a) * 2.1 - 0.5 - (1 - near) * 5);
      o.rotation.set(time * 0.25 + i, time * 0.35 + scrollY * 0.003 + i * 2, i);
    }
  };
}

/* ---------- Stage ---------- */
function start() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  canvas.id = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  document.documentElement.classList.add('has-3d');
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const world = new THREE.Scene();
  const env = new THREE.PMREMGenerator(renderer);
  world.environment = env.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.62;
  const sun = new THREE.DirectionalLight('#fff3e2', 2.1);
  sun.position.set(-3, 5, 6);
  const rim = new THREE.DirectionalLight('#ffcf9e', 1.5);
  rim.position.set(5, 3, -4);
  world.add(sun, rim);

  const FOV = 24;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
  let W = 0, H = 0;
  function resize() {
    W = document.documentElement.clientWidth;
    H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.75 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // One world unit at z = 0 is one CSS pixel
    camera.position.z = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.far = camera.position.z * 3;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  const spots = [...document.querySelectorAll('.scene')].map(el => {
    const set = SETS[el.dataset.scene];
    const g = group(world);
    set.build(g);
    return { el, set, g, shown: calm ? 1 : 0, section: el.closest('section'), around: surround(g, el.dataset.scene, set.tall) };
  });
  const me = buildCharacter();
  world.add(me.root);

  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  pointer.x = innerWidth / 2; pointer.y = innerHeight / 2;

  const ray = new THREE.Raycaster();
  let hovered = null, moved = false;
  function deviceAt(event) {
    if (calm || event.target.closest?.('a, button, input, textarea, label, .handle, [data-screen], .nav, .bubble')) return null;
    ray.setFromCamera(new THREE.Vector2(event.clientX / W * 2 - 1, 1 - event.clientY / H * 2), camera);
    const inView = spinners.filter(turn => { for (let p = turn; p; p = p.parent) if (!p.visible) return false; return true; });
    let hit = ray.intersectObjects(inView, true)[0]?.object;
    while (hit && !('spin' in hit.userData)) hit = hit.parent;
    return hit || null;
  }
  addEventListener('click', e => {
    const turn = deviceAt(e);
    if (turn && turn.userData.spin === 1) turn.userData.spin = 0;
  });
  addEventListener('pointermove', e => {
    if (moved || e.pointerType === 'touch') return;
    moved = true;
    requestAnimationFrame(() => {
      moved = false;
      hovered = deviceAt(e);
      document.body.style.cursor = hovered ? 'pointer' : '';
    });
  }, { passive: true });
  function turnDevices(dt) {
    for (const turn of spinners) {
      const u = turn.userData;
      u.hover += ((turn === hovered ? 1 : 0) - u.hover) * Math.min(1, dt * 10);
      if (u.auto !== null && !calm && u.seen) { u.auto -= dt; if (u.auto <= 0) { u.auto = null; u.spin = 0; } }
      if (u.spin < 1) u.spin = Math.min(1, u.spin + dt / 1.35);
      // Runs slightly past the front, then settles back
      const t = u.spin - 1;
      turn.rotation.y = u.spin === 1 ? 0 : (1 + 2.1 * t ** 3 + 1.1 * t ** 2) * Math.PI * 2;
      const lift = Math.sin(u.spin * Math.PI);
      turn.position.z = u.z - lift * 1.5;
      turn.scale.setScalar(1 + u.hover * 0.035);
    }
  }

  let current = null, flight = 0, blinkAt = 2;
  const from = { x: 0, y: 0, z: 0, s: 1 };
  const joints = POSES.wave.map(a => [...a]);
  const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

  function place(spot) {
    const r = spot.el.getBoundingClientRect();
    const unit = Math.min(r.height / spot.set.tall, r.width / (spot.set.wide || 1));
    return { r, unit, x: r.left + r.width / 2 - W / 2, y: H / 2 - r.bottom + unit * 0.12 };
  }
  function stand(spot, p) {
    // His place in the set, carried along as the set turns and travels
    at.fromArray(spot.set.at).multiplyScalar(p.unit).applyEuler(spot.g.rotation).add(spot.g.position);
    return { x: at.x, y: at.y, z: at.z, s: p.unit * spot.set.size };
  }
  const at = new THREE.Vector3();
  const lean = { x: 0, y: 0 };
  const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
  // Scrolling moves the camera: a set arrives from the distance, turns while it is on stage, and recedes as it leaves
  function travel(spot, p, grow) {
    const g = spot.g;
    const off = ((p.r.top + p.r.bottom) / 2 - H / 2) / H;
    const arriving = calm ? 0 : smooth(off, 0.14, 0.95), leaving = calm ? 0 : smooth(-off, 0.14, 0.95);
    const s = spot.section.getBoundingClientRect();
    const through = calm ? 0 : clamp((H / 2 - s.top) / s.height, 0, 1) - 0.5;
    spot.near = Math.min(grow, 1 - Math.max(arriving, leaving));
    const z = -(1 - spot.near) * camera.position.z * 1.1;
    // Keep it over its own column however far away it is
    const k = (camera.position.z - z) / camera.position.z;
    g.position.set(p.x * k, p.y * k, z);
    g.scale.setScalar(p.unit);
    g.rotation.set(0.05 + lean.y * 0.16 + arriving * 0.45 - leaving * 0.3, lean.x * 0.5 + through * 0.55 + (arriving - leaving) * 1.3 + (1 - grow) * 2.2, 0);
  }

  const drawBackdrop = backdrop();
  const clock = new THREE.Clock();
  let time = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!calm) time += dt;
    if (!calm) {
      const follow = 1 - Math.exp(-dt * 5);
      lean.x += (pointer.x / W - 0.5 - lean.x) * follow;
      lean.y += (pointer.y / H - 0.5 - lean.y) * follow;
    }
    let best = null, nearest = Infinity, seen = false;
    for (const spot of spots) {
      const p = spot.p = place(spot);
      const inView = p.r.bottom > -60 && p.r.top < H + 60;
      spot.g.visible = inView;
      seen ||= inView;
      const gap = Math.abs((p.r.top + p.r.bottom) / 2 - H / 2) - (spot === current ? 60 : 0);
      if (gap < nearest) { nearest = gap; best = spot; }
      travel(spot, p, 1 - (1 - spot.shown) ** 3);
      if (!inView) continue;
      if (spot.shown < 1 && p.r.top < H * 0.85) spot.shown = Math.min(1, spot.shown + dt * 0.8);
      if (spot.shown === 1 && !spot.ready) {
        spot.ready = true;
        spinners.forEach(turn => { for (let p = turn; p; p = p.parent) if (p === spot.g) turn.userData.seen = true; });
      }
      spot.around(time, spot.near, p.r.width / 2 / p.unit);
      spot.g.userData.open?.(spot.near);
      const ring = spot.g.userData.orbit;
      if (ring) ring.children.forEach(cube => {
        const a = cube.userData.turn + time * 0.24 + scrollY * 0.0016;
        cube.position.set(Math.cos(a) * 1.95, 0.25 - Math.sin(a) * 1.5, Math.sin(a) * 1.7 - 0.15);
        cube.rotation.set(0.12, time * 0.3 + a, 0);
      });
    }
    turnDevices(dt);
    showroom?.(dt, lean.x);
    drawBackdrop?.(time, lean.x);
    for (const f of floaters) {
      f.obj.position.y = f.y + Math.sin(time * f.speed + f.phase) * f.amount;
      if (f.spin) f.obj.rotation.y = f.ry + time * f.spin;
    }

    // Fly to whichever set is nearest the middle of the window
    if (best !== current) {
      if (current) Object.assign(from, { x: me.root.position.x, y: me.root.position.y, z: me.root.position.z, s: me.root.scale.x });
      flight = current && !calm ? 1 : 0;
      current = best;
    }
    const to = stand(current, current.p);
    flight = Math.max(0, flight - dt / 1.05);
    const k = ease(1 - flight);
    const arc = Math.sin(k * Math.PI);
    me.root.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, (from.z + (to.z - from.z) * k) + arc * 120);
    me.root.scale.setScalar(from.s + (to.s - from.s) * k);
    if (!flight) { me.root.position.set(to.x, to.y, to.z); me.root.scale.setScalar(to.s); }
    // One full turn on the way
    me.root.rotation.set(current.g.rotation.x * k, current.g.rotation.y * k + (flight ? k * Math.PI * 2 : 0), -Math.sign(to.x - from.x) * arc * 0.3);
    me.root.visible = seen || flight > 0;

    // Pose
    const name = current.el.dataset.scene;
    const flying = flight > 0.3;
    const pose = POSES[flying ? 'fly' : current.set.pose];
    const blend = calm ? 1 : 1 - Math.exp(-dt * 9);
    me.arms.forEach((arm, i) => {
      for (let j = 0; j < 4; j++) joints[i][j] += (pose[i][j] - joints[i][j]) * blend;
      arm.shoulder.rotation.set(joints[i][0], 0, joints[i][1] + Math.sin(time * 1.6 + i) * 0.02);
      arm.elbow.rotation.set(joints[i][2], 0, joints[i][3]);
    });
    if (!flying && current.set.pose === 'wave') me.arms[0].elbow.rotation.z += Math.sin(time * 7) * 0.28 * Math.max(0, Math.sin(time * 0.9) + 0.35);
    const pointing = !flying && current.set.pose === 'point';
    me.arms[0].fingers.children.forEach(f => f.scale.setScalar(pointing && !f.userData.point ? 0.55 : 1));
    me.gradCap.visible = name === 'about' && !flying;
    me.laptop.visible = false;
    me.body.scale.y = 1 + Math.sin(time * 2) * 0.008;

    // He turns towards the pointer and blinks
    const hx = me.root.position.x + W / 2, hy = H / 2 - me.root.position.y - me.root.scale.x * 2.3;
    const lx = THREE.MathUtils.clamp((pointer.x - hx) / 500, -1, 1), ly = THREE.MathUtils.clamp((pointer.y - hy) / 400, -1, 1);
    const turn = calm ? 0 : lx, tip = calm ? 0 : ly;
    me.head.rotation.y += (turn * 0.5 - me.head.rotation.y) * blend * 0.6;
    me.head.rotation.x += (tip * 0.22 + (name === 'projects' ? 0.1 : 0) - me.head.rotation.x) * blend * 0.6;
    me.head.rotation.z = Math.sin(time * 1.1) * 0.025;
    me.body.rotation.y += (turn * 0.14 - me.body.rotation.y) * blend * 0.4;
    if (time > blinkAt + 0.16) blinkAt = time + 2 + Math.random() * 3;
    const shut = time > blinkAt ? 0.08 : 1;
    me.eyes.forEach(({ eye, pupil }) => {
      eye.scale.y = shut;
      pupil.position.x = turn * 0.032;
      pupil.position.y = -tip * 0.028;
    });

    if (seen || flight > 0) renderer.render(world, camera);
    else renderer.clear();
  }

  // Pause in background tabs; with reduced motion, draw only when the page moves
  if (calm) {
    const draw = () => requestAnimationFrame(frame);
    addEventListener('scroll', draw, { passive: true });
    addEventListener('resize', draw);
    draw();
    setTimeout(draw, 600);
  } else {
    renderer.setAnimationLoop(frame);
    document.addEventListener('visibilitychange', () => renderer.setAnimationLoop(document.hidden ? null : frame));
  }
  canvas.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null);
    canvas.remove();
    document.documentElement.classList.remove('has-3d');
    window.drawFlatCharacter?.();
  });
}

/* ---------- Loose objects drifting behind the page ---------- */
function gear(r = 0.5, teeth = 9) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    [[0, 0.76], [0.12, 1], [0.42, 1], [0.54, 0.76]].forEach(([part, reach], k) => {
      const a = (i + part) / teeth * Math.PI * 2;
      s[i || k ? 'lineTo' : 'moveTo'](Math.cos(a) * r * reach, Math.sin(a) * r * reach);
    });
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.32, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).center();
}
const LOOSE = {
  gear: g => mesh(gear(), mat(C.orange, 0.4), 0, 0, 0, g),
  ring: g => mesh(new THREE.TorusGeometry(0.34, 0.14, 20, 44), mat(C.peach, 0.4), 0, 0, 0, g),
  ball: g => mesh(ball(0.36), mat(C.rust, 0.25), 0, 0, 0, g),
  cube: g => mesh(box(0.62, 0.62, 0.62, 0.12), mat(C.gold, 0.4), 0, 0, 0, g),
  bubble: g => mesh(ball(0.5), new THREE.MeshStandardMaterial({ color: '#ffb27a', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28 }), 0, 0, 0, g),
  code: g => { bracket(g, -0.34, 0, 0, true, C.orange, 1); mesh(pill(0.06, 0.42), C.gold, 0, 0, 0, g).rotation.z = -0.32; bracket(g, 0.34, 0, 0, false, C.orange, 1); },
  flower: g => {
    for (let i = 0; i < 6; i++) mesh(ball(0.19), mat('#ff8f6b', 0.5), Math.cos(i * Math.PI / 3) * 0.29, Math.sin(i * Math.PI / 3) * 0.29, 0, g).scale.z = 0.55;
    mesh(ball(0.17), C.gold, 0, 0, 0.06, g);
  },
  pen: g => {
    const p = group(g);
    p.rotation.z = -0.7;
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 24), C.orange, 0, 0.08, 0, p);
    mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 24), mat(C.metal, 0.3, 0.6), 0, 0.46, 0, p);
    mesh(ball(0.11), C.rust, 0, 0.52, 0, p);
    mesh(new THREE.ConeGeometry(0.11, 0.24, 24), C.peach, 0, -0.43, 0, p).rotation.x = Math.PI;
    mesh(new THREE.ConeGeometry(0.042, 0.09, 16), C.ink, 0, -0.51, 0, p).rotation.x = Math.PI;
  },
  cursor: g => {
    const s = new THREE.Shape([[0, 0], [0, -0.82], [0.2, -0.64], [0.34, -0.94], [0.48, -0.87], [0.34, -0.58], [0.6, -0.56]].map(p => new THREE.Vector2(...p)));
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).center(), mat('#7a3a1a', 0.35), 0, 0, 0, g);
  }
};
// [kind, x across the window, y down the window, size in px, how much it follows the scroll]
const DRIFT = [['gear', 0.045, 0.2, 88, 0.3], ['bubble', 0.1, 0.52, 64, 0.16], ['pen', 0.05, 0.82, 92, 0.36], ['flower', 0.955, 0.34, 84, 0.28], ['ring', 0.95, 0.72, 92, 0.38],
  ['ball', 0.985, 0.08, 46, 0.2], ['cube', 0.035, 1.12, 66, 0.26], ['cursor', 0.94, 1.1, 74, 0.33], ['bubble', 0.9, 0.55, 44, 0.12], ['bubble', 0.5, 0.95, 56, 0.1],
  ['code', 0.06, 0.42, 88, 0.22], ['bubble', 0.42, 0.25, 34, 0.14], ['gear', 0.97, 0.98, 60, 0.24], ['bubble', 0.7, 0.05, 48, 0.17]];

function backdrop() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  canvas.id = 'backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const world = new THREE.Scene();
  const env = new THREE.PMREMGenerator(renderer);
  world.environment = env.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight('#fff3e2', 2.2);
  sun.position.set(-3, 5, 6);
  world.add(sun);
  const camera = new THREE.OrthographicCamera();
  camera.position.z = 500;
  camera.near = 1; camera.far = 1000;
  let W, H;
  const things = DRIFT.map(([kind, x, y, size, pull], i) => {
    const g = group(world);
    LOOSE[kind](g);
    return { g, x, y, size, pull, i };
  });
  function resize() {
    W = document.documentElement.clientWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.setSize(W, H, false);
    camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2;
    camera.updateProjectionMatrix();
    const small = W < 700 ? 0.42 : W < 1200 ? 0.66 : 1;
    things.forEach(t => { t.g.userData.size = t.size * small; t.g.scale.setScalar(t.size * small); });
  }
  resize();
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  return (time, lean) => {
    const span = H * 1.3;
    for (const { g, x, y, pull, i } of things) {
      const at = (((y * H - scrollY * pull - time * (6 + i % 4 * 3)) % span) + span) % span - H * 0.15;
      // Solid objects stay in the margins, clear of the text, even if that puts part of them off screen
      let px = (x - 0.5) * W;
      if (Math.abs(x - 0.5) > 0.35) px = Math.sign(px) * Math.max(Math.abs(px), Math.min(W - 40, 1160) / 2 + g.scale.x * 0.62 + 18);
      // Nearer and larger as they rise
      g.scale.setScalar(g.userData.size * (calm ? 1 : 1.35 - Math.min(1, Math.max(0, at / H)) * 0.75));
      g.position.set(px + Math.sin(time * 0.4 + i * 2) * 8 - lean * 16 * (1 + pull), H / 2 - at, 0);
      g.rotation.set(Math.sin(time * 0.35 + i) * 0.4 + 0.2, Math.sin(time * 0.3 + i * 1.3) * 0.7, time * (i % 2 ? 0.12 : -0.12) + scrollY * 0.0012 * (i % 2 ? 1 : -1));
    }
    renderer.render(world, camera);
  };
}

try {
  start();
} catch (error) {
  document.getElementById('scene')?.remove();
  document.documentElement.classList.remove('has-3d');
  window.drawFlatCharacter?.();
}

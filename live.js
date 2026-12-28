import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RGBELoader } from './vendor/RGBELoader.js';

const canvas = document.getElementById('bg3d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: DPR < 1.6, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
const ENV = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

let HDRI = null, LAMP = null, ROAD = null, AMB = null;
new RGBELoader().load('./vendor/hdri/cobblestone_street_night_1k.hdr', tex => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  HDRI = pmrem.fromEquirectangular(tex).texture; tex.dispose();
  if (ROAD) { ROAD.s.environment = HDRI; ROAD.s.environmentIntensity = 0.3; }
});
new GLTFLoader().load('./vendor/models/street_lamp_02/street_lamp_02.gltf', gltf => {
  LAMP = gltf.scene; LAMP.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (ROAD) mountLamp(ROAD);
});
new GLTFLoader().load('./vendor/models/ambulance/ambulance.glb', gltf => {
  AMB = gltf.scene;
  AMB.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}, undefined, () => {});
const MODELS = {};
const MODEL_IDS = ['street_lamp_02','metal_office_desk','painted_wooden_chair_02','desk_lamp_arm_01','potted_plant_02','wooden_bookshelf_worn','brass_goblets','wooden_display_shelves_01','concrete_road_barrier'];
MODEL_IDS.forEach(id => {
  new GLTFLoader().load(`./vendor/models/${id}/${id}.gltf`, gltf => {
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    MODELS[id] = gltf.scene;
    if (typeof onModelReady === 'function') onModelReady(id);
  }, undefined, () => {});
});
function placeModel(parent, id, opts) {
  const src = MODELS[id]; if (!src) return null;
  const m = src.clone(true);
  const o = Object.assign({ x: 0, y: 0, z: 0, rotY: 0, h: null, scale: null }, opts || {});
  if (o.h) { const b0 = new THREE.Box3().setFromObject(m); m.scale.setScalar(o.h / (b0.max.y - b0.min.y)); }
  if (o.scale) m.scale.setScalar(o.scale);
  const b1 = new THREE.Box3().setFromObject(m);
  m.position.set(o.x - (b1.min.x + b1.max.x) / 2, o.y - b1.min.y, o.z - (b1.min.z + b1.max.z) / 2);
  m.rotation.y = o.rotY;
  parent.add(m);
  return m;
}
function mountLamp(road) {
  if (!LAMP || !road.lamp) return;
  const m = LAMP.clone(true);
  const bb = new THREE.Box3().setFromObject(m), h = bb.max.y - bb.min.y;
  const k = 6.4 / h; m.scale.setScalar(k);
  const bb2 = new THREE.Box3().setFromObject(m);
  m.position.y = -bb2.min.y; road.lamp.add(m);
  if (road.proceduralMast) road.proceduralMast.visible = false;
  if (road.proc) road.proc.visible = false;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), EM(0xffe7c2, 8));
  bulb.position.set(6.1, 6.25, -12.4); road.s.add(bulb);
}
const M = (c, r = 0.35, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const EM = (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: 0x050505, emissive: c, emissiveIntensity: i, roughness: 0.4 });
const METAL = (c = 0x9aa0a6, r = 0.32) => M(c, r, 1);
const GLASS = (c = 0xbfe6ff, o = 0.22) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0, transparent: true, opacity: o, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const DOT = dotTexture();
const points = (n, spread, col, size, y = 0) => {
  const g = new THREE.BufferGeometry(); const a = [];
  for (let i = 0; i < n; i++) a.push((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 0.8 + y, (Math.random() - 0.5) * spread * 0.6);
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, map: DOT, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
};

const PORTRAIT = () => innerHeight > innerWidth;
function sceneKit(fov, pos, look) {
  const s = new THREE.Scene();
  s.environment = ENV; s.environmentIntensity = 0.45;
  const c = new THREE.PerspectiveCamera(PORTRAIT() ? fov * 1.95 : fov, innerWidth / innerHeight, 0.1, 120);
  c.position.set(...pos); c.lookAt(new THREE.Vector3(...look));
  return { s, c, look: new THREE.Vector3(...look) };
}
function sun(s, intensity = 2.2, pos = [6, 9, 7], col = 0xffffff, shadow = true) {
  const l = new THREE.DirectionalLight(col, intensity); l.position.set(...pos);
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.camera.near = 1; l.shadow.camera.far = 40; l.shadow.camera.left = -12; l.shadow.camera.right = 12; l.shadow.camera.top = 12; l.shadow.camera.bottom = -12; }
  s.add(l); return l;
}
function fill(s, col, i = 12, pos = [0, 2, 6]) { const l = new THREE.PointLight(col, i, 30, 2); l.position.set(...pos); s.add(l); return l; }
function ground(s, y, col, rough = 0.5, metal = 0.15) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), M(col, rough, metal));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; s.add(m); return m;
}
const box = (w, h, d, mat, r = 0.04) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 3)), mat);

/* ---------- 1. hero: globe ---------- */
function globe() {
  const { s, c, look } = sceneKit(38, [0, 1.25, 11.2], [0, 0.9, 0]);
  const g = new THREE.Group(); g.position.y = -2.75; g.position.x = 0.55; g.scale.setScalar(0.54); s.add(g);
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.45, 48, 48),
    new THREE.MeshStandardMaterial({ color: 0x070f1c, roughness: 0.82, metalness: 0.15, envMapIntensity: 0.35, emissive: 0x0a1830, emissiveIntensity: 0.5 }));
  core.castShadow = true; g.add(core);
  const cloud = points(520, 5.4, 0xdcecff, 0.075, 0.35); cloud.scale.setScalar(1.0); g.add(cloud);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(2.62, 48, 48), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(0x5fa8ff) } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vP = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; varying vec3 vN; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), 2.6); gl_FragColor = vec4(uColor, f * 0.6); }'
  }));
  g.add(atmo);
  const rings = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(2.62 + i * 0.2, 0.007, 6, 128),
      new THREE.MeshBasicMaterial({ color: 0x9ed0ff, transparent: true, opacity: 0.35 }));
    t.rotation.set(Math.PI / 2.3 + i * 0.3, 0.3 * i, 0.4 * i); g.add(t); rings.push(t);
  }
  sun(s, 2.4, [6, 9, 7]); fill(s, 0x4d8fe0, 26, [-5, 2, -3]);
  return { s, c, update(t, p) {
    g.rotation.y = t * 0.07 + p * 1.4;
    cloud.rotation.y = -t * 0.03;
    rings.forEach((r, i) => (r.rotation.z = 0.4 * i + t * 0.05 * (i ? -1 : 1)));
    c.position.z = 10.5 - p * 3.2; c.position.x = p * 0.8; c.lookAt(look);
  } };
}

/* ---------- 2. about: constellation ---------- */
function nodes() {
  const { s, c, look } = sceneKit(40, [0, 0.5, 11], [0, 0, 0]);
  const P = []; const g = new THREE.Group(); g.position.y = 2.6; s.add(g);
  for (let i = 0; i < 24; i++) P.push(new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3));
  const geo = new THREE.SphereGeometry(0.09, 12, 12);
  P.forEach((p, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe8dcff, emissive: 0x9a7bff, emissiveIntensity: 1.8, roughness: 0.3 }));
    m.position.copy(p); m.scale.setScalar(0.8 + Math.random() * 0.9); g.add(m);
  });
  const lm = new THREE.LineBasicMaterial({ color: 0xb9a6ff, transparent: true, opacity: 0.26 });
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    if (P[i].distanceTo(P[j]) < 2.7) {
      const bg = new THREE.BufferGeometry().setFromPoints([P[i], P[j]]); g.add(new THREE.Line(bg, lm));
    }
  }
  g.add(points(160, 12, 0xb79cff, 0.06));
  fill(s, 0xb79cff, 18, [-4, 1, -2]);
  return { s, c, update(t, p) {
    g.rotation.y = Math.sin(t * 0.1) * 0.18 + p * 0.5; g.rotation.x = p * 0.1;
    c.position.set(p * 1.6, 0.5 - p * 0.4, 11 - p * 2.6); c.lookAt(look);
  } };
}

/* ---------- 3. the road: night highway ---------- */
function roadway() {
  const { s, c, look } = sceneKit(42, [1.2, 1.35, 9.5], [-0.4, 2.05, -34]);
  const roadGround = ground(s, 0, 0x05060a, 0.07, 0.55); roadGround.material.envMapIntensity = 0.08;
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2eee2, emissive: 0xfff0d4, emissiveIntensity: 0.45, roughness: 0.5 });
  const dashGeo = new THREE.PlaneGeometry(0.34, 2.2); const dashes = new THREE.InstancedMesh(dashGeo, paint, 22);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  for (let i = 0; i < 22; i++) { m4.compose(new THREE.Vector3(-1.5, 0.012, 8 - i * 4.2), q, new THREE.Vector3(1, 1, 1)); dashes.setMatrixAt(i, m4); }
  dashes.instanceMatrix.needsUpdate = true; s.add(dashes);
  [-6.4, 3.4].forEach(x => { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 120), paint); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.011, -40); s.add(e); });
  const poleMat = METAL(0x1a1e20, 0.4);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 9.4, 14), poleMat);
  mast.position.set(3.1, 4.7, -13); mast.castShadow = true; s.add(mast);
  const lampHolder = new THREE.Group(); lampHolder.position.set(6.1, 0, -12.4); s.add(lampHolder);
  const proc = new THREE.Group(); s.add(proc);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 10), poleMat);
  arm.rotation.z = Math.PI / 2; arm.position.set(1.6, 9.3, -13); proc.add(arm);
  const head = box(1.15, 0.3, 0.7, poleMat, 0.08); head.position.set(0.05, 9.22, -13); head.castShadow = true; proc.add(head);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.44), EM(0xfff0cf, 6)); lens.rotation.x = Math.PI / 2; lens.position.set(0.05, 9.05, -13); proc.add(lens);
  const spot = new THREE.SpotLight(0xffcf96, 90, 30, 0.7, 0.7, 1.6);
  spot.position.set(6.1, 6.2, -12.4); spot.target.position.set(5.2, 0, -16); spot.angle = 1.0; spot.intensity = 260; spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.001; s.add(spot, spot.target);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 10), poleMat); sign.position.set(-9.5, 2.7, -26); s.add(sign);
  const signPlate = box(2.6, 0.9, 0.09, new THREE.MeshStandardMaterial({ color: 0x8f9498, roughness: 0.55, metalness: 0.5 }), 0.04);
  signPlate.position.set(-11.5, 5.0, -30); signPlate.rotation.y = 0.24; s.add(signPlate);
  const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 128;
  const g2 = glowCv.getContext('2d'); const rg = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,232,190,1)'); rg.addColorStop(0.35, 'rgba(255,196,120,0.4)'); rg.addColorStop(1, 'rgba(255,170,80,0)');
  g2.fillStyle = rg; g2.fillRect(0, 0, 128, 128);
  const glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const halo = new THREE.Sprite(glowMat); halo.scale.set(3.0, 3.0, 1); halo.position.set(6.1, 6.4, -12.4); s.add(halo);
  const bShape = new THREE.Shape();
  bShape.moveTo(-0.34, 0); bShape.lineTo(0.34, 0); bShape.lineTo(0.24, 0.34);
  bShape.lineTo(0.13, 0.92); bShape.lineTo(-0.13, 0.92); bShape.lineTo(-0.24, 0.34); bShape.closePath();
  const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 46, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  const barrier = new THREE.Mesh(bGeo, M(0x4f5459, 0.6, 0.06)); barrier.material.envMapIntensity = 0.12;
  barrier.rotation.y = Math.PI / 2; barrier.position.set(5.2, 0, 9); barrier.castShadow = true; barrier.receiveShadow = true; s.add(barrier);
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(90, 12), new THREE.MeshBasicMaterial({ color: 0x241a12 }));
  hz.position.set(0, 5.6, -62); s.add(hz);
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x11161f });
  for (let i = 0; i < 46; i++) {
    const h = 2.2 + ((i * 13) % 11) * 0.35, w = 0.75 + ((i * 7) % 5) * 0.2;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), darkMat);
    tree.position.set(-46 + i * 2.1, h / 2 - 0.8, -68 - ((i * 5) % 11)); s.add(tree);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(64, 1.3, 3.4), darkMat);
  deck.position.set(0, 4.9, -44); s.add(deck);
  [-16, 14].forEach(x => { const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.9, 2.2), darkMat); pier.position.set(x, 2.4, -44); s.add(pier); });
  const glowBand = new THREE.Mesh(new THREE.PlaneGeometry(90, 3.2), new THREE.MeshBasicMaterial({ color: 0xffb877, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowBand.position.set(0, 1.0, -64); s.add(glowBand);
  sun(s, 1.6, [-8, 11, 8], 0xffd2a8, false); fill(s, 0xffb066, 30, [4, 4, 2]);
  const roadRef = { s, lamp: lampHolder, proceduralMast: mast, proc };
  ROAD = roadRef;
  if (HDRI) { s.environment = HDRI; s.environmentIntensity = 0.3; }
  if (LAMP) mountLamp(roadRef);
  return { s, c, update(t, p) {
    c.position.set(1.6 - p * 1.2, 1.7 + p * 0.5, 11 - p * 5.5); c.lookAt(look);
    dashes.position.z = 0; dashes.rotation.y = 0;
  } };
}

/* ---------- 4. sevds: junction ---------- */
function junction() {
  const { s, c, look } = sceneKit(40, [2.9, 3.3, 13.2], [-0.7, 0.9, -10]);
  s.environmentIntensity = 0.22; s.background = new THREE.Color(0x04050a); s.fog = new THREE.Fog(0x05060c, 30, 78);
  ground(s, 0, 0x26262e, 0.26, 0.34);
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2eee2, emissive: 0xfff6e8, emissiveIntensity: 1.0, roughness: 0.55 });
  const cw = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 5), paint, 7);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  for (let i = 0; i < 7; i++) { m4.compose(new THREE.Vector3(-4.2 + i * 1.5, 0.014, 4.4), q, new THREE.Vector3(1, 1, 1)); cw.setMatrixAt(i, m4); }
  cw.instanceMatrix.needsUpdate = true; s.add(cw);
  const poleMat = METAL(0x22262a, 0.4);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.8, 12), poleMat); mast.position.set(4.4, 2.9, -4); mast.castShadow = true; s.add(mast);
  const headPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.7, 12), poleMat);
  headPole.position.set(1.1, 1.85, -4); headPole.castShadow = true; s.add(headPole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 10), poleMat); arm.rotation.z = Math.PI / 2; arm.position.set(2.75, 4.62, -4); s.add(arm);
  const housing = box(0.52, 1.42, 0.44, METAL(0x2b2d30, 0.4), 0.08); housing.position.set(1.1, 3.85, -4); housing.castShadow = true; s.add(housing);
  [[0xff2f2f, 6.5], [0x2a1c06, 0.06], [0x06251a, 0.06]].forEach(([col, inten], i) => {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.145, 24), EM(col, inten)); l.position.set(1.1, 4.31 - i * 0.45, -3.79); s.add(l);
  });
  fill(s, 0xff2a2a, 30, [1.1, 4.3, -3.2]);
  const vehKey = new THREE.PointLight(0xfff6ee, 190, 28, 1.7); vehKey.position.set(3.2, 5.0, -2.6); s.add(vehKey);
  const zebraKey = new THREE.PointLight(0xdfe9ff, 230, 30, 1.6); zebraKey.position.set(-1.2, 7, 7); s.add(zebraKey);
  const ambKey = new THREE.PointLight(0xfff8f0, 620, 30, 1.6); ambKey.position.set(4.6, 6.0, 1.0); s.add(ambKey);
  const veh = new THREE.Group(); veh.position.set(-2.9, 0, -13); s.add(veh);
  const bodyMat = M(0xe8e6e2, 0.34, 0.2);
  const body = box(2.9, 2.3, 5.2, bodyMat, 0.16); body.position.y = 1.5; body.castShadow = true; veh.add(body);
  const cab = box(2.8, 1.4, 1.6, bodyMat, 0.18); cab.position.set(0, 1.0, 3.1); cab.castShadow = true; veh.add(cab);
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.95), M(0x0a1014, 0.12, 0.8)); wind.position.set(0, 1.3, 3.92); veh.add(wind);
  const stripe = box(2.92, 0.28, 5.22, M(0xff3a2a, 0.4), 0.05); stripe.position.y = 1.18; veh.add(stripe);
  const tyreMat = M(0x0c0d10, 0.85, 0.05);
  [[-1.35, 1.7], [1.35, 1.7], [-1.35, -1.6], [1.35, -1.6]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 18), tyreMat);
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); w.castShadow = true; veh.add(w);
  });
  const band = box(2.94, 0.62, 3.4, M(0x0d1418, 0.14, 0.7), 0.06); band.position.set(0, 2.06, 0.4); veh.add(band);
  const bar = box(1.7, 0.15, 0.42, M(0x1a1c20, 0.5, 0.2), 0.05); bar.position.set(0, 2.72, 1.4); veh.add(bar);
  [[-0.45, 0xff2a2a], [0.45, 0x2f7bff]].forEach(([x, col]) => {
    const lens2 = box(0.7, 0.1, 0.34, EM(col, 7), 0.03); lens2.position.set(x, 2.8, 1.4); veh.add(lens2);
  });
  const bumper = box(2.7, 0.34, 0.3, M(0x2a2c30, 0.6, 0.3), 0.06); bumper.position.set(0, 0.62, 3.9); veh.add(bumper);
  [[-0.7, 0xff2a2a], [0.7, 0x2f7bff]].forEach(([x, col]) => {
    const l = box(0.6, 0.18, 0.42, EM(col, 4), 0.04); l.position.set(x, 2.78, 2.1); veh.add(l);
    const pl = new THREE.PointLight(col, 18, 12, 2); pl.position.set(x, 3, 2.6); veh.add(pl);
  });
  const cityMat = M(0x14171c, 0.92, 0.02);
  for (let i = 0; i < 16; i++) {
    const h = 3.4 + ((i * 7) % 6) * 1.1, w = 1.5 + ((i * 5) % 4) * 0.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.4), cityMat);
    b.position.set(-20 + i * 2.6, h / 2, -22 - ((i * 3) % 5) * 1.2); s.add(b);
  }
  const cityGlow = new THREE.Mesh(new THREE.PlaneGeometry(84, 4.2), new THREE.MeshBasicMaterial({ color: 0xffa068, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  cityGlow.position.set(0, 2.6, -21); s.add(cityGlow);
  sun(s, 2.9, [-6, 9, 7], 0xffe3d6, false); fill(s, 0xff6f60, 14, [-1, 4, 4]); fill(s, 0xcfe0ff, 16, [3, 7, 6]); fill(s, 0xbfd4ff, 9, [-3, 3, 9]);
  const junctionStage = new THREE.Group(); s.add(junctionStage);
  function dressJunction() {
    if (!MODELS['concrete_road_barrier'] || junctionStage.userData.done) return;
    junctionStage.userData.done = true;
    [[4.3, 0, 1.6, 0], [4.5, 0, -2.4, 0.03], [4.7, 0, -6.4, -0.02]].forEach(([x, y, z, r]) => {
      const b = placeModel(junctionStage, 'concrete_road_barrier', { x, y, z, h: 1.05, rotY: Math.PI / 2 + r });
      if (b) b.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.map = null; o.material.color.setHex(0xd4d7d8); o.material.roughness = 0.92; o.material.metalness = 0.02; o.material.envMapIntensity = 0.22; o.material.needsUpdate = true; } });
    });
  }
  function dressAmbulance() {
    if (!AMB || junctionStage.userData.amb) return;
    junctionStage.userData.amb = true;
    const m = AMB.clone(true);
    m.rotation.y = Math.PI + 0.55; m.updateMatrixWorld(true);
    const b0 = new THREE.Box3().setFromObject(m);
    m.scale.setScalar(3.5 / Math.max(0.001, b0.max.y - b0.min.y)); m.updateMatrixWorld(true);
    const b1 = new THREE.Box3().setFromObject(m);
    m.position.set(3.5 - (b1.min.x + b1.max.x) / 2, -b1.min.y, -5.2 - (b1.min.z + b1.max.z) / 2);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material = o.material.clone(); if (o.material.color) o.material.color.setHex(0xffffff); o.material.envMapIntensity = 1.0; } } });
    junctionStage.add(m);
    veh.visible = false;
  }
  dressJunction(); dressAmbulance();
  return { s, c, update(t, p) {
    dressJunction(); dressAmbulance();
    c.position.set(2.9 - p * 1.1, 3.3 + p * 0.3, 13.2 - p * 3.6); c.lookAt(look);
  } };
}

/* ---------- 5. polaris: orb ---------- */
function orb() {
  const { s, c, look } = sceneKit(38, [0, 1, 9.5], [0, 0.2, 0]);
  const g = new THREE.Group(); g.position.set(4.3, 1.0, 0); s.add(g);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 48), EM(0xb47bff, 2.6)); g.add(core);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(2.0, 48, 48), GLASS(0xf2e9ff, 0.26)); g.add(shell);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * 0.45, 0.018, 8, 120),
      new THREE.MeshStandardMaterial({ color: 0xc9a8ff, emissive: 0xc9a8ff, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.55 }));
    r.rotation.set(Math.PI / 2.4 + i * 0.3, i * 0.5, i * 0.4); g.add(r); rings.push(r);
  }
  g.add(points(140, 11, 0xc9a8ff, 0.07));
  fill(s, 0xc08bff, 24, [-4, 1, -2]); sun(s, 1.2, [5, 7, 6], 0xffffff, false);
  return { s, c, update(t, p) {
    g.rotation.y = t * 0.08 + p * 0.8; core.scale.setScalar(1 + Math.sin(t * 1.4) * 0.03);
    rings.forEach((r, i) => (r.rotation.z += 0.0015 * (i + 1)));
    c.position.set(p * 0.9, 1 - p * 0.5, 9.5 - p * 2.4); c.lookAt(look);
  } };
}

/* ---------- 6. nav os: glass panel ---------- */
function panel() {
  const { s, c, look } = sceneKit(38, [0.4, 1.0, 14], [0, 0.4, 0]);
  const g = new THREE.Group(); g.position.set(3.1, 1.9, 0); s.add(g);
  const slab = box(7.0, 4.5, 0.24, GLASS(0x9fd8ff, 0.3), 0.18); slab.rotation.set(-0.1, -0.18, 0); slab.castShadow = true; g.add(slab);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.9), new THREE.MeshStandardMaterial({ color: 0x07161f, emissive: 0x0d3a52, emissiveIntensity: 1.0, roughness: 0.35, metalness: 0.4 }));
  face.position.set(0, 0, 0.14); face.rotation.set(-0.1, -0.18, 0); g.add(face);
  for (let i = 0; i < 5; i++) {
    const b = box(3.4 - i * 0.35, 0.08, 0.02, EM(0x9fe0ff, 1.6), 0.01);
    b.position.set(-1.1, 1.05 - i * 0.44, 0.17); b.rotation.set(-0.1, -0.18, 0); g.add(b);
  }
  fill(s, 0x4fd1ff, 20, [-4, 2, 2]); sun(s, 1.4, [5, 8, 6], 0xffffff, false);
  return { s, c, update(t, p) {
    g.rotation.y = Math.sin(t * 0.12) * 0.1 - p * 0.25; g.position.z = -p * 1.6;
    c.position.set(0.4 - p * 0.4, 1.0 - p * 0.2, 14 - p * 3.4); c.lookAt(look);
  } };
}

/* ---------- 7. navzolt: desk device ---------- */
function desk() {
  const { s, c, look } = sceneKit(38, [1.0, 1.95, 12.8], [0.35, 0.1, -0.4]);
  const g = new THREE.Group(); g.position.y = -0.3; g.rotation.y = -0.12; s.add(g);
  const top = box(9, 0.4, 4.4, M(0x241a12, 0.42, 0.1), 0.06); top.position.set(0, -1.4, 0); top.receiveShadow = true; g.add(top);
  const body = box(4.4, 2.8, 0.5, M(0x1d2622, 0.32, 0.55), 0.12); body.position.set(-0.2, 0.02, -0.7); body.rotation.y = -0.2; body.castShadow = true; g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.3), new THREE.MeshStandardMaterial({ color: 0x04120e, emissive: 0x0d5a45, emissiveIntensity: 1.1, roughness: 0.25 }));
  screen.position.set(-0.2, 0.02, -0.44); screen.rotation.y = -0.2; g.add(screen);
  const lm = EM(0x8dffdc, 1.4); const bars = [];
  [3.0, 2.0, 3.3, 1.4, 2.6, 2.1, 3.1].forEach((w, i) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.08), lm);
    b.position.set(-2.1 + w / 2, 0.94 - i * 0.3, -0.43); b.rotation.y = -0.2; g.add(b); bars.push(b);
  });
  const kb = box(4.0, 0.14, 1.3, M(0x1d2622, 0.4, 0.4), 0.05); kb.position.set(-0.1, -1.16, 1.0); kb.rotation.y = -0.2; g.add(kb);
  const keyGeo = new THREE.BoxGeometry(0.26, 0.05, 0.26); const keys = new THREE.InstancedMesh(keyGeo, M(0x2c3833, 0.55), 33);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.2, 0));
  let n = 0;
  for (let r = 0; r < 3; r++) for (let cc = 0; cc < 11; cc++) { m4.compose(new THREE.Vector3(-1.85 + cc * 0.35, -1.08, 0.68 + r * 0.34), q, new THREE.Vector3(1, 1, 1)); keys.setMatrixAt(n++, m4); }
  keys.instanceMatrix.needsUpdate = true; g.add(keys);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M(0x232a26, 0.55, 0.12));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.62, 0); floor.receiveShadow = true; s.add(floor);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), M(0x323a34, 0.88, 0.04));
  backWall.position.set(0, 3.2, -5.2); backWall.receiveShadow = true; s.add(backWall);
  const roomLight = new THREE.SpotLight(0xcff0e2, 46, 30, 1.0, 0.65, 1.3);
  roomLight.position.set(-5.5, 8.5, 5.5); roomLight.target.position.set(1.0, -1.6, 0);
  roomLight.castShadow = true; roomLight.shadow.mapSize.set(1024, 1024); s.add(roomLight, roomLight.target);
  fill(s, 0x3ee0b0, 14, [0.2, 0.4, 1.6]); sun(s, 1.2, [-4, 7, 6], 0xbfffe6, false);
  const stage = new THREE.Group(); stage.position.set(1.75, 0.62, 0); s.add(stage);
  function dressDesk() {
    if (!MODELS['metal_office_desk']) return;
    if (stage.userData.done) return; stage.userData.done = true;
    top.visible = false; body.visible = false;
    screen.visible = false; kb.visible = false; keys.visible = false;
    bars.forEach(b => (b.visible = false));
    placeModel(stage, 'metal_office_desk', { x: -0.1, y: -1.62, z: 0.2, h: 1.45, rotY: 0.05 });
    placeModel(stage, 'painted_wooden_chair_02', { x: -1.9, y: -2.3, z: 1.9, h: 2.3, rotY: 2.7 });
    placeModel(stage, 'desk_lamp_arm_01', { x: 2.9, y: -1.62, z: 1.5, h: 2.0, rotY: -0.9 });
    placeModel(stage, 'potted_plant_02', { x: -3.3, y: -1.62, z: -1.0, h: 2.1 });
    placeModel(stage, 'wooden_bookshelf_worn', { x: 3.4, y: -1.7, z: -2.4, h: 3.9, rotY: -0.35 });
  }
  dressDesk();
  window.__dressDesk = dressDesk;
  return { s, c, update(t, p) {
    dressDesk();
    c.position.set(1.2 - p * 0.9, 1.6 - p * 0.3, 9.4 - p * 2.2); c.lookAt(look);
    g.rotation.y = -0.12 + Math.sin(t * 0.14) * 0.03;
  } };
}

/* ---------- 8. awards: plinth + trophy ---------- */
function trophy() {
  const { s, c, look } = sceneKit(36, [0.6, 1.8, 11.5], [0.6, 1.0, -0.4]);
  const g = new THREE.Group(); s.add(g);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), M(0xe4d6ba, 0.95)); wall.position.set(0, 4, -6); wall.receiveShadow = true; g.add(wall);
  const plinth = box(6.2, 3.2, 3.2, M(0xcbb896, 0.6), 0.1); plinth.position.set(0.7, -1.9, -0.6); plinth.castShadow = true; plinth.receiveShadow = true; g.add(plinth);
  const top = box(6.6, 0.22, 3.6, M(0xe6d8bd, 0.32), 0.06); top.position.set(0.7, -0.2, -0.6); top.receiveShadow = true; g.add(top);
  const trophyGrp = new THREE.Group(); g.add(trophyGrp);
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8ad63, roughness: 0.14, metalness: 1, envMapIntensity: 1.5 });
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(0.34 + Math.pow(t, 1.5) * 0.68, -0.4 + t * 1.5)); }
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), gold); cup.position.set(0.7, 1.25, -0.5); cup.castShadow = true; trophyGrp.add(cup);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 64), gold); rim.rotation.x = Math.PI / 2; rim.position.set(0.7, 2.35, -0.5); trophyGrp.add(rim);
  [[-1], [1]].forEach(([sd]) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 8, 32, Math.PI * 1.3), gold);
    h.position.set(0.7 + sd * 0.98, 1.62, -0.5); h.rotation.z = sd > 0 ? -0.35 : Math.PI + 0.35; trophyGrp.add(h);
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.56, 20), gold); stem.position.set(0.7, 0.68, -0.5); trophyGrp.add(stem);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.75, 0.26, 32), gold); foot.position.set(0.7, 0.3, -0.5); trophyGrp.add(foot);
  const spot = new THREE.SpotLight(0xfff3dd, 90, 26, 0.7, 0.7, 1.5); spot.position.set(-4, 7, 5); spot.target.position.set(0.7, 1.2, -0.5);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); s.add(spot, spot.target);
  fill(s, 0xffe9c4, 12, [5, 3, 4]);
  const shelfStage = new THREE.Group(); s.add(shelfStage);
  function dressAwards() {
    if (!MODELS['wooden_display_shelves_01'] || shelfStage.userData.done) return;
    shelfStage.userData.done = true;
    trophyGrp.visible = false; plinth.visible = false; top.visible = false;
    placeModel(shelfStage, 'wooden_display_shelves_01', { x: 6.9, y: -3.15, z: -1.6, h: 4.0, rotY: 0.06 });
    placeModel(shelfStage, 'brass_goblets', { x: 6.5, y: -1.8, z: 0.1, h: 1.75, rotY: 0.25 });
  }
  dressAwards();
  return { s, c, update(t, p) {
    dressAwards();
    g.rotation.y = -0.06 + p * 0.18; c.position.set(0.6 - p * 0.5, 1.8 - p * 0.25, 11.5 - p * 2.0); c.lookAt(look);
  } };
}

/* ---------- 9. desk bento: floating glass cards ---------- */
function bento() {
  const { s, c, look } = sceneKit(38, [0, 0.6, 11], [0, 0, 0]);
  const g = new THREE.Group(); s.add(g);
  const cards = [];
  const pos = [[-2.6, 1.5, 0.4], [0.4, 2.1, -0.6], [2.6, 1.2, 0.2], [-1.6, -1.2, -0.3], [1.6, -1.4, -0.8], [0, -2.6, 0.6]];
  pos.forEach(([x, y, z], i) => {
    const card = box(1.5, 0.95, 0.08, GLASS(0xe8dcc4, 0.14), 0.1);
    card.position.set(x * 1.7, y * 1.15, z - 1.2); card.rotation.set(0.06 * i, -0.12 + 0.05 * i, 0.03 * i); card.castShadow = true; g.add(card);
    cards.push(card);
  });
  sun(s, 2.0, [-6, 9, 7], 0xfff2dd, false); fill(s, 0xffc98a, 16, [4, 2, 4]);
  return { s, c, update(t, p) {
    g.rotation.y = Math.sin(t * 0.1) * 0.08 + p * 0.35; g.rotation.x = p * 0.06;
    c.position.set(0, 0.6 - p * 0.4, 11 - p * 2.6); c.lookAt(look);
  } };
}

/* ---------- 10. contact: signal ---------- */
function contact() {
  const { s, c, look } = sceneKit(38, [0, 0.8, 10], [0, 0.2, 0]);
  const g = new THREE.Group(); g.position.set(2.4, 3.2, 0); s.add(g);
  g.add(points(200, 12, 0x9ed0ff, 0.07));
  fill(s, 0x4d8fe0, 22, [-3, 1, -2]); sun(s, 1.0, [5, 7, 6], 0xffffff, false);
  return { s, c, update(t, p) {
    g.rotation.y = t * 0.09;
    c.position.set(0, 0.8 - p * 0.4, 10 - p * 2.0); c.lookAt(look);
  } };
}

/* ---------- bootstrap ---------- */
const BUILDERS = { globe, nodes, roadway, junction, orb, panel, desk, trophy, bento, contact };
const SECTIONS = [
  ['hero', 'globe'], ['about', 'nodes'], ['road', 'roadway'], ['work', 'junction'],
  ['polaris', 'orb'], ['navos', 'panel'], ['navzolt', 'desk'], ['awards', 'trophy'],
  ['desk', 'bento'], ['contact', 'contact']
].map(([id, key]) => [id, document.getElementById(id), key]).filter(x => x[1]);

const built = {};
function get(key) { if (!built[key]) { const b = BUILDERS[key](); b.c.fov0 = b.c.fov; built[key] = b; } return built[key]; }

document.documentElement.classList.add('has3d');
/* per-scene framing nudges so the art clears the copy column at portrait width */
const EXPOSURE = { road: 1.45, hero: 1.25, sevds: 1.75, awards: 1.12, bento: 1.12 };
const FRAME_OFFSET = {
  trophy: [-2.9, 0.55, 1.9, 1.5, -3],
  bento: [-5.2, -0.9, 3.4, 1.1, -3],
};
let activeKey = null, progress = 0, activeIndex = 0;

function measure() {
  const mid = innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < SECTIONS.length; i++) {
    const r = SECTIONS[i][1].getBoundingClientRect();
    if (r.top <= mid) idx = i;
  }
  const r = SECTIONS[idx][1].getBoundingClientRect();
  progress = Math.min(1, Math.max(0, (mid - r.top) / Math.max(1, r.height)));
  activeIndex = idx;
  const key = SECTIONS[idx][2];
  if (key !== activeKey) { activeKey = key; get(key); }
}

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  for (const k in built) { const s = built[k]; s.c.aspect = innerWidth / innerHeight; s.c.fov = (PORTRAIT() ? s.fov0 * 1.95 : s.fov0); s.c.updateProjectionMatrix(); }
}
addEventListener('resize', resize, { passive: true });
addEventListener('orientationchange', () => setTimeout(resize, 120), { passive: true });

const perf = { frames: 0, worst: 0, slow: 0, last: 0 };
window.__perf = perf;
window.__built = built;
measure();
get(activeKey);

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = now - last; last = now;
  if (document.hidden) return;
  perf.frames++; if (dt > perf.worst) perf.worst = dt; if (dt > 32) perf.slow++;
  measure();
  const sc = get(activeKey);
  sc.update(reduce ? 0 : now / 1000, progress);
  const ex = EXPOSURE[activeKey];
  if (ex) renderer.toneMappingExposure = ex;
  const off = FRAME_OFFSET[activeKey];
  if (off) { sc.c.position.x += off[0]; sc.c.position.y += off[1]; sc.c.lookAt(off[2], off[3], off[4]); }
  renderer.render(sc.s, sc.c);
}
requestAnimationFrame(loop);
addEventListener('scroll', () => { perf.last = performance.now(); }, { passive: true });

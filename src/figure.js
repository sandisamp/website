// A toy-style 3D figure of Sanidhya at his desk: types, blinks, looks around and waves.
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Group, MeshStandardMaterial,
  SphereGeometry, CapsuleGeometry, TorusGeometry, CylinderGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3,
  Vector2, Vector3, Quaternion, PCFShadowMap,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const UP = new Vector3(0, 1, 0);

export function createFigure({ canvas }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(25, 1, 1, 40);
  camera.position.set(0.9, 2.8, 11.7);
  camera.lookAt(0, 1.5, 0);

  scene.add(new HemisphereLight('#ffffff', '#8a6a4c', 2));
  const key = new DirectionalLight('#fff1dc', 2.6);
  key.position.set(-4, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3 });
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  const rim = new DirectionalLight('#9fc6ff', 1.6);
  rim.position.set(5, 4, -4);
  scene.add(key, rim);

  const paint = (color, roughness = 0.62) => new MeshStandardMaterial({ color, roughness });
  const skin = paint('#D9A07B'), hairMat = paint('#1C1515', 0.5), beard = paint('#2A1E1B', 0.85), tee = paint('#2F6480', 0.85);
  const ink = paint('#0B2730', 0.35), white = paint('#F6F4EF', 0.4), steel = paint('#B9C6CA', 0.35), gold = paint('#F4B223', 0.5);
  const add = (parent, geometry, material, [x, y, z] = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z); m.scale.set(...scale); m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ball = new SphereGeometry(1, 40, 32);

  /* Desk, laptop, mug */
  add(scene, new RoundedBoxGeometry(4.4, 0.2, 1.8, 4, 0.08), ink, [0, 0.3, 1.2]);
  const laptop = new Group();
  laptop.position.set(0, 0.42, 1.25);
  scene.add(laptop);
  add(laptop, new RoundedBoxGeometry(1.7, 0.07, 1.05, 3, 0.03), steel, [0, 0.02, -0.1]);
  add(laptop, new RoundedBoxGeometry(1.7, 1.02, 0.07, 3, 0.03), steel, [0, 0.5, 0.56], [1, 1, 1], [0.25, 0, 0]);
  add(laptop, new RoundedBoxGeometry(0.24, 0.24, 0.05, 3, 0.05), gold, [0, 0.5, 0.6], [1, 1, 1], [0.25, 0, Math.PI / 4]);
  const mug = new Group();
  mug.position.set(1.62, 0.4, 1.45);
  scene.add(mug);
  add(mug, new LatheGeometry([[0, 0], [0.2, 0], [0.24, 0.04], [0.25, 0.5], [0.21, 0.5], [0.2, 0.4], [0, 0.4]].map((p) => new Vector2(...p)), 32), white);
  add(mug, new TorusGeometry(0.13, 0.04, 12, 24), white, [0.28, 0.26, 0]);
  add(mug, new CylinderGeometry(0.2, 0.2, 0.02, 24), paint('#4A2A17', 0.3), [0, 0.41, 0]);
  const steam = Array.from({ length: 5 }, () => {
    const m = add(mug, ball, new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    m.castShadow = m.receiveShadow = false;
    return m;
  });
  // A small stack of blocks, echoing the work above
  add(scene, new RoundedBoxGeometry(0.42, 0.36, 0.42, 3, 0.05), paint('#1D5BC4'), [-1.75, 0.58, 1.35], [1, 1, 1], [0, 0.4, 0]);
  add(scene, new RoundedBoxGeometry(0.42, 0.36, 0.42, 3, 0.05), paint('#C92A1A'), [-1.72, 0.94, 1.35], [1, 1, 1], [0, 0.15, 0]);

  /* Body */
  const body = new Group();
  scene.add(body);
  add(body, new LatheGeometry([[0, -0.4], [0.82, -0.4], [0.88, 0.2], [0.86, 0.75], [0.74, 1.05], [0.46, 1.24], [0.28, 1.3], [0, 1.3]].map((p) => new Vector2(...p)), 48), tee, [0, 0.25, 0], [1.08, 1, 0.66]);
  add(body, new CylinderGeometry(0.24, 0.27, 0.4, 28), skin, [0, 1.66, 0.02]);
  add(body, new TorusGeometry(0.285, 0.045, 14, 40), paint('#234E65', 0.85), [0, 1.52, 0.02], [1, 1, 1], [Math.PI / 2 - 0.12, 0, 0]);
  // Headphones resting around the neck
  const cans = new Group();
  cans.position.set(0, 1.5, 0.08);
  body.add(cans);
  add(cans, new TorusGeometry(0.47, 0.055, 14, 40, Math.PI * 1.25), ink, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, -Math.PI * 0.125 + Math.PI]).rotation.set(-Math.PI / 2, 0, -Math.PI * 0.125);
  for (const s of [-1, 1]) {
    add(cans, new CapsuleGeometry(0.15, 0.1, 8, 20), ink, [s * 0.42, -0.06, 0.3], [1, 1, 0.75], [0.3, 0, s * 0.5]);
    add(cans, new CylinderGeometry(0.1, 0.1, 0.03, 20), gold, [s * 0.44, -0.05, 0.43], [1, 1, 1], [Math.PI / 2 + 0.3, 0, 0]);
  }

  /* Head */
  const head = new Group();
  head.position.set(0, 1.8, 0.04);
  scene.add(head);
  const c = 0.72; // centre of the skull above the neck pivot
  add(head, ball, skin, [0, c, 0], [0.68, 0.8, 0.68]);
  // Jaw beard: the lower part of a slightly larger head, open around the mouth
  add(head, new SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34), beard, [0, c, -0.005], [0.705, 0.83, 0.71]);
  for (const s of [-1, 1]) {
    add(head, ball, beard, [s * 0.61, c - 0.16, 0.1], [0.085, 0.27, 0.17], [0, 0, s * 0.17]);
    add(head, ball, skin, [s * 0.69, c - 0.02, -0.02], [0.09, 0.16, 0.11]);
    add(head, new CapsuleGeometry(0.05, 0.17, 8, 16), beard, [s * 0.115, c - 0.3, 0.655], [1, 1, 0.8], [0.15, 0, s * (Math.PI / 2 - 0.32)]);
  }
  add(head, ball, skin, [0, c - 0.13, 0.7], [0.095, 0.12, 0.1]);
  const mouth = add(head, new TubeGeometry(new CatmullRomCurve3([[-0.17, 0.045, -0.035], [-0.09, -0.02, 0.01], [0, -0.042, 0.02], [0.09, -0.02, 0.01], [0.17, 0.045, -0.035]].map((p) => new Vector3(...p))), 24, 0.032, 10), white, [0, c - 0.405, 0.655]);
  mouth.castShadow = false;

  const eyes = [], pupils = [], brows = [];
  for (const s of [-1, 1]) {
    const eye = new Group();
    eye.position.set(s * 0.25, c + 0.05, 0.6);
    head.add(eye);
    add(eye, ball, white, [0, 0, 0], [0.105, 0.12, 0.05]);
    const pupil = new Group();
    eye.add(pupil);
    add(pupil, ball, paint('#26150F', 0.2), [0, 0, 0.035], [0.062, 0.07, 0.03]);
    add(pupil, ball, white, [0.022, 0.028, 0.06], [0.017, 0.017, 0.012]);
    eyes.push(eye); pupils.push(pupil);
    brows.push(add(head, new CapsuleGeometry(0.042, 0.2, 8, 16), hairMat, [s * 0.26, c + 0.285, 0.615], [1, 1, 0.8], [0, s * 0.25, Math.PI / 2 - s * 0.1]));
    add(head, new TorusGeometry(0.205, 0.027, 14, 48), ink, [s * 0.25, c + 0.03, 0.7], [1.08, 0.98, 1], [0, s * 0.16, 0]);
    add(head, new CylinderGeometry(0.022, 0.022, 0.62, 10), ink, [s * 0.585, c + 0.08, 0.38], [1, 1, 1], [Math.PI / 2, 0, s * 0.33]);
  }
  add(head, new CylinderGeometry(0.024, 0.024, 0.1, 10), ink, [0, c + 0.07, 0.725], [1, 1, 1], [0, 0, Math.PI / 2]);

  /* Hair: a cap plus overlapping locks swept up and to one side */
  const hair = new Group();
  hair.position.set(0, c, 0);
  head.add(hair);
  add(hair, new SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, [0, 0.1, -0.09], [0.73, 0.78, 0.7], [-0.28, 0, 0]);
  const locks = [
    [-0.46, 0.5, 0.36, 0.27, 0.2, 0.25, 0.5], [-0.27, 0.66, 0.42, 0.32, 0.24, 0.29, 0.35], [-0.02, 0.77, 0.43, 0.36, 0.27, 0.31, 0.2],
    [0.25, 0.79, 0.38, 0.36, 0.29, 0.32, 0.05], [0.47, 0.67, 0.28, 0.28, 0.29, 0.3, -0.45], [-0.3, 0.72, 0.05, 0.4, 0.26, 0.42, 0.3],
    [0.12, 0.86, 0.06, 0.46, 0.27, 0.44, 0.05], [0.45, 0.72, -0.05, 0.32, 0.3, 0.42, -0.4], [0, 0.55, -0.4, 0.62, 0.42, 0.36, 0],
    [-0.62, 0.22, 0.12, 0.13, 0.3, 0.28, -0.1], [0.62, 0.24, 0.12, 0.13, 0.32, 0.28, 0.1],
  ];
  for (const [x, y, z, w, h, d, r] of locks) add(hair, ball, hairMat, [x, y, z], [w, h, d], [-0.25, 0, r]);

  /* Arms: two straight segments that meet at a computed elbow */
  const segment = (r0, r1, material) => add(scene, new CylinderGeometry(r1, r0, 1, 24), material);
  const arms = [-1, 1].map((s) => ({
    s, shoulder: new Vector3(s * 0.8, 1.22, 0.02),
    upper: segment(0.235, 0.2, tee), lower: segment(0.15, 0.115, skin),
    cap: add(scene, ball, tee, [s * 0.8, 1.22, 0.02], [0.25, 0.25, 0.24]), elbow: add(scene, ball, tee, [0, 0, 0], [0.2, 0.2, 0.2]),
    hand: add(scene, ball, skin, [0, 0, 0], [0.16, 0.13, 0.18]),
    fingers: Array.from({ length: 4 }, () => add(scene, new CapsuleGeometry(0.042, 0.13, 6, 12), skin)),
  }));
  const v = new Vector3(), q = new Quaternion();
  const span = (mesh, a, b) => {
    v.subVectors(b, a);
    mesh.scale.y = v.length();
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, v.normalize());
  };
  function bend(arm, target, wave, tilt) {
    const L1 = 0.8, L2 = 0.82, reach = new Vector3().subVectors(target, arm.shoulder);
    const dist = Math.min(reach.length(), L1 + L2 - 0.02);
    reach.normalize();
    const along = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), out = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    const side = new Vector3(arm.s * 1, -0.75, -0.3);
    side.addScaledVector(reach, -side.dot(reach)).normalize();
    const elbow = arm.shoulder.clone().addScaledVector(reach, along).addScaledVector(side, out);
    const wrist = arm.shoulder.clone().addScaledVector(reach, dist);
    span(arm.upper, arm.shoulder, elbow); span(arm.lower, elbow, wrist);
    arm.elbow.position.copy(elbow);
    arm.hand.position.copy(wrist);
    q.setFromAxisAngle(new Vector3(0, 0, 1), tilt * wave);
    arm.hand.quaternion.copy(q);
    arm.hand.scale.set(0.16, lerp(0.11, 0.19, wave), lerp(0.18, 0.1, wave));
    arm.fingers.forEach((f, i) => {
      const spread = (i - 1.5) * 0.085;
      // From flat over the keys to an open, raised palm
      const at = new Vector3(spread, lerp(-0.02, 0.24 - Math.abs(i - 1.5) * 0.02, wave), lerp(0.17, 0, wave)).applyQuaternion(q);
      f.position.copy(wrist).add(at);
      f.rotation.set(lerp(Math.PI / 2 + 0.35, 0, wave), 0, wave * (tilt - spread * 2.4));
    });
  }

  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  function pose(t) {
    const loop = t % 11, wave = smooth(loop, 0.6, 1.3) * (1 - smooth(loop, 3.6, 4.4));
    const typing = 1 - wave, breath = Math.sin(t * 1.5);
    body.scale.set(1, 1 + breath * 0.008, 1 + breath * 0.012);
    look.x = lerp(look.x, look.tx, 0.09); look.y = lerp(look.y, look.ty, 0.09);
    const glance = smooth(loop, 6.6, 7.1) * (1 - smooth(loop, 8.6, 9.2)); // a look over at the coffee
    head.rotation.set(0.05 + look.y * 0.2 + typing * 0.05 + Math.sin(t * 3) * 0.012 * typing + glance * 0.12, look.x * 0.5 + glance * 0.4, wave * 0.12 * Math.sin(t * 3.2) - look.x * 0.05);
    head.position.y = 1.8 + breath * 0.012;
    const blink = [2.1, 5.2, 5.5, 9.6].reduce((m, at) => Math.max(m, 1 - Math.min(1, Math.abs(loop - at) / 0.09)), 0);
    eyes.forEach((e) => { e.scale.y = 1 - blink * 0.92; });
    pupils.forEach((p) => p.position.set(look.x * 0.035 + glance * 0.03, -look.y * 0.03 - typing * 0.012, 0));
    brows.forEach((b) => { b.position.y = c + 0.285 + wave * 0.05; });
    mouth.scale.set(1 + wave * 0.15, 1 + wave * 0.5, 1);
    hair.rotation.z = Math.sin(t * 1.5 + 0.6) * 0.008;
    const tap = (n) => Math.max(0, Math.sin(t * 13 + n)) * 0.055 * typing;
    bend(arms[0], new Vector3(lerp(-0.4, -1.5, wave), lerp(0.6 + tap(0), 2.12, wave), lerp(1.02, 0.55, wave)), wave, Math.sin(t * 9) * 0.38 + 0.1);
    bend(arms[1], new Vector3(0.4 + Math.sin(t * 2.1) * 0.05, 0.6 + tap(2.4), 1.02), 0, 0);
    steam.forEach((m, i) => {
      const k = (t * 0.32 + i / steam.length) % 1, r = 0.05 + k * 0.1;
      m.position.set(Math.sin(k * 7 + i) * 0.07, 0.5 + k * 0.85, 0);
      m.scale.setScalar(r);
      m.material.opacity = Math.sin(k * Math.PI) * 0.5;
    });
  }

  let raf = 0, visible = false, paused = false, clock = 0, last = 0;
  function draw() {
    raf = 0;
    const t = performance.now();
    if (last && !paused) clock += Math.min(0.05, (t - last) / 1000);
    last = t;
    pose(clock);
    renderer.render(scene, camera);
    if (!paused) wake();
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw); }
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    pose(clock);
    renderer.render(scene, camera);
  }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  return {
    look(x, y) { look.tx = x; look.ty = y; },
    pause(on) { paused = on; last = 0; wake(); },
  };
}

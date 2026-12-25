// The live 3D stage: four running models and a camera that moves between them.
import {
  WebGLRenderer, Scene, OrthographicCamera, HemisphereLight, DirectionalLight, Mesh, Group, MeshLambertMaterial,
  ShadowMaterial, BoxGeometry, PlaneGeometry, CylinderGeometry, Vector2, Raycaster, PCFShadowMap,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WORK, C, PITCH, at, viewOf } from './dioramas.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const settle = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // slight overshoot

export function createScene({ canvas, fit, still, onPick }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const small = matchMedia('(max-width: 899px)').matches;
  let ratioCap = small ? 1.75 : 2;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 140);
  const c = Math.cos(PITCH) * Math.SQRT1_2;
  const middle = at(0, 6);
  camera.position.set(c * 60, Math.sin(PITCH) * 60, c * 60);
  camera.lookAt(0, 0, 0);
  scene.add(new HemisphereLight('#ffffff', '#9fb4ba', 2.1));
  const sun = new DirectionalLight('#fff6e6', 2.1);
  sun.position.set(middle.x - 7, 22, middle.z + 13);
  sun.target.position.set(middle.x, 0, middle.z);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.03;
  const floor = new Mesh(new PlaneGeometry(120, 120), new ShadowMaterial({ color: '#000000', opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sun, sun.target, floor);

  const cube = new BoxGeometry(1, 1, 1), tube = new CylinderGeometry(0.5, 0.5, 1, 40), soft = new Map();
  const softBox = (p) => {
    const key = `${p.w}|${p.d}`;
    if (!soft.has(key)) soft.set(key, new RoundedBoxGeometry(p.w, 1, p.d, 3, 0.07));
    return soft.get(key);
  };

  const models = WORK.map((work, index) => {
    const group = new Group(), { x, z } = at(...work.spot);
    group.position.set(x, 0, z);
    const meshes = work.frame(work.still).map((p) => {
      const m = new Mesh(p.k === 'soft' ? softBox(p) : p.k === 'cyl' ? tube : cube, new MeshLambertMaterial({ transparent: p.a < 1, opacity: p.a }));
      m.castShadow = p.a === 1;
      m.receiveShadow = p.a === 1;
      m.userData.index = index;
      group.add(m);
      return m;
    });
    scene.add(group);
    return { work, group, meshes, size: 0, from: 0, to: 0, start: 0, lift: 0 };
  });

  function pose(model, t) {
    model.work.frame(t).forEach((p, i) => {
      const m = model.meshes[i], h = p.h * p.s;
      m.visible = p.s > 0.01 && h > 0.002;
      if (!m.visible) return;
      m.position.set(p.x, p.y + h / 2, p.z);
      m.rotation.set(0, p.ry, p.rz);
      if (p.k === 'soft') m.scale.set(p.s, h, p.s); else m.scale.set(p.w * p.s, h, p.d * p.s);
      m.material.color.set(p.c);
    });
  }

  let chapter = null, raised = -1, paused = false, clock = 0, last = 0, raf = 0, visible = true, slow = 0;
  let view = null, viewFrom = null, viewStart = 0;
  const now = () => performance.now();

  function frameFor(v) {
    const a = canvas.getBoundingClientRect(), b = fit.getBoundingClientRect();
    const scale = Math.min(b.width / (v.r1 - v.r0), b.height / (v.y1 - v.y0));
    return {
      scale,
      ox: b.left - a.left + b.width / 2 - (scale * (v.r0 + v.r1)) / 2,
      oy: b.top - a.top + b.height / 2 + (scale * (v.y0 + v.y1)) / 2,
    };
  }

  function show(next) {
    const first = chapter === null, t = now();
    chapter = next;
    models.forEach((m, i) => {
      const to = next === 'hero' || m.work.id === next ? 1 : 0;
      m.from = m.size; m.to = to; m.start = t + (first ? i * 140 : 0);
      if (still()) m.size = m.from = to;
    });
    viewFrom = first || still() ? null : view;
    viewStart = t;
    wake();
  }

  function draw() {
    raf = 0;
    const t = now(), step = last ? Math.min(0.05, (t - last) / 1000) : 0;
    const frozen = paused || still();
    if (!frozen) clock += step;
    let busy = !frozen;

    models.forEach((m, i) => {
      const k = Math.min(1, Math.max(0, (t - m.start) / 650));
      if (k < 1 && !still()) busy = true;
      m.size = still() ? m.to : lerp(m.from, m.to, m.to ? settle(k) : ease(k));
      const goal = i === raised ? 0.35 : 0;
      m.lift = still() ? 0 : lerp(m.lift, goal, 0.2);
      if (Math.abs(m.lift - goal) > 0.005 && !still()) busy = true;
      m.group.visible = m.size > 0.01;
      m.group.scale.setScalar(Math.max(0.01, m.size));
      m.group.position.y = m.lift;
      // A small offset per model keeps them from all peaking at once.
      if (m.group.visible) pose(m, still() ? m.work.still : clock + m.work.still);
    });

    const goal = frameFor(viewOf(chapter));
    const k = viewFrom ? Math.min(1, (t - viewStart) / 950) : 1, e = ease(k);
    if (k < 1) {
      busy = true;
      view = { scale: lerp(viewFrom.scale, goal.scale, e), ox: lerp(viewFrom.ox, goal.ox, e), oy: lerp(viewFrom.oy, goal.oy, e) };
    } else { view = goal; viewFrom = null; }
    const W = canvas.clientWidth, H = canvas.clientHeight;
    camera.left = -view.ox / view.scale; camera.right = (W - view.ox) / view.scale;
    camera.top = view.oy / view.scale; camera.bottom = -(H - view.oy) / view.scale;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);

    // On slow devices give up sharpness before smoothness.
    if (last && t - last > 24) slow++; else slow = Math.max(0, slow - 1);
    last = t;
    if (slow > 40 && ratioCap > 1) { ratioCap = 1; slow = 0; resize(); }
    if (busy) wake(); else last = 0;
  }
  function wake() { if (!raf && visible && !document.hidden && chapter) raf = requestAnimationFrame(draw); }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratioCap));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    // Resizing clears the canvas, so repaint in the same frame.
    if (view && !raf) draw();
  }

  const ray = new Raycaster(), point = new Vector2();
  function pick(e) {
    if (chapter !== 'hero') return -1;
    const b = canvas.getBoundingClientRect();
    point.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(point, camera);
    return ray.intersectObjects(models.map((m) => m.group))[0]?.object.userData.index ?? -1;
  }
  const raise = (i) => { if (i !== raised) { raised = i; wake(); } };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !view) return;
    const i = pick(e);
    canvas.style.cursor = i >= 0 ? 'pointer' : '';
    raise(i);
  });
  canvas.addEventListener('pointerleave', () => raise(-1));
  canvas.addEventListener('click', (e) => { const i = pick(e); raise(-1); if (i >= 0) onPick(i); });

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  resize();
  return { show, raise, pause(on) { paused = on; last = 0; wake(); } };
}

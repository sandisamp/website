// The live 3D stage. Draws only while something is moving.
import {
  WebGLRenderer, Scene, OrthographicCamera, HemisphereLight, DirectionalLight, InstancedMesh, Mesh, Group,
  MeshLambertMaterial, ShadowMaterial, BoxGeometry, PlaneGeometry, LatheGeometry, TorusGeometry, CylinderGeometry,
  Object3D, Color, Vector2, Raycaster, PCFShadowMap,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BLOCK, COLORS, PITCH } from './layout.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export function createScene({ canvas, fit, colors, still, onHover, onPick, onMachine }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const small = matchMedia('(max-width: 899px)');
  let ratioCap = small.matches ? 1.75 : 2;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 120);
  const c = Math.cos(PITCH) * Math.SQRT1_2;
  camera.position.set(c * 50, Math.sin(PITCH) * 50, c * 50);
  camera.lookAt(0, 0, 0);

  scene.add(new HemisphereLight('#ffffff', '#9fb4ba', 2.1));
  const sun = new DirectionalLight('#fff6e6', 2.1);
  sun.position.set(-7, 22, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small.matches ? 1024 : 2048, small.matches ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(90, 90), new ShadowMaterial({ color: COLORS.ink, opacity: 0.24 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const N = colors.length;
  const blocks = new InstancedMesh(new RoundedBoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d, 3, 0.07), new MeshLambertMaterial(), N);
  blocks.castShadow = blocks.receiveShadow = true;
  blocks.frustumCulled = false;
  colors.forEach((hex, i) => blocks.setColorAt(i, new Color(hex)));
  scene.add(blocks);

  const mug = new Group();
  const china = new MeshLambertMaterial({ color: '#F4F7F7' });
  const cup = new Mesh(new LatheGeometry([[0, 0], [0.2, 0], [0.26, 0.05], [0.29, 0.5], [0.25, 0.5], [0.23, 0.42]].map((p) => new Vector2(...p)), 28), china);
  const handle = new Mesh(new TorusGeometry(0.13, 0.04, 10, 20), china);
  handle.position.set(0.33, 0.26, 0);
  const coffee = new Mesh(new CylinderGeometry(0.24, 0.24, 0.02, 24), new MeshLambertMaterial({ color: '#4A2A17' }));
  coffee.position.y = 0.42;
  mug.add(cup, handle, coffee);
  mug.traverse((o) => { o.castShadow = true; });
  mug.scale.setScalar(1.25);
  scene.add(mug);

  const unit = new BoxGeometry(1, 1, 1);
  let props = [];
  let propsKey = '';
  function setProps(list, key) {
    const fresh = key !== propsKey;
    if (fresh) {
      for (const m of props) { scene.remove(m); m.material.dispose(); }
      props = list.map(() => {
        const m = new Mesh(unit, new MeshLambertMaterial());
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
        return m;
      });
      propsKey = key;
    }
    list.forEach((p, i) => {
      const m = props[i];
      m.material.color.set(p.color);
      m.userData = { p, machine: p.machine, start: fresh && !still() ? now() : 0 };
    });
  }

  const now = () => performance.now();
  const items = Array.from({ length: N + 1 }, () => ({ from: null, to: null, cur: null, t0: 0, dur: 0, arc: 0 }));
  const lift = new Float32Array(N);
  let hovered = -1;
  let view = null, viewFrom = null, viewTo = null, viewStart = 0;
  let raf = 0, visible = true, slow = 0, last = 0;
  const dummy = new Object3D();

  function frameFor(v) {
    const a = canvas.getBoundingClientRect(), b = fit.getBoundingClientRect();
    const scale = Math.min(b.width / (v.r1 - v.r0), b.height / (v.y1 - v.y0));
    return {
      scale,
      ox: b.left - a.left + b.width / 2 - (scale * (v.r0 + v.r1)) / 2,
      oy: b.top - a.top + b.height / 2 + (scale * (v.y0 + v.y1)) / 2,
    };
  }

  function show(layout, key, { mugAt, topDown = false, hop = false } = {}) {
    const t = now(), instant = still() || !view;
    setProps(layout.props, key);
    const target = [...layout.blocks, mugAt ? { ...mugAt, s: 1 } : { x: 0, y: 0, z: 0, s: 0 }];
    const moving = [];
    target.forEach((to, i) => {
      const it = items[i];
      if (instant) { it.cur = { ...to }; it.from = it.to = it.cur; it.dur = 0; return; }
      const d = Math.hypot(to.x - it.cur.x, to.y - it.cur.y, to.z - it.cur.z);
      if (d > 0.001 || to.s !== it.cur.s || hop) moving.push([i, d]);
      it.to = to;
    });
    if (topDown) moving.sort((a, b) => (b[0] === N) - (a[0] === N) || items[b[0]].cur.y - items[a[0]].cur.y);
    const step = Math.min(28, 1050 / Math.max(1, moving.length));
    moving.forEach(([i, d], n) => {
      const it = items[i];
      // A block arriving from nothing grows in place rather than flying from the origin.
      it.from = it.cur.s === 0 ? { ...it.to, y: it.to.y + 1.5, s: 0 } : { ...it.cur };
      if (it.to.s === 0) it.to = { ...it.from, y: Math.max(0, it.from.y - 0.4), s: 0 };
      it.t0 = t + n * step; it.dur = 620;
      it.arc = hop ? 0.7 : it.to.s === 0 || it.cur.s === 0 ? 0 : 1.1 + d * 0.13;
    });
    viewTo = layout.view;
    viewFrom = view; viewStart = t;
    if (instant) { view = frameFor(viewTo); viewFrom = null; }
    wake();
  }

  function draw() {
    raf = 0;
    const t = now();
    let busy = false;
    items.forEach((it, i) => {
      if (!it.cur) return;
      let squash = 1;
      if (it.dur) {
        const k = Math.min(1, Math.max(0, (t - it.t0) / it.dur));
        const e = ease(k);
        it.cur = {
          x: lerp(it.from.x, it.to.x, e), z: lerp(it.from.z, it.to.z, e), s: lerp(it.from.s, it.to.s, e),
          y: lerp(it.from.y, it.to.y, e) + it.arc * 4 * e * (1 - e),
        };
        const after = (t - it.t0 - it.dur) / 160;
        if (after > 0 && after < 1) squash = 1 - 0.06 * Math.sin(after * Math.PI);
        if (after >= 1) { it.dur = 0; it.cur = { ...it.to }; } else busy = true;
      }
      if (i === N) {
        mug.position.set(it.cur.x, it.cur.y, it.cur.z);
        mug.scale.setScalar(Math.max(0.0001, 1.25 * it.cur.s));
        return;
      }
      const goal = i === hovered ? 0.25 : 0;
      lift[i] = still() ? goal : lerp(lift[i], goal, 0.3);
      if (Math.abs(lift[i] - goal) > 0.004) busy = true; else lift[i] = goal;
      const h = BLOCK.h * it.cur.s * squash;
      dummy.position.set(it.cur.x, it.cur.y + h / 2 + lift[i], it.cur.z);
      dummy.scale.set(it.cur.s || 0.0001, it.cur.s * squash || 0.0001, it.cur.s || 0.0001);
      dummy.updateMatrix();
      blocks.setMatrixAt(i, dummy.matrix);
    });
    blocks.instanceMatrix.needsUpdate = true;

    for (const m of props) {
      const { p, start } = m.userData;
      const k = start ? Math.min(1, (t - start) / 420) : 1;
      if (k < 1) busy = true;
      const h = Math.max(0.001, p.h * ease(k));
      m.scale.set(p.w, h, p.d);
      m.position.set(p.x, p.y * ease(k) + h / 2, p.z);
    }

    if (viewTo) {
      const goal = frameFor(viewTo);
      const k = viewFrom ? Math.min(1, (t - viewStart) / 900) : 1;
      if (k < 1) {
        busy = true;
        const e = ease(k);
        view = { scale: lerp(viewFrom.scale, goal.scale, e), ox: lerp(viewFrom.ox, goal.ox, e), oy: lerp(viewFrom.oy, goal.oy, e) };
      } else { view = goal; viewFrom = null; }
      const W = canvas.clientWidth, H = canvas.clientHeight;
      Object.assign(camera, {
        left: -view.ox / view.scale, right: (W - view.ox) / view.scale,
        top: view.oy / view.scale, bottom: -(H - view.oy) / view.scale,
      });
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);

    // On slow devices give up sharpness before smoothness.
    if (busy) {
      if (last && t - last > 24) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 25 && ratioCap > 1) { ratioCap = 1; slow = 0; resize(); }
      last = t;
      wake();
    } else last = 0;
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw); }

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratioCap));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    if (view) draw();
  }

  const ray = new Raycaster(), ndc = new Vector2();
  function pick(e) {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(ndc, camera);
    blocks.boundingSphere = null;
    const hit = ray.intersectObjects([blocks, ...props])[0];
    if (!hit) return {};
    return hit.object === blocks ? { block: hit.instanceId } : { machine: hit.object.userData.machine };
  }
  const setHover = (i) => { if (i !== hovered) { hovered = i; wake(); } };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !view) return;
    const { block, machine } = pick(e);
    canvas.style.cursor = block !== undefined || machine !== undefined ? 'pointer' : '';
    setHover(block ?? -1);
    onHover(block, e);
  });
  canvas.addEventListener('pointerleave', () => { setHover(-1); onHover(undefined); });
  canvas.addEventListener('click', (e) => {
    const { block, machine } = pick(e);
    if (block !== undefined) { setHover(block); onPick(block, e); }
    else { setHover(-1); onPick(undefined); if (machine !== undefined) onMachine(machine); }
  });

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  resize();
  return { show, setHover };
}

// Điều phối: vòng lặp, kịch bản, thao tác chuột và bàn phím.
import {THREE, $, st, camera, orbit, renderer, PI, clamp, wrap, lerp, calm, V} from './core.js';
import {at, near, LW, HALF, WALK, LEN, U, E, ENV, setEnv, solids} from './road.js';
import {car, parts, pend, pose, view, explode, DIM, wires, OPT, setCam, setPack, MECH} from './robot.js';
import {KIND, setKind, objs, make, drop, home, clearAll, save, pickRoot, hit, obb} from './objects.js';
import {PW, LOAD, PACKS} from './power.js';
import {bus} from './can.js';
import {S, V_, Ce, B, PAR, FLT, LOG, reset, tick, pressAssist, shove, keys, say, DT, K} from './sim.js';
import {SCEN, FIRST, cfg} from './scen.js';
import {
  A,
  setView,
  setLight,
  buildFov,
  resize,
  render,
  labels,
  packet,
  adapt,
  Q,
  studioView,
  ring,
  scaleReset,
  scaleData,
  robotBox,
  bbox,
} from './view.js';
import {ui, build, refresh, showTab, pickPart, envSel, hmi, flash} from './ui.js';
const DEF = {cruise: 4, fov: 66, lat: 60, light: 'day', gap: 0.14, kp: 2.5, lka: true, tsr: true, aeb: true, avoid: false};
let demoT = 0,
  own = {},
  acc = 0,
  last = 0,
  armed = true,
  evs = [],
  cur = null;
const undo = [];
try {
  own = JSON.parse(localStorage.getItem('adas-own-si') || '{}') || {};
} catch {}
const keep = () => {
  if (A.scen == 'own' && cur) {
    own[ENV] = save();
    try {
      localStorage.setItem('adas-own-si', JSON.stringify(own));
    } catch {}
  }
};
export const app = {
  /* đổi môi trường: gỡ vật thể, dựng mạng đường và đổi kích thước mọi loại vật theo U */
  env(e) {
    if (e == ENV) return;
    A.start = null;
    clearAll();
    setEnv(e);
    setKind();
    A.env = e;
    setLight(PAR.light);
    buildFov();
  },
  mode(real) {
    const e = real ? 'street' : 'mini';
    if (E.real != real) app.pick(e);
  },
  pick(e) {
    keep();
    cur = null;
    app.env(e);
    A.start = null;
    const s = SCEN[A.scen];
    app.load(s && s.env.includes(e) && s.view != 'scale' ? A.scen : FIRST[e]);
  },
  load(k) {
    keep();
    cur = null;
    const d = SCEN[k];
    if (!d.env.includes(ENV)) app.env(d.env[0]);
    A.scen = k;
    const c = (cur = cfg(k));
    clearAll();
    A.sel = null;
    undo.length = 0;
    Object.assign(PAR, {lka: true, tsr: true, aeb: true, avoid: false, lat: DEF.lat, cruise: DEF.cruise, gap: DEF.gap, kp: DEF.kp}, c.par);
    for (const o of k == 'own' && own[ENV] ? own[ENV] : c.make()) make(o);
    scaleReset();
    if (d.view) A.view = d.view;
    else if (A.view == 'scale') A.view = 'chase';
    app.reset();
    ui.all();
  },
  reset() {
    for (const f in FLT) FLT[f] = false;
    for (const i in bus.drop) bus.drop[i] = false;
    for (const i in bus.freeze) bus.freeze[i] = false;
    const c = cur;
    if (c.ev && c.ev.some(e => e[1] == 'lat')) PAR.lat = DEF.lat;
    evs = [...(c.ev || [])];
    for (const o of objs) {
      if (o.ev) for (const e of o.ev) e.done = 0;
      home(o);
    }
    reset({...c.start, ...A.start});
    armed = !c.noarm;
    app.run(false);
    pose(S);
    setView(A.view, true);
    ui.all();
    st.dirty = true;
  },
  run(v) {
    A.run = v;
    acc = 0;
    $('run').textContent = v ? 'Tạm dừng' : S.t ? 'Chạy tiếp' : 'Chạy';
    st.dirty = true;
  },
  step(n) {
    for (let i = 0; i < n; i++) {
      if (armed && A.auto && S.t >= 600) {
        armed = false;
        if (!B.btn) pressAssist();
      }
      while (evs.length && S.t >= evs[0][0]) {
        const [, k, v, msg] = evs.shift();
        if (k == 'flt') FLT[v] = true;
        else if (k == 'drop') bus.drop[v] = true;
        else PAR.lat = v;
        say(msg, 'bad');
        ui.par();
      }
      tick();
    }
    st.dirty = true;
  },
  snap() {
    undo.push(JSON.stringify(save()));
    if (undo.length > 50) undo.shift();
  },
  undo() {
    const u = undo.pop();
    if (!u) return;
    clearAll();
    for (const o of JSON.parse(u)) make(o);
    A.sel = null;
    envSel();
    keep();
    st.dirty = true;
  },
  canUndo: () => undo.length > 0,
  add(t) {
    app.snap();
    const k = KIND[t],
      real = E.real,
      sg = k.sign != null,
      s = S.s + DIM.nose + (real ? 4 : 1.2) + (sg ? 0 : k.l / 2),
      off = sg ? LW + (real ? 1.15 : 0.1) : t == 'person' ? LW * 0.8 : LW / 2,
      gap = real ? 0.4 : 0.08,
      p = at(s, off),
      o = make({t, x: p.x, z: p.z, r: t == 'person' ? p.h - PI / 2 : p.h});
    for (let i = 1; i < 8 && objs.some(q => q != o && hit(obb(o), obb(q), gap / 2)); i++) {
      const q = at(s + i * (k.l + (real ? 1.2 : 0.2)), off);
      o.x = q.x;
      o.z = q.z;
      o.r = t == 'person' ? q.h - PI / 2 : q.h;
      home(o);
    }
    A.sel = o;
    envSel();
    keep();
    st.dirty = true;
    return o;
  },
  del(o) {
    if (!o) return;
    app.snap();
    drop(o);
    if (A.sel == o) A.sel = null;
    envSel();
    keep();
    st.dirty = true;
  },
  dup(o) {
    app.snap();
    const n = make({
      ...save()[objs.indexOf(o)],
      x: o.x + Math.cos(o.r) * (KIND[o.t].l + 8 * U),
      z: o.z + Math.sin(o.r) * (KIND[o.t].l + 8 * U),
    });
    A.sel = n;
    envSel();
    keep();
    st.dirty = true;
  },
  edit(o, f) {
    app.snap();
    f(o);
    home(o);
    envSel();
    keep();
    st.dirty = true;
  },
  clear() {
    app.snap();
    clearAll();
    A.sel = null;
    envSel();
    keep();
    st.dirty = true;
  },
  keep,
  pressAssist,
  shove,
  DEF,
};
bus.onframe = f => {
  ui.frame(f);
  if (A.view == 'can' || A.view == 'hw') {
    const w = performance.now();
    if (f.node == 'PC') packet('pc', w);
    else if (!(FLT.busoff && f.node != 'Central' && false)) packet(f.id, w);
    if (f.id == 0x100 && (Ce.st == 'ASSIST_ACTIVE' || Ce.st == 'AEB_BRAKING')) {
      packet('srv', w);
      packet('pwm', w);
    }
  }
};
/* ---------- chuột: chọn, kéo, xoay ---------- */
const ray = new THREE.Raycaster(),
  m2 = new THREE.Vector2(),
  pl = new THREE.Plane(V(0, 1, 0), 0),
  cv = $('cv');
let dn = null;
const aim = e => {
    const r = cv.getBoundingClientRect();
    m2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(m2, camera);
  },
  ground = () => ray.ray.intersectPlane(pl, new THREE.Vector3());
const seen = o => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};
cv.addEventListener('pointerdown', e => {
  if (e.button || A.view == 'cam' || A.view == 'driver') return;
  aim(e);
  dn = {x: e.clientX, y: e.clientY, mv: false};
  if (A.tab == 'env' && !studioView() && A.view != 'scale') {
    const g = ground();
    if (ring.visible && g && ray.intersectObject(ring.userData.k).length) dn.rot = A.sel;
    else {
      const h = ray.intersectObjects(pickRoot.children, true)[0];
      let o = h && objs.find(q => q.id == h.object.userData.obj);
      if (!o && g)
        o = objs.filter(q => Math.hypot(q.px - g.x, q.pz - g.z) < Math.max(KIND[q.t].l, KIND[q.t].w) / 2 + (E.real ? 0.6 : 0.05))[0];
      if (o) {
        dn.o = o;
        dn.dx = o.px - (g ? g.x : o.px);
        dn.dz = o.pz - (g ? g.z : o.pz);
        A.sel = o;
        envSel();
      } else if (
        ray.intersectObject(car, true).some(q => seen(q.object) && q.object.isMesh) ||
        (g && Math.hypot(S.cx - g.x, S.cz - g.z) < camera.position.distanceTo(orbit.target) * 0.025)
      ) {
        dn.car = true;
        dn.dx = S.cx - (g ? g.x : S.cx);
        dn.dz = S.cz - (g ? g.z : S.cz);
      }
    }
    if (dn.o || dn.rot || dn.car) {
      orbit.enabled = false;
      cv.setPointerCapture(e.pointerId);
    }
  }
});
cv.addEventListener('pointermove', e => {
  if (!dn) return;
  if (!dn.mv && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 5) return;
  aim(e);
  const g = ground();
  if (!dn.mv) {
    dn.mv = true;
    if (dn.o || dn.rot) app.snap();
  }
  if (!g) return;
  if (dn.rot) {
    const o = dn.rot;
    o.r = Math.atan2(g.z - o.pz, g.x - o.px);
    if (!e.shiftKey) o.r = (Math.round(o.r / (PI / 36)) * PI) / 36;
    o.x = o.px;
    o.z = o.pz;
    home(o);
    envSel(true);
  } else if (dn.o) {
    const o = dn.o;
    o.x = clamp(g.x + dn.dx, -1100 * U, 1000 * U);
    o.z = clamp(g.z + dn.dz, -900 * U, 800 * U);
    if (o.mv == 'lane') {
      const n = near(o.x, o.z);
      o.lane = n.o >= 0 ? 1 : -1;
    }
    home(o);
    envSel(true);
  } else if (dn.car && (A.hold = true)) placeCar(g.x + dn.dx, g.z + dn.dz);
  st.dirty = true;
});
addEventListener('pointerup', e => {
  if (!dn) return;
  const d = dn;
  dn = null;
  A.hold = false;
  if (A.view != 'cam' && A.view != 'driver') orbit.enabled = true;
  if (d.mv) {
    if (d.o || d.rot) keep();
    return;
  }
  if (e.target != cv) return;
  aim(e);
  if (studioView()) {
    const h = ray
      .intersectObject(car, true)
      .find(q => seen(q.object) && q.object.isMesh && (q.object.userData.part || q.object.userData.wire));
    if (h) pickPart(h.object.userData.part, h.object.userData.wire);
  } else if (A.tab == 'env' && !d.o && !d.car) {
    A.sel = null;
    envSel();
  } else if (!studioView() && A.tab != 'env') {
    const h = ray.intersectObjects(pickRoot.children, true)[0],
      o = h && objs.find(q => q.id == h.object.userData.obj);
    if (o) {
      A.sel = o;
      showTab('env');
    }
  }
  st.dirty = true;
});
function placeCar(x, z) {
  const n = near(x, z),
    p = at(n.s, clamp(n.o, -HALF, HALF)),
    h = n.o >= 0 ? p.h : p.h;
  A.start = {s: n.s, off: clamp(n.o, -HALF, HALF) - LW / 2, dh: 0};
  const t = S.t,
    keepV = S.v;
  S.h = h;
  S.x = p.x - (Math.cos(h) * DIM.wb) / 2;
  S.z = p.z - (Math.sin(h) * DIM.wb) / 2;
  S.s = n.s;
  S.o = n.o;
  S.cx = p.x;
  S.cz = p.z;
  S.v = 0;
  S.cmd = S.steer = 0;
  S.trail.length = 0;
  S.box = {x: S.cx, z: S.cz, h, a: DIM.nose, b: DIM.half};
  pose(S);
}
/* bàn phím */
const KM = {ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r'};
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type != 'range') return;
  if (KM[e.key] && e.target.type != 'range' && (e.target == document.body || e.target == cv || e.target.closest('#stage'))) {
    keys[KM[e.key]] = 1;
    if (!A.run) app.run(true);
    e.preventDefault();
  } else if (e.key == ' ' && e.target.tagName != 'BUTTON') {
    app.run(!A.run);
    e.preventDefault();
  } else if ((e.key == 'Delete' || e.key == 'Backspace') && A.tab == 'env' && A.sel) app.del(A.sel);
  else if ((e.ctrlKey || e.metaKey) && e.key == 'z' && A.tab == 'env') {
    app.undo();
    e.preventDefault();
  }
});
addEventListener('keyup', e => {
  if (KM[e.key]) keys[KM[e.key]] = 0;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = 0;
});
/* ---------- khởi động ---------- */
A.auto = true;
setEnv('street');
setKind();
build(app);
setLight('day');
buildFov();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
  if (!window.__still && !document.hidden) adapt(now - last);
  last = now;
  if (A.run) {
    acc += dt * 1000 * A.rate;
    const n = Math.min(60, Math.floor(acc / DT));
    acc -= n * DT;
    if (acc > 200) acc = 0;
    app.step(n);
  }
  if (A.demo && studioView()) {
    demoT += dt;
    pose({cx: S.cx, cz: S.cz, h: S.h, steer: (Math.sin(demoT * 1.5) * 28 * PI) / 180, roll2: S.roll2 + demoT * 5}, dt);
  } else pose(S, A.run ? dt : 0);
  render(dt, now);
  labels();
  refresh(now);
  if (!window.__still) requestAnimationFrame(loop);
}
new ResizeObserver(resize).observe($('stage'));
resize();
const boot = async () => {
  await Promise.race([Promise.all(pend), new Promise(r => setTimeout(r, 4000))]);
  if (document.fonts) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  app.load('city');
  $('load').hidden = true;
  if (new URLSearchParams(location.search).has('debug'))
    window.__a = {
      A,
      app,
      wires,
      car,
      THREE,
      S,
      V_,
      Ce,
      B,
      PAR,
      FLT,
      LOG,
      objs,
      bus,
      view,
      parts,
      camera,
      orbit,
      setView,
      KIND,
      make,
      PW,
      LOAD,
      PACKS,
      OPT,
      DIM,
      MECH,
      scaleData,
      robotBox,
      bbox,
      obb,
      hit,
      env: () => ({ENV, LW, LEN, U, HALF, WALK, solids}),
      SHAD: Q,
      frame: (t = 16) => loop(last + t),
      at,
      near,
      SCEN,
      fin() {
        loop(last + 16);
        loop(last + 120);
        renderer.getContext().finish();
      },
      renderer,
      low() {
        Q.d = 0.3;
        resize();
      },
    };
  requestAnimationFrame(loop);
};
boot();

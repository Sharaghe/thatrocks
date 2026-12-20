// Steuerung: Rundgang (Ich-Perspektive mit Kollision und Treppen) und Übersicht (Orbit), Minimap, UI.
{
  const T = THREE, $ = (id) => document.getElementById(id);
  const cv = $('view');
  const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  { // Himmel
    const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#7fa9cf'); gr.addColorStop(0.6, '#cfe0ec'); gr.addColorStop(1, '#eef2ef');
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256); scene.background = new T.CanvasTexture(c);
  }
  scene.fog = new T.Fog(0xdde8ee, 45, 120);
  const cam = new T.PerspectiveCamera(70, 1, 0.05, 400);
  scene.add(new T.HemisphereLight(0xf2f6ff, 0x8a7d66, 0.72), new T.AmbientLight(0xffffff, 0.2));
  const sun = new T.DirectionalLight(0xfff1dc, 0.78);
  sun.position.set(4.4 - 15, 24, 5.5 - 8); sun.target.position.set(4.4, 0, 5.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  for (const k in H.groups) scene.add(H.groups[k]);
  scene.add(H.labels);

  // ---------- Zustand ----------
  const LV = { KG: 'Kellergeschoss', EG: 'Erdgeschoss', DG: 'Dachgeschoss' };
  const st = { mode: 'orbit', x: 12.6, y: 4.22, z: -1.45, yaw: Math.PI, pitch: 0, ob: { th: -2.25, ph: 1.08, r: 27, tx: 4.4, ty: 1.2, tz: 5.5 }, show: 'all', mapL: 'EG' };
  let vz = 0, eye = st.z + 1.6;
  const PR = 0.22, EYE = 1.6, STEP = 0.5;
  const walkables = Object.values(H.walkMesh);
  const ray = new T.Raycaster(), DOWN = new T.Vector3(0, -1, 0), v3 = new T.Vector3();

  function hitDown(x, y, from, far) { ray.set(v3.set(x, from, y), DOWN); ray.far = far; const h = ray.intersectObjects(walkables, false)[0]; return h ? h.point.y : null; }
  function collide(x, y, feet) {
    for (let it = 0; it < 3; it++) for (const c of H.colliders) {
      if (c.z1 < feet + 0.3 || c.z0 > feet + 1.75) continue;
      const ex = c.bx - c.ax, ey = c.by - c.ay, l2 = ex * ex + ey * ey;
      let t = l2 ? ((x - c.ax) * ex + (y - c.ay) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = c.ax + ex * t, qy = c.ay + ey * t, dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy), m = c.r + PR;
      if (d < m) { if (d < 1e-5) { x += m; continue; } x = qx + dx / d * m; y = qy + dy / d * m; }
    }
    return [x, y];
  }
  const levelOf = (z, x = 4, y = 5) => (x < 0 || x > H.W || y < 0 || y > H.L) ? 'EG' : z < -1.0 ? 'KG' : z < 2.0 ? 'EG' : 'DG';
  function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
  function roomAt(x, y, lvl) { return H.rooms.find(r => r.lvl === lvl && inPoly(x, y, r.p)); }

  // ---------- Eingabe ----------
  const keys = {};
  const isField = (e) => /SELECT|INPUT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', (e) => {
    if (isField(e)) return;
    keys[e.code] = true;
    if (/Arrow|Space/.test(e.code) && st.mode === 'walk') e.preventDefault();
    if (/^(Key[WASD]|Arrow)/.test(e.code) && st.mode === 'orbit' && document.activeElement === cv) setMode('walk');
    if (e.code === 'Escape') $('help').hidden = true;
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const ptrs = new Map(); let pinch = 0, lastTap = 0;
  cv.addEventListener('pointerdown', (e) => {
    cv.focus(); cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch') document.body.classList.add('touch');
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    if (e.pointerType === 'touch' && st.mode === 'orbit') { const now = performance.now(); if (now - lastTap < 320) enterAt(e); lastTap = now; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2 && st.mode === 'orbit') {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) st.ob.r = Math.min(60, Math.max(4, st.ob.r * pinch / d)); pinch = d; return;
    }
    if (st.mode === 'walk') { st.yaw += dx * 0.0045; st.pitch = Math.max(-1.35, Math.min(1.35, st.pitch - dy * 0.0045)); }
    else { st.ob.th += dx * 0.006; st.ob.ph = Math.max(0.12, Math.min(1.52, st.ob.ph - dy * 0.006)); }
  });
  const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (st.mode === 'orbit') st.ob.r = Math.min(60, Math.max(4, st.ob.r * Math.exp(e.deltaY * 0.001))); }, { passive: false });
  cv.addEventListener('dblclick', (e) => { if (st.mode === 'orbit') enterAt(e); });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  // Joystick (Touch)
  const joy = $('joy'), knob = $('knob'); let jx = 0, jy = 0, jid = null;
  const joyMove = (e) => {
    const r = joy.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    jx = dx / R; jy = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); joyMove(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) joyMove(e); });
  const joyEnd = () => { jid = null; jx = jy = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);

  // ---------- Modi ----------
  function setMode(m) {
    st.mode = m;
    $('bWalk').setAttribute('aria-pressed', m === 'walk'); $('bOrbit').setAttribute('aria-pressed', m === 'orbit');
    document.body.classList.toggle('walk', m === 'walk');
    cam.fov = m === 'walk' ? 72 : 45; cam.updateProjectionMatrix();
    if (m === 'walk') { eye = st.z + EYE; vz = 0; }
    applyShow(); save();
  }
  function applyShow() {
    const s = st.mode === 'walk' ? 'all' : st.show, order = ['KG', 'EG', 'DG'];
    const top = s === 'all' ? 'DG' : s;
    for (const k in H.groups) {
      const i = order.indexOf(k);
      H.groups[k].visible = (k === 'Dach' || k === 'DGD') ? s === 'all' : k === 'AU' ? true : i <= order.indexOf(top);
    }
    H.labels.children.forEach(sp => sp.visible = st.mode === 'orbit' && s !== 'all' && sp.userData.lvl === s);
    document.querySelectorAll('#floors button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === st.show));
    if (s !== 'all') setMapL(s);
  }
  function go(x, y, z, yawDeg) {
    st.x = x; st.y = y; st.yaw = yawDeg * Math.PI / 180; st.pitch = -0.05;
    const g = hitDown(x, y, z + 0.6, 3); st.z = g ?? z; setMode('walk'); setMapL(levelOf(st.z, x, y));
  }
  function enterAt(e) {
    const r = cv.getBoundingClientRect();
    const m = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(m, cam); ray.far = 500;
    const vis = Object.entries(H.walkMesh).filter(([k]) => H.groups[k]?.visible).map(([, v]) => v);
    const h = ray.intersectObjects(vis, false)[0];
    if (!h) return;
    const yaw = Math.atan2(st.ob.tz - cam.position.z, st.ob.tx - cam.position.x) * 180 / Math.PI;
    const [x, y] = collide(h.point.x, h.point.z, h.point.y);
    go(x, y, h.point.y, yaw);
  }
  $('bWalk').onclick = () => { if (st.mode !== 'walk') setMode('walk'); cv.focus(); };
  $('bOrbit').onclick = () => setMode('orbit');
  document.querySelectorAll('#floors button').forEach(b => b.onclick = () => { st.show = b.dataset.s; if (st.show !== 'all') { st.ob.r = Math.min(st.ob.r, 20); st.ob.ph = Math.min(st.ob.ph, 0.8); } applyShow(); save(); });
  const sel = $('goto');
  sel.innerHTML = '<option value="">Raum wählen …</option>' + H.places.map((p, i) => `<option value="${i}">${p[0]}</option>`).join('');
  sel.onchange = () => { const p = H.places[+sel.value]; if (p) go(p[1], p[2], p[3], p[4]); sel.value = ''; cv.focus(); };
  $('bHelp').onclick = () => { $('help').hidden = !$('help').hidden; };
  $('bClose').onclick = () => { $('help').hidden = true; if (st.mode !== 'walk') go(...H.places[0].slice(1)); cv.focus(); };

  // ---------- Minimap ----------
  const mc = $('map'), mx = mc.getContext('2d');
  const MB = { x0: -0.7, y0: -0.6, w: 10.3, h: 12.2 };
  let ms = 1, mcw = 0, mch = 0;
  function setMapL(l) { st.mapL = l; document.querySelectorAll('#mapTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l)); }
  document.querySelectorAll('#mapTabs button').forEach(b => b.onclick = () => { setMapL(b.dataset.l); if (st.mode === 'orbit' && st.show !== 'all') { st.show = b.dataset.l; applyShow(); } });
  const FC = { wood: '#ead9bf', tile: '#dde3e6', tileGrey: '#c9cccd', tileBlue: '#97a6b7', tileBeige: '#ddd0b4', stone: '#d4d0c8', concrete: '#dedbd5' };
  const P = (x, y) => [(x - MB.x0) * ms, (y - MB.y0) * ms];
  function drawMap() {
    const r = mc.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (r.width * dpr !== mcw || r.height * dpr !== mch) { mcw = mc.width = Math.round(r.width * dpr); mch = mc.height = Math.round(r.height * dpr); }
    ms = Math.min(mcw / MB.w, mch / MB.h);
    const L = st.mapL, dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
    mx.clearRect(0, 0, mcw, mch);
    mx.fillStyle = dark ? '#2a2d33' : '#efede8';
    mx.beginPath(); [[0, 0], [H.W, 0], [H.W, H.L], [0, H.L]].forEach((p, i) => mx[i ? 'lineTo' : 'moveTo'](...P(...p))); mx.fill();
    const fs = Math.max(9, Math.round(ms * 0.34));
    for (const rm of H.rooms) if (rm.lvl === L) {
      mx.fillStyle = dark ? '#3a3e45' : FC[rm.f]; mx.beginPath(); rm.p.forEach((p, i) => mx[i ? 'lineTo' : 'moveTo'](...P(...p))); mx.fill();
    }
    for (const s of H.stairs) if (s.lvl === L || (L === 'DG' && s.lvl === 'EG')) {
      mx.strokeStyle = dark ? '#8c9096' : '#8a8780'; mx.lineWidth = 1;
      for (const t of s.steps) { mx.beginPath(); t.p.forEach((p, i) => mx[i ? 'lineTo' : 'moveTo'](...P(...p))); mx.closePath(); mx.stroke(); }
    }
    mx.strokeStyle = dark ? '#e9e6e0' : '#1d1f24'; mx.lineCap = 'butt';
    for (const w of H.map[L]) { mx.lineWidth = Math.max(1.5, w.t * ms); mx.beginPath(); mx.moveTo(...P(...w.p)); mx.lineTo(...P(...w.q)); mx.stroke(); }
    mx.strokeStyle = '#5aa6d6'; mx.lineWidth = Math.max(2, ms * 0.07);
    for (const [p, q] of H.mapWin[L]) { mx.beginPath(); mx.moveTo(...P(...p)); mx.lineTo(...P(...q)); mx.stroke(); }
    mx.fillStyle = dark ? '#d7d4ce' : '#3b3f46'; mx.font = `600 ${fs}px Barlow, system-ui, sans-serif`; mx.textAlign = 'center'; mx.textBaseline = 'middle';
    if (mcw > 200) for (const rm of H.rooms) if (rm.lvl === L) {
      let cx = 0, cy = 0; rm.p.forEach(p => { cx += p[0]; cy += p[1]; }); mx.fillText(rm.n, ...P(cx / rm.p.length, cy / rm.p.length));
    }
    // Nordpfeil (wie im Plan: Norden rechts)
    const [nx, ny] = P(9.6, 0.3); mx.fillStyle = dark ? '#e9e6e0' : '#1d1f24';
    mx.beginPath(); mx.moveTo(nx + ms * 0.5, ny); mx.lineTo(nx - ms * 0.3, ny - ms * 0.17); mx.lineTo(nx - ms * 0.3, ny + ms * 0.17); mx.fill();
    // Standort
    if (st.mode === 'walk' && levelOf(st.z, st.x, st.y) === L) {
      const [px, py] = P(st.x, st.y), R = ms * 1.6;
      mx.fillStyle = 'rgba(179,69,44,.25)'; mx.beginPath(); mx.moveTo(px, py); mx.arc(px, py, R, st.yaw - 0.55, st.yaw + 0.55); mx.fill();
      mx.fillStyle = '#b3452c'; mx.strokeStyle = '#fff'; mx.lineWidth = 2; mx.beginPath(); mx.arc(px, py, Math.max(4, ms * 0.22), 0, 7); mx.fill(); mx.stroke();
    }
  }
  mc.addEventListener('pointerdown', (e) => {
    const r = mc.getBoundingClientRect(), dpr = mc.width / r.width;
    const x = (e.clientX - r.left) * dpr / ms + MB.x0, y = (e.clientY - r.top) * dpr / ms + MB.y0;
    const L = st.mapL, rm = roomAt(x, y, L);
    if (rm) { const [cx, cy] = collide(x, y, H.FL[L]); go(cx, cy, H.FL[L], st.mode === 'walk' ? st.yaw * 180 / Math.PI : 0); }
  });

  // ---------- Hauptschleife ----------
  let last = performance.now(), mapT = 0, hudKey = '';
  function walkStep(dt) {
    let f = 0, s = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
    if (keys.ArrowLeft) st.yaw -= 1.8 * dt; if (keys.ArrowRight) st.yaw += 1.8 * dt;
    f -= jy; s += jx;
    const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    const sp = keys.ShiftLeft || keys.ShiftRight ? 3.2 : 1.5;
    const c = Math.cos(st.yaw), n = Math.sin(st.yaw);
    const vx = (c * f - n * s) * sp, vy = (n * f + c * s) * sp;
    const steps = Math.max(1, Math.ceil(Math.hypot(vx, vy) * dt / 0.08));
    for (let i = 0; i < steps; i++) {
      let [nx, ny] = collide(st.x + vx * dt / steps, st.y + vy * dt / steps, st.z);
      const g = hitDown(nx, ny, st.z + STEP, 40);
      const head = hitDown(nx, ny, st.z + 1.8, 1.8 - STEP);
      if (g === null || head !== null) { [nx, ny] = collide(st.x, st.y, st.z); if (hitDown(nx, ny, st.z + STEP, 40) === null) continue; }
      st.x = nx; st.y = ny;
    }
    const g = hitDown(st.x, st.y, st.z + STEP, 40);
    if (g !== null && g >= st.z - 0.55 && vz <= 0) { st.z = g; vz = 0; }
    else { vz -= 9.81 * dt; st.z += vz * dt; if (g !== null && st.z <= g) { st.z = g; vz = 0; } }
    if (st.z < -30) go(...H.places[0].slice(1));
    eye += (st.z + EYE - eye) * (1 - Math.exp(-dt * 14));
    if (Math.abs(eye - st.z - EYE) > 1.2) eye = st.z + EYE;
    cam.position.set(st.x, eye, st.y);
    cam.rotation.set(st.pitch, -st.yaw - Math.PI / 2, 0, 'YXZ');
    const L = levelOf(st.z, st.x, st.y); if (L !== hudKey.slice(0, 2)) setMapL(L);
  }
  function orbitStep() {
    const o = st.ob;
    if (keys.ArrowLeft) o.th -= 0.02; if (keys.ArrowRight) o.th += 0.02;
    cam.position.set(o.tx + o.r * Math.sin(o.ph) * Math.cos(o.th), o.ty + o.r * Math.cos(o.ph), o.tz + o.r * Math.sin(o.ph) * Math.sin(o.th));
    cam.lookAt(o.tx, o.ty, o.tz);
  }
  function hud() {
    let txt;
    if (st.mode === 'walk') {
      const L = levelOf(st.z, st.x, st.y), rm = roomAt(st.x, st.y, L);
      const inside = st.x > 0 && st.x < H.W && st.y > 0 && st.y < H.L;
      const name = rm ? rm.n : inside ? 'Treppe' : 'Außenbereich';
      txt = inside ? `${LV[L]} · <b>${name}</b>${rm && rm.a ? ' · ' + rm.a.toFixed(2).replace('.', ',') + ' m²' : ''}` : `<b>${name}</b>`;
    } else txt = st.show === 'all' ? 'Übersicht · ziehen zum Drehen, Doppelklick zum Hineingehen' : `Übersicht · <b>${LV[st.show]}</b> aufgeschnitten`;
    if (txt !== hudKey.slice(3)) { hudKey = (st.mode === 'walk' ? levelOf(st.z, st.x, st.y) : '--') + '|' + txt; $('where').innerHTML = txt; }
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (st.mode === 'walk') walkStep(dt); else orbitStep();
    renderer.render(scene, cam);
    if ((mapT += dt) > 0.05) { mapT = 0; drawMap(); hud(); }
    requestAnimationFrame(frame);
  }

  // ---------- Zustand über Neuladen hinweg ----------
  function save() { }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ ...st, ob: { ...st.ob } }));
  function start(d) {
    if (d && typeof d.x === 'number') Object.assign(st, d, { ob: { ...st.ob, ...(d.ob || {}) } });
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    resize(); setMode(st.mode); setMapL(st.mapL || 'EG');
    $('loading').remove();
    requestAnimationFrame(frame);
  }
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}

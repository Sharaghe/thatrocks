// Baut die Three.js-Szene aus den Daten in data.js.
{
  const T = THREE;
  const bucket = {};      // 'Ebene|Material' -> Geometrien
  const walkG = {};       // Ebene -> begehbare Geometrien (für Boden-Raycasts)
  const colliders = [];   // {ax,ay,bx,by,r,z0,z1}
  const map = { KG: [], EG: [], DG: [] }; // Wandstücke für die Minimap
  const mapWin = { KG: [], EG: [], DG: [] };
  const add = (lvl, mat, g) => (bucket[lvl + '|' + mat] ||= []).push(g);
  const walk = (lvl, g) => (walkG[lvl] ||= []).push(g);

  // ---------- Texturen ----------
  function tex(size, draw, rep = 1) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); draw(g, size);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
    return t;
  }
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wood = tex(512, (g, s) => {          // 1 m Dielen
    const n = 6, w = s / n;
    for (let i = 0; i < n; i++) {
      const l = 70 + rnd() * 10; g.fillStyle = `hsl(32,42%,${l}%)`; g.fillRect(i * w, 0, w, s);
      g.strokeStyle = 'rgba(120,80,40,.12)';
      for (let k = 0; k < 7; k++) { g.beginPath(); const x = i * w + rnd() * w; g.moveTo(x, 0); g.bezierCurveTo(x + 6, s * .3, x - 6, s * .6, x + 3, s); g.stroke(); }
      g.fillStyle = 'rgba(80,50,25,.35)'; g.fillRect(i * w, 0, 2, s);
      const cut = rnd() * s; g.fillRect(i * w, cut, w, 2);
    }
  }, 1);
  const tile = tex(256, (g, s) => {          // 30er Fliesen (Textur = 0,6 m)
    g.fillStyle = '#d9dcdc'; g.fillRect(0, 0, s, s); g.fillStyle = '#e8eaea';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4);
  }, 1 / 0.6);
  const stone = tex(256, (g, s) => {         // 60er Naturstein (Textur = 1,2 m)
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(35,7%,${58 + rnd() * 8}%)`; g.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4); }
  }, 1 / 1.2);
  const concrete = tex(256, (g, s) => {
    g.fillStyle = '#b4b1ab'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},.04)`; g.fillRect(rnd() * s, rnd() * s, 3, 3); }
  }, 1 / 2);
  const grass = tex(256, (g, s) => {
    g.fillStyle = '#6f8f4e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `hsla(${80 + rnd() * 30},40%,${30 + rnd() * 25}%,.5)`; g.fillRect(rnd() * s, rnd() * s, 1.5, 4); }
  }, 1);
  const paving = tex(256, (g, s) => {
    g.fillStyle = '#9c968c'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(33,8%,${62 + rnd() * 8}%)`; g.fillRect(j * s / 2 + 2, i * s / 4 + 2, s / 2 - 4, s / 4 - 4); }
  }, 1);
  const roofLen = (H.W / 2 + 0.55) * Math.SQRT2, roofY = H.L + 0.7;
  const roofTex = tex(256, (g, s) => {       // Dachpfannen: Reihen quer zur Falllinie
    g.fillStyle = '#9b3f2a'; g.fillRect(0, 0, s, s);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
      g.fillStyle = `hsl(12,${48 + rnd() * 10}%,${32 + rnd() * 6}%)`;
      g.fillRect(i * s / 2 + 1, j * s / 4 + (i % 2) * 6, s / 2 - 2, s / 4 - 3);
    }
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 2; i++) g.fillRect(i * s / 2 + s / 2 - 6, 0, 6, s);
  });
  roofTex.repeat.set(roofLen / 0.7, roofY / 1.2);
  const tileGrey = tex(256, (g, s) => {      // 40er Bodenfliesen grau (Textur = 0,8 m)
    g.fillStyle = '#7d8082'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(200,3%,${60 + rnd() * 5}%)`; g.fillRect(i * s / 2 + 1, j * s / 2 + 1, s / 2 - 2, s / 2 - 2); }
  }, 1 / 0.8);
  const wtile = tex(256, (g, s) => {         // Wandfliesen weiß 25 x 33 cm (Textur = 0,5 x 0,66 m, UV in Weltkoordinaten)
    g.fillStyle = '#c9cdcd'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(60,8%,${94 + rnd() * 2}%)`; g.fillRect(i * s / 2 + 1, j * s / 2 + 1, s / 2 - 2, s / 2 - 2); }
  }, 1);

  const lam = (o) => new T.MeshLambertMaterial(o);
  const M = {
    facade: lam({ color: 0xf0ece4 }), wall: lam({ color: 0xf6f4ef }), kg: lam({ color: 0xcfccc5 }),
    slab: lam({ color: 0xf3f1ec }), plinth: lam({ color: 0x8e8b85 }),
    wood: lam({ map: wood }), tile: lam({ map: tile }), stone: lam({ map: stone }), concrete: lam({ map: concrete }),
    roof: lam({ map: roofTex }), timber: lam({ color: 0x6e4a33 }), frame: lam({ color: 0xfbfbfa }),
    glass: lam({ color: 0x9fcbe0, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide }),
    frost: lam({ color: 0xeef3f4, transparent: true, opacity: 0.85, side: T.DoubleSide }),
    stair: lam({ color: 0xb8875a }), kgStair: lam({ color: 0xbab6ae }), rail: lam({ color: 0x4d535a }),
    grass: lam({ map: grass }), paving: lam({ map: paving }), metal: lam({ color: 0x8d949b }),
    trunk: lam({ color: 0x6b4f3a }), leaves: lam({ color: 0x4f7a3f }), leaves2: lam({ color: 0x6a8f45 }),
    hatch: lam({ color: 0xd8d4cc }), tileGrey: lam({ map: tileGrey }), wtile: lam({ map: wtile }),
  };
  const colKey = (hex) => { const k = 'c' + hex.toString(16); if (!M[k]) M[k] = lam({ color: hex }); return k; };

  // ---------- Hilfsfunktionen ----------
  const shape = (pts) => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); return s; };
  // waagrechte Platte aus Grundrisspolygon (mit Löchern) von z0 bis z1
  function slab(pts, z0, z1, holes = []) {
    const s = shape(pts);
    holes.forEach(h => { const p = new T.Path(); h.forEach((q, i) => i ? p.lineTo(q[0], -q[1]) : p.moveTo(q[0], -q[1])); s.holes.push(p); });
    const g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, z0, 0); return g;
  }
  function plane(pts, z) { const g = new T.ShapeGeometry(shape(pts)); g.rotateX(-Math.PI / 2); g.translate(0, z, 0); return g; }
  function box(x0, y0, x1, y1, z0, z1) {
    const g = new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0), Math.abs(y1 - y0));
    g.translate((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2); return g;
  }
  // Balken zwischen zwei Punkten (Grundriss x,y + Höhe z)
  const X1 = new T.Vector3(1, 0, 0);
  function beam(p, q, w, h) {
    const a = new T.Vector3(p[0], p[2], p[1]), b = new T.Vector3(q[0], q[2], q[1]);
    const d = b.clone().sub(a), len = d.length();
    const g = new T.BoxGeometry(len, h, w);
    const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(X1, d.normalize()));
    m.setPosition(a.add(b).multiplyScalar(0.5)); g.applyMatrix4(m); return g;
  }
  function cyl(x, y, z0, z1, r, seg = 12) { const g = new T.CylinderGeometry(r, r, z1 - z0, seg); g.translate(x, (z0 + z1) / 2, y); return g; }

  // ---------- Wände mit Fenster- und Türöffnungen ----------
  const breaks = [2.085, 4.415, 6.745];
  function buildWall(w) {
    const [ax, ay] = w.a, [bx, by] = w.b, len = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / len, dy = (by - ay) / len, t = w.t;
    const [z0, top, mat] = H.K[w.k], fl = H.FL[w.lvl];
    const topAt = (s) => { const x = ax + dx * s; return top === 'in' ? H.roofIn(x) : top === 'out' ? H.roofOut(x) : top; };
    const sBreaks = Math.abs(dx) > 1e-6 ? breaks.map(x => (x - ax) / dx).filter(s => s > 0.001 && s < len - 0.001) : [];
    const e1 = new T.Vector3(dx, 0, dy), e2 = new T.Vector3(0, 1, 0), e3 = new T.Vector3(-dy, 0, dx);
    const mtx = new T.Matrix4().makeBasis(e1, e2, e3).setPosition(ax - e3.x * t / 2, 0, ay - e3.z * t / 2);
    const piece = (s0, s1, lo, hi) => {
      const pts = [[s0, lo], [s1, lo]];
      if (hi === 'top') {
        const mid = sBreaks.filter(s => s > s0 && s < s1).sort((a, b) => b - a);
        [s1, ...mid, s0].forEach(s => pts.push([s, topAt(s)]));
      } else pts.push([s1, hi], [s0, hi]);
      if (Math.max(...pts.slice(2).map(p => p[1])) <= lo + 0.005 || s1 - s0 < 0.004) return;
      const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
      const g = new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.applyMatrix4(mtx); add(w.lvl, mat, g);
    };
    const at = (s, n) => [ax + dx * s + e3.x * n, ay + dy * s + e3.z * n];
    // wandparalleler Quader: entlang s, Höhe lo..hi, quer n0..n1 (0 = Wandachse)
    const wb = (s0, s1, lo, hi, n0, n1, m) => {
      const g = new T.BoxGeometry(s1 - s0, hi - lo, n1 - n0);
      g.translate((s0 + s1) / 2, (lo + hi) / 2, (n0 + n1) / 2 + t / 2); g.applyMatrix4(mtx); add(w.lvl, m, g); return g;
    };
    const ops = w.ops.slice().sort((p, q) => p[0] - q[0]);
    let cur = 0, solidFrom = 0; const solids = [];
    for (const o of ops) {
      const [s0, s1] = o, zb = fl + o[2], zt = fl + o[3];
      if (s0 > cur) piece(cur, s0, z0, 'top');
      if (zb > z0 + 0.005) piece(s0, s1, z0, zb);
      piece(s0, s1, zt, 'top');
      cur = s1;
      const door = o[4] === 'd' || o[4] === 'x';
      if (door) { solids.push([solidFrom, s0]); solidFrom = s1; }
      if (o[4] === 'w' || o[4] === 'f') mapWin[w.lvl]?.push([at(s0, 0), at(s1, 0)]);
      // Rahmen, Sprossen, Glas
      if (door) {
        const d = t / 2 + 0.015;
        wb(s0, s0 + 0.05, zb, zt, -d, d, 'frame'); wb(s1 - 0.05, s1, zb, zt, -d, d, 'frame'); wb(s0, s1, zt - 0.05, zt, -d, d, 'frame');
        if (o[4] === 'x') walk(w.lvl, wb(s0, s1, zb - 0.02, zb + 0.012, -d - 0.01, d + 0.01, 'stone')); // Schwelle
      } else {
        const d = 0.045, f = 0.06;
        wb(s0, s0 + f, zb, zt, -d, d, 'frame'); wb(s1 - f, s1, zb, zt, -d, d, 'frame');
        wb(s0, s1, zt - f, zt, -d, d, 'frame'); wb(s0, s1, zb, zb + f, -d, d, 'frame');
        if (s1 - s0 > 0.9) { const m = (s0 + s1) / 2; wb(m - 0.03, m + 0.03, zb, zt, -d, d, 'frame'); }
        if (zt - zb > 1.2) { const zm = zb + (zt - zb) * 0.62; wb(s0, s1, zm - 0.03, zm + 0.03, -d, d, 'frame'); }
        wb(s0 + f, s1 - f, zb + f, zt - f, -0.006, 0.006, o[4] === 'f' ? 'frost' : 'glass');
      }
    }
    if (cur < len) piece(cur, len, z0, 'top');
    solids.push([solidFrom, len]);
    const zTop = Math.max(...[0, len, ...sBreaks].map(topAt));
    for (const [s0, s1] of solids) {
      if (s1 - s0 < 0.01) continue;
      const p = at(s0, 0), q = at(s1, 0);
      colliders.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1], r: t / 2, z0, z1: zTop });
      if (map[w.lvl]) map[w.lvl].push({ p, q, t });
    }
  }
  H.walls.forEach(buildWall);

  // ---------- Decken / Böden ----------
  const inner = [[0.28, 0.28], [8.55, 0.28], [8.55, 10.675], [0.28, 10.675]];
  const kgFloor = box(0.11, 0.11, 8.72, 10.845, -2.74, H.FL.KG); add('KG', 'kg', kgFloor); walk('KG', kgFloor);
  const egSlab = slab(inner, -0.28, 0, [[[5.67, 5.285], [7.48, 5.285], [7.48, 4.795], [8.545, 4.795], [8.545, 6.295], [5.67, 6.295]]]);
  add('EG', 'slab', egSlab); walk('EG', egSlab);
  const dgSlab = slab(inner, 2.61, 2.85, [[[5.4, 5.285], [7.345, 5.285], [7.345, 5.035], [8.545, 5.035], [8.545, 6.295], [5.4, 6.295]]]);
  add('DG', 'slab', dgSlab); walk('DG', dgSlab);
  H.rooms.forEach(r => add(r.lvl, r.f, plane(r.p, H.FL[r.lvl] + 0.004)));
  // DG-Decken: Kehlbalkendecke + Dachschrägen
  add('DGD', 'slab', box(2.085, 0.285, 6.745, 10.67, H.CEIL.DG, H.CEIL.DG + 0.05));
  add('DGD', 'hatch', box(4.05, 5.75, 4.75, 6.25, H.CEIL.DG - 0.008, H.CEIL.DG - 0.002));
  for (const side of [0, 1]) {
    const xa = side ? H.W - 0.495 : 0.495, xb = side ? H.W - 2.085 : 2.085;
    const g = new T.BoxGeometry(Math.hypot(xb - xa, 1.59), 0.03, 10.385);
    g.rotateZ(side ? -Math.PI / 4 : Math.PI / 4); g.translate((xa + xb) / 2, (3.66 + 5.25) / 2 + 0.01, (0.285 + 10.67) / 2);
    add('DGD', 'slab', g);
  }
  // Kopfhöhe unter den Dachschrägen (unsichtbare Begrenzung, nur im DG wirksam)
  for (const [x, y0, y1] of [[0.9, 0.285, 10.67], [7.93, 0.285, 4.6], [7.93, 6.75, 10.67]]) colliders.push({ ax: x, ay: y0, bx: x, by: y1, r: 0.4, z0: 3.85, z1: 6 });

  // ---------- Dach ----------
  for (const side of [0, 1]) {
    const th = 0.22, ang = Math.PI / 4;
    const g = new T.BoxGeometry(roofLen, th, roofY);
    const xm = side ? H.W + 0.55 - (H.W / 2 + 0.55) / 2 : -0.55 + (H.W / 2 + 0.55) / 2, zm = 2.965 + (H.W / 2 + 0.55) / 2;
    const nx = side ? 0.7071 : -0.7071;
    g.rotateZ(side ? -ang : ang);
    g.translate(xm - nx * th / 2, zm - 0.7071 * th / 2, H.L / 2);
    add('Dach', 'roof', g);
    // Traufbrett + Dachrinne + Fallrohre
    const xe = side ? H.W + 0.55 : -0.55;
    add('Dach', 'timber', box(xe - 0.03, -0.35, xe + 0.03, H.L + 0.35, 2.72, 2.98));
    add('Dach', 'metal', new T.CylinderGeometry(0.07, 0.07, roofY, 10).rotateX(Math.PI / 2).translate(xe + (side ? 0.08 : -0.08), 2.78, H.L / 2));
    for (const y of [0.25, H.L - 0.25]) {
      const xw = side ? H.W + 0.06 : -0.06;
      add('Dach', 'metal', beam([xe + (side ? 0.08 : -0.08), y, 2.72], [xw, y, 2.4], 0.07, 0.07));
      add('Dach', 'metal', cyl(xw, y, side ? -1.45 : -0.75, 2.42, 0.045));
    }
  }
  add('Dach', 'timber', beam([H.W / 2, -0.35, 7.95], [H.W / 2, H.L + 0.35, 7.95], 0.22, 0.12)); // First
  for (const y of [-0.35, H.L + 0.35]) for (const side of [0, 1]) {   // Ortgangbretter
    const xe = side ? H.W + 0.55 : -0.55;
    add('Dach', 'timber', beam([xe, y, 2.965 - 0.05], [H.W / 2, y, 7.93 - 0.05], 0.04, 0.32));
  }
  add('Dach', 'metal', cyl(7.95, 9.2, 4.2, 5.3, 0.08)); // Abgasrohr Therme

  // ---------- Treppen ----------
  for (const st of H.stairs) {
    for (const s of st.steps) {
      const g = st.solid ? slab(s.p, H.FL[st.lvl] - 0.01, s.z) : slab(s.p, s.z - 0.045, s.z);
      add(st.lvl, st.solid ? 'kgStair' : 'stair', g); walk(st.lvl, g);
    }
  }
  // Wangen, Handlauf und Stäbe der Geschosstreppe
  add('EG', 'stair', beam([7.48, 5.305, 1.0], [5.4, 5.305, 2.66], 0.04, 0.3));
  add('EG', 'stair', beam([7.48, 6.275, 1.0], [5.4, 6.275, 2.66], 0.04, 0.3));
  add('EG', 'rail', beam([7.48, 5.3, 2.03], [5.4, 5.3, 3.55], 0.05, 0.05));
  add('EG', 'rail', cyl(7.48, 5.3, 0, 2.06, 0.04));
  for (let x = 7.3; x > 5.45; x -= 0.26) { const z = 1.14 + (7.48 - x) / 2.08 * 1.52; add('EG', 'rail', beam([x, 5.3, z], [x, 5.3, z + 0.92], 0.02, 0.02)); }
  // Geländer (auch Kollision)
  for (const [x0, y0, x1, y1, zb, h, lvl] of H.rails) {
    add(lvl === 'AU' ? 'AU' : lvl, 'rail', beam([x0, y0, zb + h], [x1, y1, zb + h], 0.05, 0.05));
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 0.13));
    for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; add(lvl === 'AU' ? 'AU' : lvl, 'rail', beam([x, y, zb], [x, y, zb + h], i % 8 ? 0.02 : 0.045, i % 8 ? 0.02 : 0.045)); }
    colliders.push({ ax: x0, ay: y0, bx: x1, by: y1, r: 0.04, z0: zb - 0.1, z1: zb + h });
  }

  // ---------- Außenanlage ----------
  const gh = (x) => x <= 0 ? -0.7 : x >= H.W ? -1.45 : -0.7 - 0.75 * (x / H.W);
  H.ground = gh;
  function terrain(x0, y0, x1, y1) {
    const sx = Math.max(1, Math.round((x1 - x0) / 0.8)), sy = Math.max(1, Math.round((y1 - y0) / 0.8));
    const g = new T.PlaneGeometry(x1 - x0, y1 - y0, sx, sy); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (y0 + y1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getZ(i); p.setY(i, gh(x)); uv.setXY(i, x / 3, y / 3); }
    g.computeVertexNormals(); add('AU', 'grass', g); walk('AU', g);
  }
  const E = 45;
  terrain(-E, -E, 0.11, E); terrain(8.72, -E, E, E); terrain(0.11, -E, 8.72, 0.11); terrain(0.11, 10.845, 8.72, E);
  // Terrasse West
  const ter = box(-0.6, -3.0, 8.83, 0, -1.6, -0.15); add('AU', 'paving', ter); walk('AU', ter);
  [[-0.9, -0.33], [-1.2, -0.51]].forEach(([x, z]) => { const g = box(x, -3.0, x + 0.3, 0, -1.0, z); add('AU', 'paving', g); walk('AU', g); });
  { const g = box(-0.6, 3.25, 0, 4.58, -1.0, -0.35); add('AU', 'paving', g); walk('AU', g); } // Stufe vor der Wohnzimmertür
  // Hauseingang Nord: Podest, Treppe, Vordach
  const pod = box(8.83, 3.4, 10.03, 5.05, -1.6, -0.03); add('AU', 'paving', pod); walk('AU', pod);
  for (let i = 0; i < 7; i++) {
    const z = -0.03 - 0.1775 * (i + 1), g = box(10.03 + 0.28 * i, 3.55, 10.03 + 0.28 * (i + 1), 4.9, -1.6, z);
    add('AU', 'paving', g); walk('AU', g);
  }
  for (const y of [3.4, 5.05]) add('AU', 'rail', beam([10.03, y, 0.97], [11.99, y, -0.27], 0.05, 0.05));
  for (const y of [3.4, 5.05]) for (let i = 0; i <= 7; i++) { const x = 10.03 + 0.28 * i, z = -0.03 - 0.1775 * i; add('AU', 'rail', beam([x, y, z], [x, y, z + 1.0], 0.025, 0.025)); }
  add('AU', 'roof', box(8.83, 3.2, 10.3, 5.25, 2.52, 2.62));
  add('AU', 'timber', box(8.83, 3.2, 10.3, 5.25, 2.46, 2.52));
  for (const y of [3.3, 5.15]) add('AU', 'timber', box(10.12, y - 0.06, 10.24, y + 0.06, -0.03, 2.46));
  // Weg zum Hauseingang und zur Straße (Westen)
  add('AU', 'paving', box(11.99, 3.4, 13.4, 5.05, -1.47, -1.44));
  add('AU', 'paving', box(9.2, -9.0, 13.4, 3.4, -1.47, -1.44));
  // Bäume
  const trees = [[-9, -7, 1], [-11, 9, 1.2], [16, 15, 1], [15, -7, 1.1], [3, 19, 0.9], [-4, -13, 1.2], [-14, 1, 0.8], [20, 4, 1.3], [-7, 17, 1]];
  for (const [x, y, s] of trees) {
    const z = gh(x);
    add('AU', 'trunk', cyl(x, y, z, z + 2.2 * s, 0.14 * s, 8));
    const g = new T.IcosahedronGeometry(1.6 * s, 1); g.translate(x, z + 3.2 * s, y); add('AU', s > 1 ? 'leaves' : 'leaves2', g);
    const g2 = new T.IcosahedronGeometry(1.1 * s, 1); g2.translate(x + 0.6 * s, z + 4.2 * s, y - 0.3 * s); add('AU', s > 1 ? 'leaves' : 'leaves2', g2);
  }

  // ---------- Möbel ----------
  // Quader als Hindernis (Kapsel entlang der längeren Seite)
  function blocker(x0, y0, x1, y1, z0, z1) {
    const lx = x1 - x0 >= y1 - y0, r = (lx ? y1 - y0 : x1 - x0) / 2, xc = (x0 + x1) / 2, yc = (y0 + y1) / 2;
    const h = Math.max(0, (lx ? x1 - x0 : y1 - y0) / 2 - r);
    colliders.push(lx ? { ax: xc - h, ay: yc, bx: xc + h, by: yc, r, z0, z1 } : { ax: xc, ay: yc - h, bx: xc, by: yc + h, r, z0, z1 });
  }
  for (const lvl of ['KG', 'EG', 'DG']) {
    const f = H.FL[lvl];
    for (const [x0, y0, x1, y1, z0, z1, c] of H.furn[lvl]) {
      add(lvl, colKey(c), box(x0, y0, x1, y1, f + z0, f + z1));
      if (z1 - z0 > 0.35 && z0 < 0.5) blocker(x0, y0, x1, y1, f + z0, f + z1); // stehende Möbel blockieren
    }
    for (const [x0, y0, x1, y1, h] of H.tables[lvl]) {
      add(lvl, colKey(0xc9a47a), box(x0, y0, x1, y1, f + h - 0.04, f + h));
      for (const [x, y] of [[x0 + .06, y0 + .06], [x1 - .06, y0 + .06], [x0 + .06, y1 - .06], [x1 - .06, y1 - .06]]) add(lvl, colKey(0x3a3d42), box(x - .025, y - .025, x + .025, y + .025, f, f + h - 0.04));
    }
  }
  add('EG', colKey(0x9aa3a8), cyl(8.15, 10.25, 0, 1.65, 0.3, 20)); // WW-Speicher

  // ---------- Bad EG (nach Fotos): Raum x 5.785–8.545, y 6.41–8.67 ----------
  {
    const B = (m, x0, y0, x1, y1, z0, z1) => { const g = box(x0, y0, x1, y1, z0, z1); add('EG', m, g); return g; };
    // UV aus Weltkoordinaten, damit Fliesen über alle Flächen durchlaufen (su/sv = Texturbreite/-höhe in m)
    function worldUV(g, su, sv) {
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (ay >= ax && ay >= az) uv.setXY(i, x / su, z / su);
        else if (ax >= az) uv.setXY(i, z / su, y / sv);
        else uv.setXY(i, x / su, y / sv);
      }
      return g;
    }
    const T_ = (x0, y0, x1, y1, z0, z1) => add('EG', 'wtile', worldUV(box(x0, y0, x1, y1, z0, z1), 0.5, 0.66));
    const wood = colKey(0xd8a466), woodD = colKey(0xc8924f), white = colKey(0xfbfbfa), chrome = colKey(0xc6ccd2);
    const border = colKey(0x2f7f8c), mirror = colKey(0xaebfc8), satin = colKey(0xdde5e8);

    // Wandfliesen bis zur Decke, Bordüre auf 1,42–1,50 m; Tür- und Fensteröffnung bleiben frei
    const rects = (a0, a1, z0, z1, h) => {
      if (!h) return [[a0, a1, z0, z1]];
      const [h0, h1, hz0, hz1] = h;
      return [[a0, h0, z0, z1], [h1, a1, z0, z1], [h0, h1, z0, Math.min(z1, hz0)], [h0, h1, Math.max(z0, hz1), z1]]
        .filter(r => r[1] - r[0] > 0.003 && r[3] - r[2] > 0.003);
    };
    const faces = [ // [Wand längs x?, Lage der Wandfläche, Richtung in den Raum, von, bis, Öffnung]
      [true, 6.41, 1, 5.785, 8.545, null], [true, 8.67, -1, 5.785, 8.545, null],
      [false, 5.785, 1, 6.41, 8.67, [6.8, 7.685, 0, 2.01]], [false, 8.545, -1, 6.41, 8.67, [6.66, 7.92, 0.985, 2.37]],
    ];
    for (const [alongX, c, dir, a0, a1, hole] of faces) {
      const put = (m, d, z0, z1) => {
        for (const [s0, s1, q0, q1] of rects(a0, a1, z0, z1, hole)) {
          const c1 = c + dir * d, lo = Math.min(c, c1), hi = Math.max(c, c1);
          if (m === 'wtile') T_(alongX ? s0 : lo, alongX ? lo : s0, alongX ? s1 : hi, alongX ? hi : s1, q0, q1);
          else B(m, alongX ? s0 : lo, alongX ? lo : s0, alongX ? s1 : hi, alongX ? hi : s1, q0, q1);
        }
      };
      put('wtile', 0.006, 0, H.CEIL.EG);
      put(border, 0.011, 1.42, 1.5);
    }

    // Westwand (y = 6.41), von der Tür zum Fenster: Unterschrank, Waschtisch, Spiegelschrank, Hochschrank, WC-Vorwand
    const yw = 6.425;
    B(wood, 5.8, yw, 6.15, 6.775, 0.06, 0.85); B(woodD, 5.82, yw, 6.13, 6.76, 0, 0.06);        // Unterschrank
    B(chrome, 6.07, 6.775, 6.09, 6.79, 0.6, 0.75);
    blocker(5.8, yw, 6.15, 6.775, 0, 0.85);
    // Waschbecken (wandhängend), Mulde vertieft
    B(white, 6.17, 6.44, 6.73, 6.89, 0.64, 0.7);
    B(white, 6.2, 6.5, 6.7, 6.86, 0.7, 0.735);
    B(white, 6.15, yw, 6.75, 6.52, 0.7, 0.865);
    B(white, 6.15, 6.86, 6.75, 6.905, 0.66, 0.85);
    B(white, 6.15, 6.52, 6.2, 6.86, 0.66, 0.85); B(white, 6.7, 6.52, 6.75, 6.86, 0.66, 0.85);
    add('EG', chrome, cyl(6.45, 6.48, 0.865, 1.0, 0.018)); add('EG', chrome, beam([6.45, 6.47, 0.985], [6.45, 6.62, 0.985], 0.026, 0.022));
    add('EG', chrome, beam([6.45, 6.46, 1.0], [6.45, 6.46, 1.06], 0.012, 0.012));
    add('EG', chrome, cyl(6.45, 6.62, 0.36, 0.64, 0.022)); add('EG', chrome, beam([6.45, yw, 0.38], [6.45, 6.62, 0.38], 0.035, 0.035));
    blocker(6.15, yw, 6.75, 6.905, 0.64, 0.87);
    // Spiegelschrank mit Ablage
    B(wood, 6.15, yw, 6.75, 6.58, 1.25, 1.95);
    B(mirror, 6.18, 6.58, 6.72, 6.586, 1.29, 1.91);
    B(wood, 6.12, yw, 6.78, 6.61, 1.2, 1.225);
    B(colKey(0x7fa8c4), 6.25, 6.48, 6.29, 6.52, 1.225, 1.33); B(white, 6.55, 6.47, 6.61, 6.53, 1.225, 1.3); // Kleinkram
    // Hochschrank: unten Tür + Schublade, Mitte offene Fächer, oben Satinglas-Tür
    B(wood, 6.8, yw, 7.25, 6.775, 0, 0.95);
    B(wood, 6.81, 6.775, 7.24, 6.785, 0.1, 0.73); B(wood, 6.81, 6.775, 7.24, 6.785, 0.76, 0.93);
    B(chrome, 7.19, 6.785, 7.205, 6.8, 0.5, 0.66); B(chrome, 6.97, 6.785, 7.08, 6.8, 0.84, 0.855);
    B(wood, 6.8, yw, 7.25, 6.445, 0.95, 1.45); B(wood, 6.8, yw, 6.82, 6.775, 0.95, 1.45); B(wood, 7.23, yw, 7.25, 6.775, 0.95, 1.45);
    B(wood, 6.82, 6.445, 7.23, 6.775, 1.19, 1.21);
    B(colKey(0xe9e6df), 6.85, 6.47, 7.2, 6.75, 0.95, 1.06); B(colKey(0x6f93b5), 6.86, 6.48, 7.05, 6.74, 1.21, 1.3); // Handtücher
    B(wood, 6.8, yw, 7.25, 6.775, 1.45, 2.05);
    B(satin, 6.85, 6.775, 7.2, 6.781, 1.5, 2.0);
    B(chrome, 6.83, 6.781, 6.845, 6.796, 1.55, 1.7);
    blocker(6.8, yw, 7.25, 6.775, 0, 2.05);
    // WC-Vorwand (gefliest) mit Drückerplatte, wandhängendes WC mit hochgeklapptem Deckel
    T_(7.25, 6.416, 8.539, 6.64, 0, 1.12);
    B(white, 7.84, 6.64, 8.06, 6.648, 0.97, 1.11); B(colKey(0xdadde0), 7.87, 6.648, 7.95, 6.651, 1.0, 1.08); B(colKey(0xdadde0), 7.95, 6.648, 8.03, 6.651, 1.0, 1.08);
    B(white, 7.78, 6.64, 8.12, 6.86, 0.22, 0.42);
    { const g = new T.CylinderGeometry(0.18, 0.15, 0.2, 24); g.scale(1, 1, 1.5); g.translate(7.95, 0.32, 6.93); add('EG', white, g); }
    { const g = new T.CylinderGeometry(0.185, 0.185, 0.025, 24); g.scale(1, 1, 1.47); g.translate(7.95, 0.4325, 6.9); add('EG', white, g); }
    B(white, 7.79, 6.655, 8.11, 6.69, 0.445, 0.88);
    blocker(7.78, 6.64, 8.12, 7.2, 0.22, 0.45);
    // Heizkörper unter dem Fenster (Nordwand)
    B(white, 8.47, 7.05, 8.525, 7.75, 0.12, 0.72);
    for (let y = 7.07; y < 7.74; y += 0.05) B(white, 8.44, y, 8.47, y + 0.025, 0.14, 0.7);
    for (const y of [7.08, 7.72]) add('EG', chrome, cyl(8.49, y, 0, 0.14, 0.012));
    blocker(8.44, 7.05, 8.539, 7.75, 0.12, 0.72);
    // Dusche in der Ecke Tür-/Ostwand: flache Wanne, Glas mit weißen Profilen, Brausestange
    const zt = 0.1;
    B(white, 5.791, 7.77, 6.7, 8.664, 0, zt); add('EG', chrome, cyl(6.25, 8.22, zt, zt + 0.003, 0.05, 16));
    for (const [x0, y0, x1, y1] of [[5.791, 7.755, 5.82, 7.785], [6.685, 7.755, 6.715, 7.785], [6.685, 8.635, 6.715, 8.664]]) B(white, x0, y0, x1, y1, zt, 2.0);
    for (const [z0, z1] of [[zt, zt + 0.03], [1.97, 2.0]]) { B(white, 5.791, 7.755, 6.715, 7.785, z0, z1); B(white, 6.685, 7.755, 6.715, 8.664, z0, z1); }
    B('glass', 5.82, 7.766, 6.685, 7.774, zt + 0.03, 1.97); B('glass', 6.696, 7.785, 6.704, 8.635, zt + 0.03, 1.97);
    B(chrome, 6.67, 7.785, 6.685, 7.9, 0.95, 1.1);
    colliders.push({ ax: 5.785, ay: 7.77, bx: 6.7, by: 7.77, r: 0.03, z0: 0, z1: 2 }, { ax: 6.7, ay: 7.77, bx: 6.7, by: 8.67, r: 0.03, z0: 0, z1: 2 });
    add('EG', chrome, cyl(5.82, 8.25, 1.0, 2.0, 0.013));
    for (const z of [1.0, 2.0]) add('EG', chrome, beam([5.791, 8.25, z], [5.82, 8.25, z], 0.02, 0.02));
    { const g = new T.CylinderGeometry(0.06, 0.06, 0.02, 20); g.rotateZ(Math.PI / 2 - 0.4); g.translate(5.86, 1.85, 8.25); add('EG', chrome, g); }
    add('EG', chrome, beam([5.82, 8.25, 1.82], [5.86, 8.25, 1.85], 0.02, 0.02));
    B(chrome, 5.791, 8.16, 5.84, 8.34, 1.04, 1.1); add('EG', chrome, beam([5.84, 8.25, 1.07], [5.88, 8.25, 1.07], 0.02, 0.02));
    // Badewanne an der Ostwand mit gefliester Schürze, Armatur an der Wand
    T_(6.785, 7.92, 8.539, 7.96, 0, 0.56); T_(6.785, 7.96, 6.825, 8.664, 0, 0.56);
    B(white, 6.785, 7.92, 8.539, 8.03, 0.56, 0.6); B(white, 6.785, 8.56, 8.539, 8.664, 0.15, 0.6);
    B(white, 6.785, 8.03, 6.9, 8.56, 0.15, 0.6); B(white, 8.43, 8.03, 8.539, 8.56, 0.15, 0.6);
    B(white, 6.825, 7.96, 8.539, 8.03, 0.15, 0.56);
    B(white, 6.9, 8.03, 8.43, 8.56, 0.12, 0.15);
    add('EG', chrome, cyl(7.9, 8.29, 0.149, 0.152, 0.03, 12));
    B(chrome, 7.82, 8.61, 7.98, 8.664, 0.74, 0.8); add('EG', chrome, beam([7.9, 8.61, 0.73], [7.9, 8.5, 0.72], 0.03, 0.025));
    add('EG', chrome, beam([7.86, 8.62, 0.8], [7.86, 8.62, 0.85], 0.015, 0.015)); add('EG', chrome, beam([7.94, 8.62, 0.8], [7.94, 8.62, 0.85], 0.015, 0.015));
    blocker(6.785, 7.92, 8.545, 8.67, 0, 0.6);
    // Tür (weiß), 90° in den Raum geöffnet, Band an der östlichen Zarge
    B(white, 5.8, 7.595, 6.66, 7.635, 0.01, 1.99);
    for (const y of [7.58, 7.635]) B(chrome, 6.52, y, 6.64, y + 0.015, 1.04, 1.06);
    colliders.push({ ax: 5.8, ay: 7.615, bx: 6.66, by: 7.615, r: 0.03, z0: 0, z1: 2 });
  }

  // ---------- Zusammenführen ----------
  function merge(list) {
    let n = 0; const gs = list.map(g => { const h = g.index ? g.toNonIndexed() : g; n += h.attributes.position.count; return h; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of gs) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (!g.attributes.normal) g.computeVertexNormals();
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += c;
    }
    const m = new T.BufferGeometry();
    m.setAttribute('position', new T.BufferAttribute(pos, 3)); m.setAttribute('normal', new T.BufferAttribute(nor, 3)); m.setAttribute('uv', new T.BufferAttribute(uv, 2));
    m.computeBoundingSphere(); m.computeBoundingBox(); return m;
  }
  const groups = {};
  for (const key in bucket) {
    const [lvl, mat] = key.split('|');
    const mesh = new T.Mesh(merge(bucket[key]), M[mat]);
    const see = mat !== 'glass' && mat !== 'frost';
    mesh.castShadow = see; mesh.receiveShadow = true;
    if (mat === 'glass') mesh.renderOrder = 2;
    (groups[lvl] ||= new T.Group()).add(mesh);
  }
  const walkMesh = {};
  for (const lvl in walkG) { walkMesh[lvl] = new T.Mesh(merge(walkG[lvl]), M.slab); walkMesh[lvl].updateMatrixWorld(); }

  // ---------- Raumbeschriftungen ----------
  const labels = new T.Group();
  for (const r of H.rooms) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.roundRect ? g.roundRect(8, 8, 496, 144, 28) : g.rect(8, 8, 496, 144); g.fill();
    g.fillStyle = '#16181d'; g.textAlign = 'center'; g.font = '600 64px Barlow, system-ui, sans-serif'; g.fillText(r.n, 256, 80);
    g.fillStyle = '#5a5f66'; g.font = '500 40px Barlow, system-ui, sans-serif'; g.fillText(r.a ? r.a.toFixed(2).replace('.', ',') + ' m²' : '', 256, 130);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true }));
    let cx = 0, cy = 0; r.p.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r.p.length; cy /= r.p.length;
    sp.position.set(cx, H.FL[r.lvl] + 1.3, cy); sp.scale.set(2.5, 0.78, 1); sp.renderOrder = 10; sp.userData.lvl = r.lvl;
    labels.add(sp);
  }

  Object.assign(H, { groups, walkMesh, colliders, map, mapWin, labels, M });
}

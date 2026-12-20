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
      const door = o[4] === 'd' || o[4] === 'x' || o[4] === 'o';
      if (door) { solids.push([solidFrom, s0]); solidFrom = s1; }
      if (o[4] === 'w' || o[4] === 'f') mapWin[w.lvl]?.push([at(s0, 0), at(s1, 0)]);
      // Rahmen, Sprossen, Glas (Durchbruch 'o': nichts)
      if (o[4] === 'o') { /* offener Durchgang */ } else if (door) {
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

  // ---------- Detaillierte Einrichtung nach Fotos (EG) ----------
  const B = (m, x0, y0, x1, y1, z0, z1) => { const g = box(x0, y0, x1, y1, z0, z1); add('EG', m, g); return g; };
  const Cy = (m, x, y, z0, z1, r, seg = 14) => add('EG', m, cyl(x, y, z0, z1, r, seg));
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
  // Topfpflanze: Topf (Radius pr, Höhe ph) ab Höhe z, Blattwerk (Radius lr, Höhe lh)
  function plant(x, y, z, pr, ph, lr, lh, pot = 0xdcd6cc, leaf = 'leaves2') {
    const g = new T.CylinderGeometry(pr, pr * 0.8, ph, 14); g.translate(x, z + ph / 2, y); add('EG', colKey(pot), g);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x * 5 + y * 3, r = i ? lr * 0.4 : 0, s = i ? 0.7 : 1;
      const f = new T.IcosahedronGeometry(lr * s, 1); f.scale(1, lh / (2 * lr), 1);
      f.translate(x + Math.cos(a) * r, z + ph + lh * s * 0.5 + i * lh * 0.12, y + Math.sin(a) * r); add('EG', leaf, f);
    }
  }
  // Palme: Stamm und überhängende Wedel
  function palm(x, y, z, h) {
    Cy('trunk', x, y, z, z + h, 0.04, 8);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.3, c = Math.cos(a), s = Math.sin(a), l = 0.45 + (i % 3) * 0.08;
      add('EG', 'leaves', beam([x, y, z + h], [x + c * l * 0.6, y + s * l * 0.6, z + h + 0.28], 0.1, 0.012));
      add('EG', 'leaves', beam([x + c * l * 0.6, y + s * l * 0.6, z + h + 0.28], [x + c * l, y + s * l, z + h + 0.12], 0.09, 0.012));
    }
  }

  // ---------- Bad EG (nach Fotos): Raum x 5.785–8.545, y 6.41–8.67 ----------
  {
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

  // ---------- Küche EG (nach Fotos): x 5.41–8.545, y 0.285–3.545, offen zum Wohnen ----------
  {
    const front = colKey(0xc3c6c2), body = colKey(0xb4b7b3), light = colKey(0xd3d5d2), top = colKey(0xc9a77c);
    const plinth = colKey(0x7b7e7a), steel = colKey(0xb2b6b9), black = colKey(0x1c1d1f), dark = colKey(0x3a3d40), bar = colKey(0x9ea3a7);
    // Unterschränke an der Fensterwand (Nord), Fronten nach Süden, Griffleisten oben
    B(plinth, 8.0, 0.285, 8.545, 2.945, 0, 0.1);
    B(body, 7.965, 0.285, 8.545, 2.645, 0.1, 0.86);
    for (const [y0, y1, zs] of [[0.285, 0.885, [0.1, 0.86]], [0.885, 1.485, [0.1, 0.86]], [1.485, 2.085, [0.1, 0.86]], [2.085, 2.645, [0.1, 0.36, 0.61, 0.86]]]) {
      for (let i = 0; i < zs.length - 1; i++) {
        B(front, 7.95, y0 + 0.003, 7.965, y1 - 0.003, zs[i] + 0.003, zs[i + 1] - 0.003);
        B(bar, 7.94, y0 + 0.12, 7.95, y1 - 0.12, zs[i + 1] - 0.05, zs[i + 1] - 0.035);
      }
    }
    // Weinregal-Nische neben dem Hochschrank
    B(dark, 8.28, 2.645, 8.545, 2.945, 0.1, 0.86); B(body, 7.965, 2.645, 8.28, 2.665, 0.1, 0.86); B(body, 7.965, 2.925, 8.28, 2.945, 0.1, 0.86);
    for (const z of [0.35, 0.6]) B(body, 7.965, 2.665, 8.28, 2.925, z, z + 0.02);
    for (const [z, y] of [[0.18, 2.73], [0.18, 2.86], [0.43, 2.8]]) { const g = new T.CylinderGeometry(0.035, 0.035, 0.3, 10); g.rotateZ(Math.PI / 2); g.translate(8.13, z, y); add('EG', colKey(0x2f4a35), g); }
    B(top, 7.925, 0.285, 8.545, 2.945, 0.86, 0.9);                                      // Arbeitsplatte Holzdekor
    B(dark, 8.03, 1.29, 8.47, 1.79, 0.9, 0.904);                                        // Spüle unter dem Fenster
    Cy(black, 8.48, 1.54, 0.9, 1.17, 0.018); add('EG', black, beam([8.48, 1.54, 1.15], [8.3, 1.54, 1.15], 0.026, 0.026));
    B(top, 8.532, 0.285, 8.545, 0.91, 0.9, 1.45); B(top, 8.532, 0.91, 8.545, 2.17, 0.9, 0.985); B(top, 8.532, 2.17, 8.545, 2.945, 0.9, 1.45); // Rückwand
    B(body, 8.2, 2.2, 8.545, 2.945, 1.45, 2.15);                                        // Hängeschrank, zwei Klappen
    B(light, 8.185, 2.203, 8.2, 2.942, 1.453, 1.797); B(light, 8.185, 2.203, 8.2, 2.942, 1.803, 2.147);
    blocker(7.925, 0.285, 8.545, 2.945, 0, 0.9);
    // Hochschrank mit Backofen in der Ecke zur Diele
    B(plinth, 7.98, 2.945, 8.545, 3.545, 0, 0.1); B(body, 7.945, 2.945, 8.545, 3.545, 0.1, 2.15);
    for (const [z0, z1, m] of [[0.1, 0.48, front], [0.48, 0.86, front], [1.5, 1.82, light], [1.82, 2.15, light]]) {
      B(m, 7.93, 2.948, 7.945, 3.542, z0 + 0.003, z1 - 0.003);
      if (m === front) B(bar, 7.92, 3.06, 7.93, 3.43, z1 - 0.05, z1 - 0.035);
    }
    B(black, 7.93, 2.96, 7.945, 3.53, 0.88, 1.48); B(colKey(0x2c3034), 7.927, 3.03, 7.93, 3.46, 0.95, 1.3); B(steel, 7.91, 3.02, 7.925, 3.47, 1.36, 1.38);
    blocker(7.93, 2.945, 8.545, 3.545, 0, 2.15);
    // Westwand: grauer Hochschrank und freistehender Kühlschrank (Edelstahl)
    B(body, 6.06, 0.285, 6.66, 0.885, 0, 2.2);
    B(front, 6.063, 0.885, 6.657, 0.9, 0.06, 1.1); B(front, 6.063, 0.885, 6.657, 0.9, 1.11, 2.19);
    B(bar, 6.6, 0.9, 6.615, 0.92, 0.75, 1.45);
    B(colKey(0xe5602f), 6.2, 0.35, 6.45, 0.52, 2.2, 2.42);                             // Karton auf dem Schrank
    blocker(6.06, 0.285, 6.66, 0.9, 0, 2.2);
    B(dark, 6.7, 0.3, 7.58, 0.95, 0, 0.03); B(steel, 6.69, 0.285, 7.59, 0.98, 0.03, 1.85);
    const door = colKey(0xc5c9cc);
    B(door, 6.695, 0.98, 7.137, 1.0, 0.78, 1.84); B(door, 7.143, 0.98, 7.585, 1.0, 0.78, 1.84); B(door, 6.695, 0.98, 7.585, 1.0, 0.06, 0.77);
    B(dark, 7.105, 1.0, 7.12, 1.03, 1.0, 1.6); B(dark, 7.16, 1.0, 7.175, 1.03, 1.0, 1.6); B(dark, 6.85, 1.0, 7.43, 1.03, 0.66, 0.675);
    blocker(6.69, 0.285, 7.59, 1.0, 0, 1.85);
    Cy(colKey(0x55585b), 5.75, 0.55, 0, 0.3, 0.13);                                     // Mülleimer
    // Halbinsel am ehemaligen Wanddurchbruch: Kochfeld, Schubladen zum Wohnbereich
    B(plinth, 5.5, 1.95, 6.35, 3.545, 0, 0.1); B(body, 5.465, 1.95, 6.35, 3.545, 0.1, 0.86);
    for (const [y0, y1] of [[1.95, 2.48], [2.48, 3.01], [3.01, 3.545]]) for (const [z0, z1] of [[0.1, 0.48], [0.48, 0.86]]) {
      B(front, 5.45, y0 + 0.003, 5.465, y1 - 0.003, z0 + 0.003, z1 - 0.003);
      B(bar, 5.44, y0 + 0.1, 5.45, y1 - 0.1, z1 - 0.05, z1 - 0.035);
    }
    B(top, 5.42, 1.92, 6.38, 3.545, 0.86, 0.9);
    B(black, 5.78, 2.0, 6.3, 2.62, 0.9, 0.905);                                          // Induktionskochfeld
    for (const [x, y, r] of [[5.92, 2.15, 0.08], [5.92, 2.45, 0.09], [6.16, 2.15, 0.07], [6.16, 2.45, 0.1]]) Cy(colKey(0x34373a), x, y, 0.905, 0.906, r, 20);
    Cy(colKey(0xf3f2ee), 5.68, 3.3, 0.9, 0.98, 0.12, 18);                               // Obstschale
    for (const [dx, dy] of [[0, 0], [0.06, 0.05], [-0.06, 0.04], [0.02, -0.07]]) { const g = new T.SphereGeometry(0.042, 10, 8); g.translate(5.68 + dx, 1.0, 3.3 + dy); add('EG', colKey(0xf0892a), g); }
    B(colKey(0x2c4f8a), 5.5, 2.25, 5.72, 2.5, 0.9, 1.02);                                // Karton
    blocker(5.42, 1.92, 6.38, 3.545, 0, 0.9);
    // Wand zur Diele: Holzpaneel mit zwei Wandborden, Tablet, Gewürzregale, Schalter
    B(top, 5.45, 3.532, 6.02, 3.545, 0.9, 1.95);
    for (const z of [1.31, 1.64]) B(light, 5.45, 3.3, 6.05, 3.545, z, z + 0.03);
    const spice = [0xb3402e, 0xd8a43a, 0x6a7d3c, 0xe8e4da, 0x8a4f2c, 0x3d3f42, 0xc7362f, 0xece6d4];
    spice.forEach((c, i) => Cy(colKey(c), 5.5 + i * 0.068, 3.42, 1.34, 1.34 + 0.07 + (i % 3) * 0.025, 0.022, 10));
    plant(5.62, 3.42, 1.67, 0.06, 0.1, 0.1, 0.3, 0xb9bdc0, 'leaves'); plant(5.93, 3.42, 1.67, 0.07, 0.12, 0.12, 0.2, 0xc8a878, 'leaves2');
    B(black, 6.2, 3.535, 6.45, 3.545, 1.3, 1.47); B(colKey(0x6a86b0), 6.21, 3.533, 6.44, 3.535, 1.31, 1.46);
    for (const z of [1.38, 1.58]) {
      B(top, 6.6, 3.47, 6.88, 3.545, z, z + 0.015); B(top, 6.6, 3.465, 6.88, 3.475, z + 0.04, z + 0.055);
      for (let i = 0; i < 5; i++) Cy(colKey(spice[(i + 2) % 8]), 6.64 + i * 0.05, 3.505, z + 0.015, z + 0.085, 0.018, 8);
    }
    B(colKey(0xf4f4f2), 7.0, 3.537, 7.08, 3.545, 1.0, 1.16);
    // Deckenleuchte mit drei Spots, Weihnachtsstern im Fenster
    Cy(dark, 7.0, 1.9, 2.57, 2.61, 0.1, 16);
    for (const a of [0.4, 2.5, 4.6]) add('EG', black, beam([7.0 + Math.cos(a) * 0.07, 1.9 + Math.sin(a) * 0.07, 2.57], [7.0 + Math.cos(a) * 0.15, 1.9 + Math.sin(a) * 0.15, 2.47], 0.07, 0.07));
    { const red = colKey(0xd8283a), g = new T.OctahedronGeometry(0.13); g.translate(8.6, 1.72, 1.54); add('EG', red, g);
      const g2 = new T.OctahedronGeometry(0.13); g2.rotateY(Math.PI / 4); g2.rotateX(Math.PI / 4); g2.translate(8.6, 1.72, 1.54); add('EG', red, g2); }
  }

  // ---------- Wohnen: Vitrine an der Westwand neben dem Küchendurchbruch ----------
  {
    const f = colKey(0xe4e1d8), knob = colKey(0x2a2b2d);
    B(f, 4.1, 0.285, 5.1, 0.305, 0, 2.0); B(f, 4.1, 0.285, 4.14, 0.72, 0, 2.0); B(f, 5.06, 0.285, 5.1, 0.72, 0, 2.0);
    B(f, 4.08, 0.285, 5.12, 0.74, 1.97, 2.03); B(f, 4.14, 0.305, 5.06, 0.72, 0, 0.42);
    for (const z of [0.85, 1.3]) B(f, 4.14, 0.305, 5.06, 0.7, z, z + 0.02);
    for (const [x0, x1] of [[4.14, 4.6], [4.6, 5.06]]) {
      B(f, x0, 0.72, x1, 0.74, 0.03, 0.2); B(f, x0, 0.72, x1, 0.74, 0.22, 0.4);   // Schubladen
      B(knob, (x0 + x1) / 2 - 0.015, 0.74, (x0 + x1) / 2 + 0.015, 0.76, 0.1, 0.13); B(knob, (x0 + x1) / 2 - 0.015, 0.74, (x0 + x1) / 2 + 0.015, 0.76, 0.3, 0.33);
      B(f, x0, 0.72, x0 + 0.05, 0.74, 0.42, 1.97); B(f, x1 - 0.05, 0.72, x1, 0.74, 0.42, 1.97);
      B(f, x0, 0.72, x1, 0.74, 0.42, 0.47); B(f, x0, 0.72, x1, 0.74, 1.92, 1.97);
      B('glass', x0 + 0.05, 0.726, x1 - 0.05, 0.734, 0.47, 1.92);
    }
    B(knob, 4.57, 0.74, 4.59, 0.76, 1.1, 1.14); B(knob, 4.61, 0.74, 4.63, 0.76, 1.1, 1.14);
    blocker(4.1, 0.285, 5.1, 0.74, 0, 2.0);
  }

  // ---------- Schlafzimmer EG („Eltern“, laut Fotos als Arbeitszimmer genutzt): x 0.285–4.36, y 7.66–10.67 ----------
  {
    const white = colKey(0xf2f1ed), black = colKey(0x1d1e20), dark = colKey(0x3a3d40), chrome = colKey(0xc6ccd2), oak = colKey(0xc9a27a);
    // Fenster (Süd): Fensterbank, Heizkörper, graue Vorhänge an Stange
    B(colKey(0x9c9890), 0.19, 8.38, 0.33, 10.2, 0.84, 0.865);
    B(white, 0.3, 8.6, 0.37, 10.0, 0.15, 0.75);
    for (let y = 8.62; y < 9.99; y += 0.05) B(white, 0.37, y, 0.395, y + 0.025, 0.17, 0.73);
    for (const y of [8.65, 9.95]) Cy(chrome, 0.33, y, 0, 0.15, 0.012, 8);
    blocker(0.285, 8.6, 0.4, 10.0, 0.15, 0.75);
    add('EG', chrome, beam([0.36, 7.95, 2.48], [0.36, 10.6, 2.48], 0.022, 0.022));
    const curtain = colKey(0xa4a9ae);
    for (const y0 of [8.0, 10.13]) for (let k = 0; k < 6; k++) B(curtain, 0.32 + (k % 2) * 0.03, y0 + k * 0.07, 0.36 + (k % 2) * 0.03, y0 + (k + 1) * 0.07, 0.02, 2.46);
    plant(0.27, 9.75, 0.865, 0.09, 0.16, 0.2, 0.55, 0x2f3134, 'leaves');               // Pflanzen auf der Fensterbank
    plant(0.27, 10.05, 0.865, 0.07, 0.13, 0.12, 0.35, 0x2f3134, 'leaves2');
    plant(0.27, 8.72, 0.865, 0.09, 0.17, 0.13, 0.3, 0xf2efe8, 'leaves');
    // Ohrensessel (grau) in der Ecke am Fenster, Papierkorb
    const ch = colKey(0x5c6369), ch2 = colKey(0x666d73);
    for (const [x, y] of [[0.5, 7.85], [0.5, 8.5], [1.12, 7.85], [1.12, 8.5]]) Cy(colKey(0x4a3a2c), x, y, 0, 0.1, 0.025, 6);
    B(ch, 0.6, 7.86, 1.2, 8.5, 0.1, 0.42); B(ch2, 0.64, 7.92, 1.18, 8.44, 0.42, 0.5);
    B(ch, 0.42, 7.8, 0.64, 8.56, 0.1, 1.08);
    B(ch, 0.6, 7.8, 0.86, 7.9, 0.6, 1.02); B(ch, 0.6, 8.46, 0.86, 8.56, 0.6, 1.02);
    for (const y of [7.85, 8.51]) {
      B(ch, 0.62, y - 0.06, 1.2, y + 0.06, 0.1, 0.58);
      const g = new T.CylinderGeometry(0.075, 0.075, 0.58, 12); g.rotateZ(Math.PI / 2); g.translate(0.91, 0.6, y); add('EG', ch, g);
    }
    blocker(0.42, 7.78, 1.2, 8.58, 0, 1.08);
    Cy(colKey(0xe5dcc4), 0.55, 8.75, 0, 0.32, 0.12, 16);
    // Sideboard (weiß, dunkle Platte) an der Wand zum Wohnzimmer, Pflanzen darauf
    const sb = colKey(0xeceae4), sb2 = colKey(0xe2dfd7), knob = colKey(0x2a2b2d);
    B(sb, 1.42, 7.66, 3.18, 8.13, 0, 0.86); B(colKey(0x35383c), 1.4, 7.66, 3.2, 8.15, 0.86, 0.89);
    for (const [x0, x1] of [[1.42, 2.0], [2.6, 3.18]]) {
      B(sb, x0 + 0.005, 8.13, x1 - 0.005, 8.14, 0.08, 0.84); B(sb2, x0 + 0.07, 8.14, x1 - 0.07, 8.146, 0.15, 0.77);
      const kx = x0 < 2 ? x1 - 0.06 : x0 + 0.06; B(knob, kx - 0.012, 8.146, kx + 0.012, 8.17, 0.68, 0.705);
    }
    for (let i = 0; i < 4; i++) {
      const z0 = 0.08 + i * 0.19; B(sb2, 2.005, 8.13, 2.595, 8.142, z0 + 0.005, z0 + 0.185);
      B(knob, 2.288, 8.142, 2.312, 8.166, z0 + 0.085, z0 + 0.11);
    }
    blocker(1.4, 7.66, 3.2, 8.15, 0, 0.89);
    plant(1.72, 7.9, 0.89, 0.12, 0.2, 0.2, 0.5, 0xd8d2c8, 'leaves');
    plant(2.28, 7.9, 0.89, 0.12, 0.3, 0.16, 0.75, 0x9fa3a6, 'leaves');
    plant(2.82, 7.92, 0.89, 0.14, 0.22, 0.22, 0.55, 0xd6cfc2, 'leaves2'); Cy(colKey(0x8a6a48), 2.88, 7.86, 1.1, 1.75, 0.025, 8);
    B(white, 3.02, 7.95, 3.08, 7.97, 0.89, 0.95);
    // Tür offen an der Wand zum Wohnzimmer (Band an der westlichen Zarge), Lichtschalter neben der Tür
    const leaf = colKey(0xf4f3ef), groove = colKey(0xd6d5d0);
    B(leaf, 3.5, 7.775, 4.34, 7.815, 0.01, 1.99);
    for (const z of [0.42, 0.79, 1.23, 1.65]) B(groove, 3.52, 7.815, 4.32, 7.8165, z, z + 0.006);
    for (const [y0, y1] of [[7.815, 7.835], [7.755, 7.775]]) { B(chrome, 3.56, y0, 3.6, y1, 0.98, 1.08); B(chrome, 3.58, y0, 3.72, y1, 1.045, 1.06); }
    colliders.push({ ax: 3.5, ay: 7.795, bx: 4.36, by: 7.795, r: 0.03, z0: 0, z1: 2 });
    B(white, 4.345, 8.7, 4.36, 8.78, 0.92, 1.15);
    // Pflanzen an der Türwand, Kinder-Spielbrett, Regal in der Ecke
    plant(4.1, 9.35, 0, 0.16, 0.3, 0.22, 0.5, 0x8c7f6e, 'leaves'); Cy('trunk', 4.1, 9.35, 0.3, 0.75, 0.02, 6);
    Cy(colKey(0xf0eee8), 4.05, 9.88, 0, 0.33, 0.18, 16); palm(4.05, 9.88, 0.33, 0.35);
    colliders.push({ ax: 4.1, ay: 9.35, bx: 4.05, by: 9.88, r: 0.2, z0: 0, z1: 1.2 });
    add('EG', colKey(0x6fa7d8), beam([4.22, 10.32, 0], [4.32, 10.32, 0.62], 0.36, 0.02));
    for (const [x0, x1] of [[3.3, 3.33], [4.07, 4.1]]) B(white, x0, 10.33, x1, 10.67, 0, 1.95);
    B(white, 3.3, 10.65, 4.1, 10.67, 0, 1.95);
    for (const z of [0, 0.4, 0.78, 1.16, 1.54, 1.92]) B(white, 3.33, 10.33, 4.07, 10.65, z, z + 0.025);
    [[3.36, 0.025, 0x3f6e8c, 0.3], [3.62, 0.425, 0x8b6a4a, 0.22], [3.4, 0.805, 0x5e9c6a, 0.28], [3.7, 1.185, 0xd9c08a, 0.2], [3.38, 1.565, 0xe8e4da, 0.25]].forEach(([x, z, c, h]) => B(colKey(c), x, 10.38, x + 0.3, 10.62, z, z + h));
    blocker(3.3, 10.33, 4.1, 10.67, 0, 1.95);
    // Elektrischer Schreibtisch (weiß) an der Ostwand mit Monitor, Lautsprecher, PC
    B(white, 0.85, 9.9, 2.55, 10.66, 0.72, 0.745);
    for (const x of [0.92, 2.4]) { B(white, x, 10.24, x + 0.08, 10.32, 0.04, 0.72); B(white, x, 9.95, x + 0.08, 10.62, 0, 0.04); B(white, x, 9.95, x + 0.08, 10.62, 0.68, 0.72); }
    B(white, 1.0, 10.25, 2.4, 10.31, 0.66, 0.7);
    B(black, 1.32, 10.44, 2.12, 10.48, 0.86, 1.22); B(colKey(0x2a3648), 1.335, 10.437, 2.105, 10.44, 0.875, 1.205);
    B(dark, 1.69, 10.48, 1.75, 10.53, 0.745, 0.95); B(dark, 1.6, 10.38, 1.84, 10.58, 0.745, 0.755);
    B(black, 1.1, 10.42, 1.27, 10.62, 0.745, 0.97);
    B(colKey(0x2b2d31), 1.45, 10.05, 1.9, 10.2, 0.745, 0.765); B(black, 1.22, 10.1, 1.28, 10.18, 0.745, 0.775);
    B(black, 2.2, 9.95, 2.52, 10.28, 0.745, 1.0); B(colKey(0x8f9396), 2.15, 10.35, 2.5, 10.62, 0.745, 0.98);
    B(black, 1.7, 9.92, 2.15, 10.22, 0.745, 0.8); B(white, 1.75, 9.95, 2.1, 10.18, 0.8, 0.803);
    Cy('glass', 1.55, 10.0, 0.745, 1.05, 0.035, 10);
    blocker(0.85, 9.9, 2.55, 10.66, 0, 0.75);
    // Bürostuhl (schwarz, Netzrücken mit Kopfstütze)
    const cx = 1.65, cy = 9.4;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 + 0.3, ex = cx + Math.cos(a) * 0.3, ey = cy + Math.sin(a) * 0.3;
      add('EG', chrome, beam([cx, cy, 0.09], [ex, ey, 0.07], 0.045, 0.03)); Cy(black, ex, ey, 0, 0.06, 0.03, 8);
    }
    Cy(black, cx, cy, 0.09, 0.42, 0.028, 10);
    B(black, cx - 0.25, cy - 0.22, cx + 0.25, cy + 0.25, 0.42, 0.5);
    B(dark, cx - 0.025, cy - 0.3, cx + 0.025, cy - 0.24, 0.42, 0.56);
    B(black, cx - 0.23, cy - 0.3, cx + 0.23, cy - 0.25, 0.55, 1.15);
    B(dark, cx - 0.02, cy - 0.31, cx + 0.02, cy - 0.28, 1.15, 1.22); B(black, cx - 0.14, cy - 0.32, cx + 0.14, cy - 0.27, 1.22, 1.38);
    for (const s of [-1, 1]) { B(black, cx + s * 0.25 - 0.02, cy - 0.05, cx + s * 0.25 + 0.02, cy, 0.5, 0.62); B(black, cx + s * 0.25 - 0.025, cy - 0.15, cx + s * 0.25 + 0.025, cy + 0.15, 0.62, 0.65); }
    colliders.push({ ax: cx, ay: cy, bx: cx, by: cy, r: 0.3, z0: 0, z1: 1.4 });
    // Pflanzenleiter in der Ecke Fenster/Ostwand
    for (const [x, y] of [[0.42, 10.32], [0.78, 10.32], [0.42, 10.62], [0.78, 10.62]]) B(oak, x, y, x + 0.025, y + 0.025, 0, 1.0);
    for (const z of [0.25, 0.55, 0.85]) B(oak, 0.42, 10.32, 0.805, 10.645, z, z + 0.02);
    plant(0.6, 10.48, 0.87, 0.09, 0.14, 0.18, 0.4, 0xd8d2c8); plant(0.6, 10.48, 0.57, 0.08, 0.12, 0.14, 0.22, 0x9fa3a6, 'leaves');
    blocker(0.42, 10.32, 0.805, 10.645, 0, 1.0);
    // Stehleuchte (Deckenfluter) links vom Schreibtisch
    Cy(black, 2.82, 10.4, 0, 0.03, 0.16, 18); Cy(black, 2.82, 10.4, 0.03, 1.75, 0.012, 8);
    { const g = new T.CylinderGeometry(0.2, 0.06, 0.15, 20); g.translate(2.82, 1.82, 10.4); add('EG', colKey(0xf3f0e6), g); }
    colliders.push({ ax: 2.82, ay: 10.4, bx: 2.82, by: 10.4, r: 0.12, z0: 0, z1: 1.9 });
    // Bilderleiste mit Pflanzen über dem Schreibtisch
    B(oak, 1.45, 10.56, 2.45, 10.67, 1.52, 1.545); B(oak, 1.45, 10.555, 2.45, 10.565, 1.545, 1.57);
    Cy(colKey(0x8d9092), 1.55, 10.61, 1.545, 1.62, 0.04, 10); Cy('leaves', 1.55, 10.61, 1.62, 1.82, 0.028, 8);
    B(colKey(0xeeeeec), 1.72, 10.59, 1.78, 10.64, 1.545, 1.66);
    plant(1.95, 10.61, 1.545, 0.045, 0.08, 0.08, 0.16, 0xb9bdc0, 'leaves2'); plant(2.35, 10.61, 1.545, 0.04, 0.07, 0.08, 0.16, 0xd7c9b0, 'leaves');
    // Deckenstrahler: Holzleiste mit drei schwarzen Spots
    B(oak, 1.86, 9.35, 1.94, 10.05, 2.575, 2.61);
    for (const [y, dx] of [[9.42, -0.06], [9.7, 0.07], [9.98, -0.04]]) add('EG', black, beam([1.9, y, 2.575], [1.9 + dx, y + 0.02, 2.47], 0.075, 0.075));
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

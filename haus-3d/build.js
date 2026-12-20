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
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; t.encoding = T.sRGBEncoding;
    return t;
  }
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wood = tex(1024, (g, s) => {         // Eichendielen 20 cm breit, 1,6 m Textur (1,56 mm je Pixel)
    const n = 8, w = s / n;
    for (let i = 0; i < n; i++) {
      let y = -rnd() * s * 0.8;
      while (y < s) {
        const len = s * (0.55 + rnd() * 0.45), h = 31 + rnd() * 3, sat = 40 + rnd() * 7, l = 60 + rnd() * 7;
        g.fillStyle = `hsl(${h},${sat}%,${l}%)`; g.fillRect(i * w, y, w, len);
        for (let k = 0; k < 26; k++) {                 // Maserung: feine, leicht gewellte Längslinien
          const x0 = i * w + rnd() * w, a = 1 + rnd() * 3, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
          g.strokeStyle = `hsla(${h - 4},${sat + 10}%,${l - 14 - rnd() * 14}%,${0.12 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 1.6;
          g.beginPath(); for (let t = 0; t <= len; t += 12) { const x = x0 + Math.sin(t * f + ph) * a; t ? g.lineTo(x, y + t) : g.moveTo(x, y + t); } g.stroke();
        }
        if (rnd() < 0.35) { const kx = i * w + w * (0.2 + rnd() * 0.6), ky = y + rnd() * len; g.fillStyle = `hsla(${h - 6},50%,${l - 28}%,.55)`; g.beginPath(); g.ellipse(kx, ky, 2 + rnd() * 3, 5 + rnd() * 6, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(60,38,18,.55)'; g.fillRect(i * w, y, w, 2);   // Stirnfuge
        y += len;
      }
      g.fillStyle = 'rgba(60,38,18,.5)'; g.fillRect(i * w, 0, 2, s);       // Längsfuge
      const gr = g.createLinearGradient(i * w, 0, i * w + w, 0); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.05)');
      g.fillStyle = gr; g.fillRect(i * w, 0, w, s);
    }
  }, 1 / 1.6);
  // n x n Fliesen je Textur: Fuge, leichte Fase (oben/links hell, unten/rechts dunkel), Sprenkel
  const tiles = (n, hue, sat, l0, dl, grout, gp = 3) => (g, s) => {
    g.fillStyle = grout; g.fillRect(0, 0, s, s); const w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = i * w + gp / 2, y = j * w + gp / 2, q = w - gp, l = l0 + rnd() * dl;
      g.fillStyle = `hsl(${hue},${sat}%,${l}%)`; g.fillRect(x, y, q, q);
      for (let k = 0; k < 140; k++) { g.fillStyle = `hsla(${hue},${sat}%,${l + (rnd() - 0.5) * 8}%,.35)`; g.fillRect(x + rnd() * q, y + rnd() * q, 1 + rnd() * 3, 1 + rnd() * 3); }
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, y, q, 2); g.fillRect(x, y, 2, q);
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + q - 2, q, 2); g.fillRect(x + q - 2, y, 2, q);
    }
  };
  const tile = tex(512, tiles(2, 180, 4, 89, 3, '#c9cccc'), 1 / 0.6);   // 30er Fliesen (Textur = 0,6 m)
  const stone = tex(256, (g, s) => {         // 60er Naturstein (Textur = 1,2 m)
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(35,7%,${58 + rnd() * 8}%)`; g.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4); }
  }, 1 / 1.2);
  const concrete = tex(256, (g, s) => {
    g.fillStyle = '#b4b1ab'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},.04)`; g.fillRect(rnd() * s, rnd() * s, 3, 3); }
  }, 1 / 2);
  const grass = tex(512, (g, s) => {
    g.fillStyle = '#5f8040'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) { g.fillStyle = `hsla(${78 + rnd() * 20},35%,${28 + rnd() * 14}%,.25)`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 20 + rnd() * 60, 0, 7); g.fill(); }
    for (let i = 0; i < 16000; i++) { g.fillStyle = `hsla(${72 + rnd() * 34},${35 + rnd() * 20}%,${24 + rnd() * 30}%,.55)`; const x = rnd() * s, y = rnd() * s; g.fillRect(x, y, 1, 3 + rnd() * 4); }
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
  const tileGrey = tex(512, tiles(2, 200, 3, 58, 6, '#6f7274'), 1 / 0.8);  // 40er Bodenfliesen grau (Textur = 0,8 m)
  const wtile = tex(512, tiles(2, 60, 8, 93, 3, '#bfc3c3', 4), 1);       // Wandfliesen weiß 25 x 33 cm (Textur = 0,5 x 0,66 m, UV in Weltkoordinaten)
  const tileBlue = tex(512, tiles(2, 214, 24, 54, 7, '#aab4bf'), 1 / 0.6);    // 30er Bodenfliesen blaugrau (Bad DG)
  const tileBeige = tex(512, tiles(2, 38, 32, 74, 6, '#bfb299'), 1 / 0.66);   // 33er Bodenfliesen beige (Flur DG)
  const wtile30 = tex(512, tiles(2, 60, 6, 93, 2, '#c3c6c6', 4), 1);         // Wandfliesen weiß 30 x 30 (UV in Weltkoordinaten, 0,6 m)
  const foliage = tex(256, (g, s) => {                                        // Blattwerk: viele kleine Blätter, hell/dunkel
    g.fillStyle = '#7f8f72'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = `hsl(${80 + rnd() * 30},${30 + rnd() * 25}%,${35 + v * 50}%)`;
      g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 2 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); }
  }, 3);
  const plaster = tex(512, (g, s) => {                                        // Putz/Raufaser: sehr feines Rauschen (Textur = 1,2 m)
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) { const v = 228 + rnd() * 27 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  }, 1 / 1.2);
  const fish = tex(256, (g, s) => {                                     // Bordüre mit Fischen (UV: 0,6 m x 0,08 m, daher Pixel 2,3 mm breit, 0,3 mm hoch)
    g.fillStyle = '#2f7896'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#a9cfd9'; g.fillRect(0, 0, s, 22); g.fillRect(0, s - 22, s, 22);
    const col = ['#f2c14e', '#e9e4d6', '#e88a4a', '#9fd3c7', '#f2c14e'];
    for (let k = 0; k < 5; k++) { const x = 30 + k * 50, y = s * (0.47 + 0.08 * (k % 2 ? 1 : -1)); g.fillStyle = col[k];
      g.beginPath(); g.ellipse(x, y, 14, 58, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x - 24, y - 52); g.lineTo(x - 24, y + 52); g.fill(); }
  }, 1);
  const stripe = tex(256, (g, s) => {                                   // Streifentapete weiß/hellgrau (UV: 0,5 m quer)
    g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#d9d8d4'; g.fillRect(s * 0.5, 0, s * 0.42, s);
    g.fillStyle = '#e6e5e1'; g.fillRect(s * 0.18, 0, s * 0.05, s); g.fillRect(s * 0.94, 0, s * 0.03, s);
  }, 1);

  // Physikalisch basierte Materialien (Rauheit r, Metall m); Farben in sRGB angegeben, intern linear
  const std = (o, r = 0.8, m = 0, x = {}) => {
    const mat = new T.MeshStandardMaterial({ roughness: r, metalness: m, ...o, ...x });
    if (o.color !== undefined) mat.color.convertSRGBToLinear();
    return mat;
  };
  const bump = (t, sc) => ({ bumpMap: t, bumpScale: sc });
  const M = {
    facade: std({ color: 0xf0ece4, map: plaster }, 0.95, 0, bump(plaster, 0.004)), wall: std({ color: 0xf6f4ef, map: plaster }, 0.93, 0, bump(plaster, 0.0015)),
    kg: std({ color: 0xcfccc5, map: plaster }, 0.95, 0, bump(plaster, 0.003)),
    slab: std({ color: 0xf3f1ec, map: plaster }, 0.93, 0, bump(plaster, 0.0012)), plinth: std({ color: 0x8e8b85 }, 0.9),
    wood: std({ map: wood }, 0.42, 0, bump(wood, 0.0035)), tile: std({ map: tile }, 0.22, 0, bump(tile, 0.004)),
    stone: std({ map: stone }, 0.45), concrete: std({ map: concrete }, 0.9),
    roof: std({ map: roofTex }, 0.62, 0, bump(roofTex, 0.02)), timber: std({ color: 0x6e4a33 }, 0.75), frame: std({ color: 0xfbfbfa }, 0.35),
    glass: std({ color: 0xc4dbe4, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide }, 0.03, 0, { envMapIntensity: 2.2 }),
    frost: std({ color: 0xeef3f4, transparent: true, opacity: 0.86, side: T.DoubleSide }, 0.5),
    rail: std({ color: 0x4d535a }, 0.5, 0.3),
    grass: std({ map: grass }, 1.0), paving: std({ map: paving }, 0.85), metal: std({ color: 0x8d949b }, 0.35, 0.85),
    trunk: std({ color: 0x6b4f3a }, 0.95), leaves: std({ color: 0x4f7a3f, map: foliage }, 0.85, 0, bump(foliage, 0.003)), leaves2: std({ color: 0x6a8f45, map: foliage }, 0.85, 0, bump(foliage, 0.003)),
    leaves3: std({ color: 0x3f6534, map: foliage }, 0.9, 0, bump(foliage, 0.003)),
    hatch: std({ color: 0xd8d4cc }, 0.8), tileGrey: std({ map: tileGrey }, 0.3, 0, bump(tileGrey, 0.004)), wtile: std({ map: wtile }, 0.18, 0, bump(wtile, 0.003)),
    tileBlue: std({ map: tileBlue }, 0.3, 0, bump(tileBlue, 0.004)), tileBeige: std({ map: tileBeige }, 0.28, 0, bump(tileBeige, 0.004)),
    wtile30: std({ map: wtile30 }, 0.18, 0, bump(wtile30, 0.003)), fish: std({ map: fish }, 0.25), stripe: std({ map: stripe }, 0.85),
    tread: std({ color: 0xd6a26a }, 0.45), pad: std({ color: 0x4e3f35 }, 0.9), railW: std({ color: 0xeeede8 }, 0.35, 0.1), hand: std({ color: 0xc98f55 }, 0.4), beech: std({ color: 0xcb935c }, 0.5),
  };
  // Außenmaterialien (bekommen im Rundgang das volle Himmelslicht, Innenräume etwas weniger)
  for (const k of ['plinth', 'roof', 'timber', 'grass', 'paving', 'metal', 'trunk', 'leaves', 'leaves2', 'leaves3', 'rail', 'stone', 'glass']) M[k].userData.ext = true;
  // Sonderfälle der Einzelfarben: Chrom/Metall, Bildschirme, Spiegel, Keramik
  const GLOSS = {
    0xc6ccd2: [0.16, 1], 0xbfc3c6: [0.2, 1], 0xb9bec4: [0.25, 0.9], 0x8d949b: [0.3, 0.85], 0x9aa3a8: [0.35, 0.7],
    0x223344: [0.12, 0], 0x2c3a4a: [0.12, 0], 0x1e1f22: [0.35, 0], 0x1d1e20: [0.4, 0],
    0xaebfc8: [0.05, 0.9], 0xb9c7ce: [0.05, 0.9], 0xdde5e8: [0.15, 0.3],
    0xfbfbfa: [0.18, 0], 0xeef1f2: [0.12, 0], 0xdfe4e6: [0.12, 0], 0xe8ecee: [0.12, 0], 0xf4f4f2: [0.2, 0],
  };
  const colKey = (hex) => { const k = 'c' + hex.toString(16); if (!M[k]) { const [r, m] = GLOSS[hex] || [0.72, 0]; M[k] = std({ color: hex }, r, m); } return k; };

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
  // Rohr zwischen zwei Punkten (Grundriss x,y + Höhe z)
  const Y1 = new T.Vector3(0, 1, 0);
  function tube(p, q, r, seg = 10) {
    const a = new T.Vector3(p[0], p[2], p[1]), b = new T.Vector3(q[0], q[2], q[1]);
    const d = b.clone().sub(a), len = d.length();
    const g = new T.CylinderGeometry(r, r, len, seg);
    const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(Y1, d.normalize()));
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
        const d = t / 2 + 0.015, fm = w.lvl === 'DG' && o[4] === 'd' ? 'beech' : 'frame'; // DG laut Fotos: Buchenzargen
        wb(s0, s0 + 0.05, zb, zt, -d, d, fm); wb(s1 - 0.05, s1, zb, zt, -d, d, fm); wb(s0, s1, zt - 0.05, zt, -d, d, fm);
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

  // ---------- Treppen (laut Foto: offene Buchenstufen, dunkle Trittauflagen, weiße Wangen und Stäbe, Buchenhandlauf) ----------
  for (const st of H.stairs) {
    const L = st.lvl;
    for (const s of st.steps) {
      const g = slab(s.p, s.z - 0.045, s.z); add(L, 'tread', g); walk(L, g);
      if (st.pads) { // Trittauflage: Stufenfläche zur Mitte hin auf 80 % verkleinert
        const cx = s.p.reduce((a, q) => a + q[0], 0) / s.p.length, cy = s.p.reduce((a, q) => a + q[1], 0) / s.p.length;
        add(L, 'pad', slab(s.p.map(q => [cx + (q[0] - cx) * 0.8, cy + (q[1] - cy) * 0.8]), s.z, s.z + 0.008));
      }
    }
    // Zickzack-Wangen unter dem geraden Lauf (steigt nach -x), Unterkante parallel zur Steigung
    const run = st.steps.slice(-st.run.n), D = 0.22, n = run.length;
    const xs = run.map(s => [Math.min(...s.p.map(q => q[0])), Math.max(...s.p.map(q => q[0]))]);
    const rise = run[1].z - run[0].z, pts = [];
    run.forEach((s, i) => pts.push([xs[i][1], s.z - 0.045], [xs[i][0], s.z - 0.045]));
    pts.push([xs[n - 1][0], run[n - 1].z - 0.045 - D], [xs[0][1], run[0].z - 0.045 - rise - D]);
    for (const y of st.run.ys) {
      const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
      const g = new T.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false }); g.translate(0, 0, y - 0.0075); add(L, 'railW', g);
    }
  }
  // Geländer der Geschosstreppe: Antrittspfosten, Eckpfosten an den Wendelstufen, Buchenhandlauf, Stäbe parallel zur Steigung
  {
    const yR = 5.31, zN = (x) => 1.33 + (7.48 - x) * 0.19 / 0.26;          // Vorderkanten des geraden Laufs
    const zT = (x) => (7 + Math.min(7, Math.floor((7.48 - x) / 0.26))) * 0.19; // Stufenoberkante an Stelle x
    const post = (x, y, z0, z1) => add('EG', 'railW', cyl(x, y, z0, z1, 0.022, 10));
    post(7.48, 4.84, 0, 1.18); post(7.48, yR, 0, zN(7.48) + 0.95);
    add('EG', 'hand', tube([7.48, 4.84, 1.12], [7.48, yR - 0.03, 1.36], 0.025));
    for (let k = 1; k <= 4; k++) add('EG', 'railW', tube([7.48, 4.84, 1.12 - 0.19 * k], [7.48, yR, 1.36 - 0.19 * k], 0.008, 6));
    add('EG', 'hand', tube([7.48, yR, zN(7.48) + 0.9], [5.42, yR, zN(5.42) + 0.9], 0.025));
    for (const x of [6.72, 5.96]) post(x, yR, zT(x), zN(x) + 0.88);
    for (let k = 1; k <= 5; k++) add('EG', 'railW', tube([7.48, yR, zN(7.48) + 0.9 - 0.15 * k], [5.96, yR, zN(5.96) + 0.9 - 0.15 * k], 0.008, 6));
    colliders.push({ ax: 7.48, ay: 4.84, bx: 7.48, by: yR, r: 0.04, z0: -0.1, z1: 1.4 });
    colliders.push({ ax: 7.48, ay: yR, bx: 5.67, by: yR, r: 0.04, z0: 1.05, z1: 3.8 });
  }
  // Geländer (auch Kollision); innen wie die Treppe: weiße Pfosten und Stäbe, Buchenhandlauf
  for (const [x0, y0, x1, y1, zb, h, lvl] of H.rails) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (lvl === 'AU') {
      add('AU', 'rail', beam([x0, y0, zb + h], [x1, y1, zb + h], 0.05, 0.05));
      const n = Math.max(2, Math.round(len / 0.13));
      for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; add('AU', 'rail', beam([x, y, zb], [x, y, zb + h], i % 8 ? 0.02 : 0.045, i % 8 ? 0.02 : 0.045)); }
    } else {
      const n = Math.max(1, Math.round(len / 1.0));
      for (let i = 0; i <= n; i++) { const f = i / n; add(lvl, 'railW', cyl(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, zb, zb + h - 0.02, 0.022, 10)); }
      for (let k = 1; k <= 6; k++) add(lvl, 'railW', tube([x0, y0, zb + h - 0.135 * k], [x1, y1, zb + h - 0.135 * k], 0.008, 6));
      add(lvl, 'hand', tube([x0, y0, zb + h], [x1, y1, zb + h], 0.025));
    }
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
  const nz = (x, y, z) => Math.sin(x * 2.1 + Math.sin(y * 1.7)) * Math.cos(z * 1.9 + x * 0.6) + 0.5 * Math.sin(y * 3.3 + z * 2.7); // glatte Pseudo-Störung
  for (const [x, y, s] of trees) {
    const z = gh(x), top = z + 2.6 * s;
    { const g = new T.CylinderGeometry(0.09 * s, 0.17 * s, 2.6 * s + 0.2, 10); g.translate(x, z - 0.1 + 1.3 * s + 0.1, y); add('AU', 'trunk', g); }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + x; add('AU', 'trunk', tube([x, y, top - 0.6 * s], [x + Math.cos(a) * 0.9 * s, y + Math.sin(a) * 0.9 * s, top + 0.7 * s], 0.05 * s, 6)); }
    for (let k = 0; k < 16; k++) {
      const a = k * 2.399 + x * 0.7, r = (0.15 + 0.85 * ((k * 0.618) % 1)) * 1.1 * s, h = top + 1.0 * s + ((k * 0.381) % 1 - 0.45) * 1.7 * s;
      const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r, rad = (0.7 + 0.3 * ((k * 0.73) % 1)) * 1.2 * s;
      const g = new T.SphereGeometry(rad, 14, 10), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), f = 1 + 0.18 * nz(vx * 2 / s + cx, vy * 2 / s + h, vz * 2 / s + cy); p.setXYZ(i, vx * f, vy * f * 0.85, vz * f); }
      g.computeVertexNormals(); g.translate(cx, h, cy);
      add('AU', ['leaves', 'leaves2', 'leaves3'][(((k + Math.round(x)) % 3) + 3) % 3], g);
    }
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
  // Ebene und Fußbodenhöhe der folgenden Helfer (z-Angaben über Fußboden der Ebene LV)
  let LV = 'EG', ZO = 0;
  const B = (m, x0, y0, x1, y1, z0, z1) => { const g = box(x0, y0, x1, y1, z0 + ZO, z1 + ZO); add(LV, m, g); return g; };
  const Cy = (m, x, y, z0, z1, r, seg = 14) => add(LV, m, cyl(x, y, z0 + ZO, z1 + ZO, r, seg));
  const Bm = (m, p, q, w, h) => add(LV, m, beam([p[0], p[1], p[2] + ZO], [q[0], q[1], q[2] + ZO], w, h));
  const Tb = (m, p, q, r, seg = 8) => add(LV, m, tube([p[0], p[1], p[2] + ZO], [q[0], q[1], q[2] + ZO], r, seg));
  const BL = (x0, y0, x1, y1, z0, z1) => blocker(x0, y0, x1, y1, z0 + ZO, z1 + ZO);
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
    z += ZO; const g = new T.CylinderGeometry(pr, pr * 0.8, ph, 14); g.translate(x, z + ph / 2, y); add(LV, colKey(pot), g);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x * 5 + y * 3, r = i ? lr * 0.4 : 0, s = i ? 0.7 : 1;
      const f = new T.IcosahedronGeometry(lr * s, 1); f.scale(1, lh / (2 * lr), 1);
      f.translate(x + Math.cos(a) * r, z + ph + lh * s * 0.5 + i * lh * 0.12, y + Math.sin(a) * r); add(LV, leaf, f);
    }
  }
  // Palme: Stamm und überhängende Wedel
  function palm(x, y, z, h) {
    Cy('trunk', x, y, z, z + h, 0.04, 8);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.3, c = Math.cos(a), s = Math.sin(a), l = 0.45 + (i % 3) * 0.08;
      Bm('leaves', [x, y, z + h], [x + c * l * 0.6, y + s * l * 0.6, z + h + 0.28], 0.1, 0.012);
      Bm('leaves', [x + c * l * 0.6, y + s * l * 0.6, z + h + 0.28], [x + c * l, y + s * l, z + h + 0.12], 0.09, 0.012);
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

  // ---------- Diele EG (nach Foto): Garderobe an der Wand zum Wohnzimmer ----------
  {
    const white = colKey(0xf1f0ec), groove = colKey(0xd9d8d2), knob = colKey(0x8d949b);
    B(white, 4.535, 4.5, 4.95, 5.1, 0, 2.05); BL(4.535, 4.5, 4.95, 5.1, 0, 2.05);          // Garderobenschrank, 2 Türen
    B(groove, 4.95, 4.797, 4.953, 4.803, 0.03, 2.02);
    for (const [y0, y1] of [[4.52, 4.78], [4.82, 5.08]]) { for (const z of [0.12, 1.08]) B(groove, 4.95, y0 + 0.05, 4.953, y1 - 0.05, z, z + 0.006); B(knob, 4.95, y0 < 4.6 ? y1 - 0.05 : y0 + 0.03, 4.97, y0 < 4.6 ? y1 - 0.03 : y0 + 0.05, 1.0, 1.12); }
    B(white, 4.535, 5.15, 4.85, 5.95, 1.75, 1.775); B(colKey(0xc9a47a), 4.535, 5.15, 4.56, 5.95, 1.58, 1.66); // Hutablage, Hakenleiste
    [[5.24, 0x2f3236], [5.42, 0x5b4a3c], [5.62, 0x2b3a4f], [5.82, 0x3a3d40]].forEach(([y, c]) => { B(colKey(c), 4.56, y - 0.08, 4.78, y + 0.08, 0.95, 1.6); });
    B(white, 4.535, 5.2, 4.93, 5.95, 0.4, 0.44); for (const y of [5.22, 5.93]) B(white, 4.55, y - 0.02, 4.91, y + 0.02, 0, 0.4); // Bank
    BL(4.535, 5.2, 4.93, 5.95, 0, 1.6);
    [[5.3, 0x1e1f22], [5.5, 0xe9e6df], [5.72, 0x6b4f3a]].forEach(([y, c]) => { B(colKey(c), 4.6, y - 0.05, 4.86, y + 0.05, 0, 0.1); });
  }

  // ---------- Wandbeläge (Farbe, Tapete, Fliesen) als dünne Schicht vor einer Wandseite ----------
  // a,b: Wandfläche im Grundriss, c: Punkt im Raum (Seite); z über Fußboden (z1 null = bis Decke/Schräge);
  // holes [u0,u1,zb,zt]: u entlang der Hauptachse der Wand (wie bei den Öffnungen); zb = 0 schneidet unten ein
  function skin(lvl, a, b, c, mat, { z0 = 0, z1 = null, holes = [], uv = null, off = 0.002, d = 0.004 } = {}) {
    let [ax, ay] = a, [bx, by] = b;
    const len = Math.hypot(bx - ax, by - ay);
    let dx = (bx - ax) / len, dy = (by - ay) / len;
    if ((c[0] - ax) * -dy + (c[1] - ay) * dx < 0) { [ax, ay, bx, by] = [bx, by, ax, ay]; dx = -dx; dy = -dy; }
    const fl = H.FL[lvl], useX = Math.abs(dx) >= Math.abs(dy);
    const top = (s) => Math.min(z1 ?? 99, H.roofIn(ax + dx * s) - fl, H.CEIL[lvl] - fl) - 0.002;
    const sOf = (u) => useX ? (u - ax) / dx : (u - ay) / dy;
    const hs = holes.map(([u0, u1, zb, zt]) => { const s0 = sOf(u0), s1 = sOf(u1); return [Math.min(s0, s1), Math.max(s0, s1), Math.max(zb, z0), zt]; });
    const sh = new T.Shape(); sh.moveTo(0, z0);
    for (const [s0, s1, zb, zt] of hs.filter(h => h[2] <= z0 + 0.01).sort((p, q) => p[0] - q[0])) { sh.lineTo(s0, z0); sh.lineTo(s0, zt); sh.lineTo(s1, zt); sh.lineTo(s1, z0); }
    sh.lineTo(len, z0);
    const ss = [len, ...(Math.abs(dx) > 1e-6 ? breaks.map(x => (x - ax) / dx) : []).filter(s => s > 0.001 && s < len - 0.001).sort((p, q) => q - p), 0];
    ss.forEach(s => sh.lineTo(s, top(s)));
    for (const [s0, s1, zb, zt] of hs.filter(h => h[2] > z0 + 0.01)) { const p = new T.Path(); p.moveTo(s0, zb); p.lineTo(s0, zt); p.lineTo(s1, zt); p.lineTo(s1, zb); p.lineTo(s0, zb); sh.holes.push(p); }
    const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
    const e1 = new T.Vector3(dx, 0, dy), e2 = new T.Vector3(0, 1, 0), e3 = new T.Vector3(-dy, 0, dx);
    g.applyMatrix4(new T.Matrix4().makeBasis(e1, e2, e3).setPosition(ax + e3.x * off, fl, ay + e3.z * off));
    if (uv) uv(g); add(lvl, mat, g); return g;
  }
  const stripeUV = (g) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 0.5, p.getY(i)); return g; };
  // Belag unter einer Dachschräge (side 0 = Süd/x klein, 1 = Nord), y0..y1
  function slopeSkin(side, y0, y1, mat, uv) {
    const xa = side ? H.W - 0.495 : 0.495, xb = side ? H.W - 2.085 : 2.085, o = 0.025;
    const g = new T.BoxGeometry(Math.hypot(xb - xa, 1.59), 0.003, y1 - y0);
    g.rotateZ(side ? -Math.PI / 4 : Math.PI / 4);
    g.translate((xa + xb) / 2 + (side ? -o : o) * Math.SQRT1_2, (3.66 + 5.25) / 2 + 0.01 - o * Math.SQRT1_2, (y0 + y1) / 2);
    if (uv) uv(g); add('DGD', mat, g); return g;
  }
  // Tür (Buche) geöffnet: Band bei s auf der Wandachse a->b, Raumseite c, Öffnungswinkel deg
  function leafOpen(a, b, c, sH, sOpen, deg) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    let n = [-d[1], d[0]]; if ((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const dir = Math.sign(sOpen - sH), t = deg * Math.PI / 180;           // geschlossen zeigt das Blatt von sH nach sOpen
    const v = [Math.cos(t) * d[0] * dir + Math.sin(t) * n[0], Math.cos(t) * d[1] * dir + Math.sin(t) * n[1]];
    const sh = sH + dir * 0.03, q0 = [a[0] + d[0] * sh + n[0] * 0.08, a[1] + d[1] * sh + n[1] * 0.08], q1 = [q0[0] + v[0] * 0.84, q0[1] + v[1] * 0.84];
    Bm('beech', [q0[0], q0[1], 1.0], [q1[0], q1[1], 1.0], 0.04, 1.98);
    const hx = q0[0] + v[0] * 0.76, hy = q0[1] + v[1] * 0.76, nx = -v[1], ny = v[0];
    for (const k of [-1, 1]) { Bm(colKey(0xc6ccd2), [hx + nx * k * 0.03, hy + ny * k * 0.03, 1.05], [hx + nx * k * 0.06, hy + ny * k * 0.06, 1.05], 0.02, 0.02); Bm(colKey(0xc6ccd2), [hx + nx * k * 0.06, hy + ny * k * 0.06, 1.05], [hx + nx * k * 0.06 - v[0] * 0.12, hy + ny * k * 0.06 - v[1] * 0.12, 1.05], 0.02, 0.02); }
    colliders.push({ ax: q0[0], ay: q0[1], bx: q1[0], by: q1[1], r: 0.03, z0: ZO, z1: ZO + 2 });
  }
  // Heizkörper an einer Wand parallel zu y (x0..x1 Tiefe) oder x
  function radiator(x0, y0, x1, y1, z0 = 0.15, z1 = 0.72) {
    const w = colKey(0xf4f3ef), alongY = y1 - y0 > x1 - x0;
    B(w, x0, y0, x1, y1, z0, z1);
    if (alongY) for (let y = y0 + 0.02; y < y1 - 0.02; y += 0.05) B(w, x0 - 0.012, y, x1 + 0.012, y + 0.025, z0 + 0.02, z1 - 0.02);
    else for (let x = x0 + 0.02; x < x1 - 0.02; x += 0.05) B(w, x, y0 - 0.012, x + 0.025, y1 + 0.012, z0 + 0.02, z1 - 0.02);
    BL(x0, y0, x1, y1, z0, z1);
  }
  // große Blattpflanze (Strelitzie) im Korb
  function bigPlant(x, y, h) {
    Cy(colKey(0xa08562), x, y, 0, 0.3, 0.17, 16);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + 0.5, r = 0.18 + (k % 3) * 0.08, zt = 0.75 + (k / 6) * (h - 1.0);
      const sx = x + Math.cos(a) * r * 0.4, sy = y + Math.sin(a) * r * 0.4;
      Tb('leaves', [x, y, 0.28], [sx, sy, zt], 0.008, 5);
      const ex = sx + Math.cos(a) * r, ey = sy + Math.sin(a) * r, ez = zt + 0.35;
      const A = new T.Vector3(sx, zt + ZO, sy), E = new T.Vector3(ex, ez + ZO, ey), dd = E.clone().sub(A), L = dd.length();
      const g = new T.SphereGeometry(0.5, 10, 6); g.scale(L, 0.012, 0.22);
      const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(X1, dd.normalize())); m.setPosition(A.add(E).multiplyScalar(0.5));
      g.applyMatrix4(m); add(LV, 'leaves', g);
    }
    BL(x - 0.2, y - 0.2, x + 0.2, y + 0.2, 0, 1.2);
  }

  LV = 'DG'; ZO = H.FL.DG;
  const DGc = { white: colKey(0xf3f2ee), black: colKey(0x1d1e20), chrome: colKey(0xc6ccd2), greyA: colKey(0x9ea2a6), greyB: colKey(0xc3c4c5) };

  // ---------- Kind II (nach Fotos, Schlafzimmer): x 0.495–4.295, y 0.285–5.42, Tür in der Schrägwand zum Flur ----------
  {
    const { white, black, chrome, greyA, greyB } = DGc;
    // Wände: grau (Schrankwand, Türwand), hellgrau (Rückwand), Streifentapete auf Schräge und Drempel
    skin('DG', [4.295, 0.285], [4.295, 4.42], [3, 2], greyA);
    skin('DG', [4.3118, 4.4033], [3.4368, 5.2783], [3, 4], greyA, { holes: [[3.5614, 4.1872, 0, 2.01]] });
    skin('DG', [0.495, 5.42], [3.42, 5.42], [2, 3], greyB);
    skin('DG', [0.495, 0.285], [0.495, 5.42], [2, 3], 'stripe', { uv: stripeUV });
    slopeSkin(0, 0.285, 5.42, 'stripe', stripeUV);
    leafOpen([4.3525, 4.444], [3.4775, 5.319], [3, 4], 1.0612, 0.1762, 90);
    // Boxspringbett (grau) mit salbeigrüner Bettwäsche, Kopfende am Giebel
    const base = colKey(0xa9aba7), sage = colKey(0x9db3a1), sage2 = colKey(0x8fa694), linen = colKey(0xe9e6de);
    for (const [x, y] of [[1.0, 0.36], [2.4, 0.36], [1.0, 2.24], [2.4, 2.24]]) Cy(colKey(0xc9a47a), x, y, 0, 0.1, 0.022, 8);
    B(base, 0.95, 0.3, 2.55, 2.3, 0.1, 0.42); B(colKey(0xb5b7b3), 0.96, 0.31, 2.54, 2.29, 0.42, 0.6);
    B(linen, 1.05, 0.34, 1.7, 0.74, 0.6, 0.72); B(linen, 1.8, 0.34, 2.45, 0.74, 0.6, 0.72);
    B(sage, 0.93, 0.8, 1.74, 2.33, 0.6, 0.7); B(sage2, 1.76, 0.75, 2.57, 2.33, 0.6, 0.68);
    Bm(sage, [1.3, 1.1, 0.74], [1.5, 1.8, 0.78], 0.5, 0.1); Bm(sage2, [2.1, 1.0, 0.72], [2.2, 1.7, 0.79], 0.45, 0.12);
    BL(0.95, 0.3, 2.55, 2.3, 0, 0.75);
    // Nachttisch in der Ecke unter der Schräge, zweiter an der Rückwand
    B(white, 0.5, 0.3, 0.9, 0.7, 0, 0.5); B(colKey(0xd9d8d2), 0.9, 0.33, 0.903, 0.67, 0.27, 0.275); plant(0.7, 0.5, 0.5, 0.06, 0.1, 0.1, 0.18, 0xe8e4da, 'leaves');
    B(white, 0.5, 4.97, 0.9, 5.4, 0, 0.5);
    // weiße Vorhänge vor dem bodentiefen Fenster
    const cur = colKey(0xf4f1ea);
    Tb(chrome, [2.25, 0.36, 2.36], [3.6, 0.36, 2.36], 0.01);
    for (const [x0, n] of [[2.27, 6], [3.16, 6]]) for (let k = 0; k < n; k++) B(cur, x0 + k * 0.065, 0.33 + (k % 2) * 0.025, x0 + (k + 1) * 0.065, 0.36 + (k % 2) * 0.025, 0.03, 2.34);
    // Kleiderschrank (3 Türen, weiß, Rahmenfüllungen, schwarze Griffe) an der Wand zu Kind III
    const wf = colKey(0xe7e6e1);
    B(white, 3.71, 2.35, 4.29, 3.85, 0, 1.98); BL(3.71, 2.35, 4.29, 3.85, 0, 1.98);
    for (let i = 0; i < 3; i++) {
      const y0 = 2.355 + i * 0.5, y1 = y0 + 0.49;
      for (const [z0, z1] of [[0.1, 0.95], [1.0, 1.42], [1.47, 1.9]]) { B(wf, 3.705, y0 + 0.07, 3.71, y1 - 0.07, z0, z0 + 0.01); B(wf, 3.705, y0 + 0.07, 3.71, y1 - 0.07, z1 - 0.01, z1); B(wf, 3.705, y0 + 0.07, 3.71, y0 + 0.08, z0, z1); B(wf, 3.705, y1 - 0.08, 3.71, y1 - 0.07, z0, z1); }
      B(colKey(0xcfcec8), 3.706, y1 + 0.002, 3.71, y1 + 0.008, 0.02, 1.96);
      const hy = i === 1 ? y0 + 0.04 : i === 0 ? y1 - 0.04 : y0 + 0.04; B(black, 3.68, hy - 0.008, 3.7, hy + 0.008, 0.95, 1.12);
    }
    const pil = new T.SphereGeometry(0.5, 12, 8); pil.scale(0.5, 0.16, 0.6); pil.translate(4.0, ZO + 2.06, 3.3); add('DG', colKey(0xb9c3cc), pil);
    // Nachtkommode mit Lampe neben dem Schrank
    B(white, 3.82, 3.9, 4.29, 4.32, 0, 0.62); for (const z of [0.3, 0.46]) B(colKey(0xd9d8d2), 3.817, 3.93, 3.82, 4.29, z, z + 0.006);
    for (const z of [0.38, 0.54]) Cy(colKey(0xbfc3c6), 3.81, 4.11, z - 0.012, z + 0.012, 0.012, 8);
    BL(3.82, 3.9, 4.29, 4.32, 0, 0.62);
    Cy(chrome, 4.05, 4.11, 0.62, 0.64, 0.08, 14); Cy(chrome, 4.05, 4.11, 0.64, 1.05, 0.012, 8);
    { const g = new T.CylinderGeometry(0.13, 0.15, 0.24, 18, 1, true); g.translate(4.05, ZO + 1.12, 4.11); add('DG', colKey(0xf3efe6), g); }
    // Kommode (3 Schubladen) mit Fernseher an der Rückwand, Heizkörper, Kleiderständer
    B(white, 1.5, 4.92, 2.5, 5.42, 0, 0.96); BL(1.5, 4.92, 2.5, 5.42, 0, 0.96);
    for (const z of [0.33, 0.62]) B(colKey(0xd9d8d2), 1.52, 4.917, 2.48, 4.92, z, z + 0.006);
    for (const z of [0.2, 0.48, 0.78]) for (const x of [1.72, 2.28]) B(black, x - 0.04, 4.905, x + 0.04, 4.917, z, z + 0.015);
    B(black, 1.92, 5.15, 2.08, 5.3, 0.96, 0.98); Cy(black, 2.0, 5.24, 0.98, 1.06, 0.015, 6);
    B(black, 1.6, 5.22, 2.4, 5.26, 1.04, 1.52); B(colKey(0x2c3a4a), 1.62, 5.217, 2.38, 5.22, 1.06, 1.5);
    radiator(2.6, 5.36, 3.3, 5.42);
    for (const x of [2.7, 3.2]) Tb(white, [x, 5.05, 0], [x, 5.05, 1.2], 0.01, 6);
    Tb(white, [2.7, 5.05, 1.2], [3.2, 5.05, 1.2], 0.01, 6); B(colKey(0x2d3033), 2.78, 4.98, 3.12, 5.12, 0.55, 1.18);
    B(colKey(0x232528), 2.6, 4.6, 3.05, 4.8, 0, 0.3);                       // Koffer
    // Schienenstrahler an der Decke
    B(black, 2.2, 2.6, 3.4, 2.63, 2.37, 2.395);
    for (const x of [2.4, 2.85, 3.25]) { Tb(black, [x, 2.615, 2.37], [x - 0.04, 2.615, 2.29], 0.01, 6); Cy(black, x - 0.05, 2.615, 2.18, 2.29, 0.035, 10); }
  }

  // ---------- Kind III (nach Fotos, Büro): x 4.41–8.335, y 0.285–5.17, Tür in der Schrägwand zum Flur ----------
  {
    const { white, black, chrome } = DGc;
    leafOpen([4.3525, 4.394], [5.186, 5.2275], [6, 3], 1.0318, 0.1468, 125);
    // höhenverstellbarer Schreibtisch (weiß) am Giebel neben dem Fenster
    B(white, 4.45, 0.3, 5.65, 1.0, 0.72, 0.745); BL(4.45, 0.3, 5.65, 1.0, 0, 0.75);
    for (const x of [4.58, 5.52]) { B(white, x - 0.03, 0.6, x + 0.03, 0.68, 0.04, 0.72); B(white, x - 0.035, 0.34, x + 0.035, 0.96, 0, 0.04); }
    B(white, 4.58, 0.6, 5.52, 0.66, 0.66, 0.72);
    B(colKey(0x8a6a4f), 4.86, 0.56, 5.46, 0.92, 0.745, 0.749); B(black, 5.0, 0.66, 5.42, 0.8, 0.749, 0.765); // Schreibunterlage, Tastatur
    Cy(black, 5.12, 0.46, 0.745, 0.86, 0.015, 6); B(black, 5.04, 0.4, 5.2, 0.52, 0.745, 0.752);              // Bildschirm
    B(black, 4.86, 0.43, 5.4, 0.46, 0.86, 1.2); B(colKey(0x223344), 4.87, 0.46, 5.39, 0.462, 0.87, 1.19);
    Bm(colKey(0xd8dadc), [4.56, 0.55, 0.76], [4.84, 0.55, 0.76], 0.24, 0.01); Bm(colKey(0xd8dadc), [4.56, 0.48, 0.9], [4.84, 0.48, 0.9], 0.012, 0.2); // Laptop auf Ständer
    Bm(colKey(0x2a2b2d), [4.58, 0.6, 0.82], [4.82, 0.6, 0.84], 0.22, 0.012);
    B(white, 5.46, 0.36, 5.6, 0.5, 0.745, 0.86); plant(5.55, 0.62, 0.745, 0.05, 0.08, 0.1, 0.2, 0xf2efe8, 'leaves');
    // Bürostuhl (schwarz, Netzrücken, Kopfstütze) vor dem Fenster
    { const cx = 5.6, cy = 1.45;
      for (let k = 0; k < 5; k++) { const a = k * 1.2566; Tb(black, [cx, cy, 0.07], [cx + Math.cos(a) * 0.3, cy + Math.sin(a) * 0.3, 0.05], 0.018, 6); Cy(black, cx + Math.cos(a) * 0.3, cy + Math.sin(a) * 0.3, 0, 0.05, 0.025, 8); }
      Cy(black, cx, cy, 0.07, 0.44, 0.025, 8); B(black, cx - 0.25, cy - 0.24, cx + 0.25, cy + 0.22, 0.44, 0.52);
      B(colKey(0x2a2c2f), cx - 0.23, cy + 0.2, cx + 0.23, cy + 0.26, 0.58, 1.12); B(black, cx - 0.12, cy + 0.22, cx + 0.12, cy + 0.28, 1.15, 1.3);
      for (const k of [-1, 1]) { B(black, cx + k * 0.27 - 0.025, cy - 0.15, cx + k * 0.27 + 0.025, cy + 0.15, 0.68, 0.71); B(black, cx + k * 0.27 - 0.015, cy + 0.05, cx + k * 0.27 + 0.015, cy + 0.12, 0.5, 0.68); }
      blocker(cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3, ZO, ZO + 1.2); }
    // Bilderleiste mit Pflanzen und Poster
    B(colKey(0xc9a47a), 4.55, 0.285, 5.38, 0.37, 1.76, 1.78);
    B(colKey(0x3f5f7a), 4.96, 0.3, 5.2, 0.31, 1.78, 2.13); B(colKey(0xc6763c), 4.99, 0.31, 5.17, 0.312, 1.82, 1.98);
    plant(4.66, 0.33, 1.78, 0.045, 0.07, 0.08, 0.12, 0xb9bdc0, 'leaves'); plant(5.28, 0.33, 1.78, 0.045, 0.08, 0.06, 0.18, 0xf2efe8, 'leaves2'); plant(5.37, 0.34, 1.78, 0.04, 0.06, 0.06, 0.1, 0x9aa0a4, 'leaves');
    // grauer Vorhang an schwarzer Stange (Fenster x 5.41–6.42)
    Tb(black, [5.3, 0.37, 2.36], [6.78, 0.37, 2.36], 0.01);
    for (let k = 0; k < 5; k++) B(colKey(0x8e8b86), 6.43 + k * 0.06, 0.32 + (k % 2) * 0.025, 6.43 + (k + 1) * 0.06, 0.35 + (k % 2) * 0.025, 0.02, 2.34);
    // schwarzes Metallregal an der Südwand mit Büchern, Gitarre obenauf
    { const x0 = 4.42, x1 = 4.78, y0 = 1.15, y1 = 2.05;
      for (const [x, y] of [[x0 + 0.015, y0 + 0.015], [x1 - 0.015, y0 + 0.015], [x0 + 0.015, y1 - 0.015], [x1 - 0.015, y1 - 0.015]]) B(black, x - 0.012, y - 0.012, x + 0.012, y + 0.012, 0, 1.78);
      const zs = [0.08, 0.44, 0.8, 1.16, 1.52, 1.76];
      zs.forEach(z => B(black, x0, y0, x1, y1, z - 0.015, z));
      const books = [0x3f6e8c, 0xd9c08a, 0x8b3a3a, 0xe8e4da, 0x2f4f3f, 0xb27b4a, 0x5a4e7a, 0xc9c3b5];
      for (const [zi, from, to] of [[2, 1.2, 1.75], [3, 1.2, 1.6], [4, 1.22, 1.55], [1, 1.25, 1.45]]) {
        let y = from, i = zi; while (y < to) { const w = 0.03 + (i % 3) * 0.012, h = 0.2 + (i % 4) * 0.025; B(colKey(books[i % books.length]), x0 + 0.06, y, x0 + 0.26, y + w, zs[zi], zs[zi] + h); y += w + 0.003; i++; }
      }
      B(colKey(0xb08a5a), x0 + 0.03, y0 + 0.05, x1 - 0.05, y0 + 0.45, 0.08, 0.36); B(colKey(0xc99a9a), x0 + 0.05, y0 + 0.5, x1 - 0.05, y0 + 0.85, 0.08, 0.24);
      B(colKey(0xd3784a), x0 + 0.04, y0 + 0.1, x1 - 0.06, y0 + 0.45, 0.44, 0.52); B(colKey(0x3a3d42), x0 + 0.05, y0 + 0.1, x1 - 0.05, y0 + 0.4, 1.16, 1.36);
      { const g = new T.CylinderGeometry(0.17, 0.17, 0.09, 16); g.translate(x0 + 0.18, ZO + 1.825, y0 + 0.3); add('DG', black, g);
        const h = new T.CylinderGeometry(0.13, 0.13, 0.09, 16); h.translate(x0 + 0.18, ZO + 1.825, y0 + 0.58); add('DG', black, h);
        Bm(black, [x0 + 0.18, y0 + 0.65, 1.83], [x0 + 0.18, y1 + 0.08, 1.83], 0.05, 0.03); }
      BL(x0, y0, x1, y1, 0, 1.78); }
    // Kallax-Regal (4 x 2, schwarzbraun) mit Körben und Ordnern am Drempel, Kommode mit Drucker
    { const dk = colKey(0x2b2521), x0 = 7.945, x1 = 8.335, y0 = 0.8, y1 = 2.27, h = 0.77;
      B(dk, x0, y0, x1, y1, 0, 0.035); B(dk, x0, y0, x1, y1, h - 0.035, h); B(dk, x0, y0, x1, y0 + 0.035, 0, h); B(dk, x0, y1 - 0.035, x1, y1, 0, h);
      B(dk, x0, y0, x1, y1, 0.3775, 0.3925);
      const cw = (y1 - y0 - 0.07 - 0.045) / 4;
      for (let i = 1; i < 4; i++) { const y = y0 + 0.035 + i * cw + (i - 1) * 0.015; B(dk, x0, y, x1, y + 0.015, 0, h); }
      for (let i = 0; i < 4; i++) {
        const ya = y0 + 0.035 + i * (cw + 0.015);
        B(colKey(0xb08a5a), x0 + 0.02, ya + 0.02, x1 - 0.02, ya + cw - 0.02, 0.035, 0.355);
        if (i < 2) for (let k = 0; k < 4; k++) B(colKey(k % 2 ? 0xeeeeea : 0x1e1f22), x0 + 0.05, ya + 0.02 + k * 0.08, x1 - 0.03, ya + 0.09 + k * 0.08, 0.3925, 0.71);
        else B(colKey(i === 2 ? 0xd9d4c4 : 0xc8a46a), x0 + 0.06, ya + 0.04, x1 - 0.05, ya + cw - 0.05, 0.3925, 0.52);
      }
      B(black, x0 + 0.03, 1.35, x0 + 0.2, 1.85, h, h + 0.02); B(black, 8.05, 1.95, 8.2, 2.15, h, h + 0.05);
      BL(x0, y0, x1, y1, 0, h);
      B(white, 7.855, 0.33, 8.335, 0.73, 0, 0.555); B(colKey(0xd9d8d2), 7.852, 0.35, 7.855, 0.71, 0.275, 0.281);
      B(black, 7.95, 0.36, 8.3, 0.72, 0.555, 0.72); B(colKey(0x3a3d42), 7.9, 0.4, 7.95, 0.68, 0.62, 0.64); BL(7.855, 0.33, 8.335, 0.73, 0, 0.72); }
    // grauer Hochflor-Teppich
    B(colKey(0x6d6d6b), 6.1, 1.25, 7.55, 3.1, 0, 0.022);
    // Strelitzie im Korb, Beistelltisch mit Luftreiniger, Wäscheständer vor dem Heizkörper
    bigPlant(7.25, 4.45, 1.75);
    B(white, 7.85, 3.45, 8.3, 3.95, 0.48, 0.5); for (const [x, y] of [[7.88, 3.48], [8.27, 3.48], [7.88, 3.92], [8.27, 3.92]]) B(white, x - 0.015, y - 0.015, x + 0.015, y + 0.015, 0, 0.48);
    B(colKey(0xe9e9e6), 7.98, 3.6, 8.18, 3.8, 0.5, 0.78); BL(7.85, 3.45, 8.3, 3.95, 0, 0.8);
    radiator(6.05, 5.11, 6.85, 5.17);
    for (const [p, q] of [[[6.2, 4.6, 0], [7.0, 4.95, 0.9]], [[7.0, 4.6, 0], [6.2, 4.95, 0.9]], [[6.2, 4.95, 0], [7.0, 4.6, 0.9]]]) Tb(black, p, q, 0.01, 5);
    B(colKey(0x2d3033), 6.25, 4.6, 6.95, 4.96, 0.88, 0.92); B(colKey(0x3a3c40), 6.3, 4.62, 6.6, 4.94, 0.45, 0.9); B(colKey(0x44474b), 6.7, 4.62, 6.9, 4.94, 0.55, 0.9);
    BL(6.2, 4.6, 7.0, 4.96, 0, 0.92);
  }

  // ---------- Bad DG (nach Fotos): x 4.285–7.9, y 7.66–10.67 ----------
  {
    const { white, black, chrome } = DGc;
    const tUV = (g) => worldUV(g, 0.6, 0.6), T_ = (x0, y0, x1, y1, z0, z1) => add('DG', 'wtile30', worldUV(box(x0, y0, x1, y1, z0 + ZO, z1 + ZO), 0.6, 0.6));
    // Wandfliesen 30 x 30 bis zur Decke bzw. Schräge, Fischbordüre auf 1,47–1,55 m
    skin('DG', [4.285, 7.66], [4.285, 10.67], [6, 9], 'wtile30', { uv: tUV });
    skin('DG', [4.285, 10.67], [7.9, 10.67], [6, 9], 'wtile30', { uv: tUV, holes: [[5.16, 6.42, 1.0, 2.385]] });
    skin('DG', [4.285, 7.66], [7.9, 7.66], [6, 9], 'wtile30', { uv: tUV, holes: [[5.2, 6.085, 0, 2.01]] });
    skin('DG', [7.9, 7.66], [7.9, 10.67], [6, 9], 'wtile30', { uv: tUV });
    const bUV = (g) => worldUV(g, 0.6, 0.08), bo = { z0: 1.47, z1: 1.55, off: 0.006, d: 0.004, uv: bUV };
    skin('DG', [4.285, 7.66], [4.285, 10.67], [6, 9], 'fish', bo);
    for (const [a, b] of [[4.285, 5.16], [6.42, 7.58]]) skin('DG', [a, 10.67], [b, 10.67], [6, 9], 'fish', bo);
    for (const [a, b] of [[4.285, 5.2], [6.085, 7.58]]) skin('DG', [a, 7.66], [b, 7.66], [6, 9], 'fish', bo);
    B(colKey(0x6fb0c8), 6.92, 10.66, 7.07, 10.668, 1.27, 1.42); B(colKey(0xe8c25a), 6.97, 10.659, 7.03, 10.668, 1.31, 1.37);   // Dekorfliesen
    B(colKey(0x6fb0c8), 6.84, 10.66, 6.99, 10.668, 1.12, 1.27);
    B(colKey(0x6fb0c8), 4.286, 8.95, 4.294, 9.1, 1.25, 1.4); B(colKey(0xe8c25a), 4.287, 9.0, 4.295, 9.05, 1.3, 1.35);
    leafOpen([3.42, 7.6025], [7.9, 7.6025], [6, 9], 5.2 - 3.42, 6.085 - 3.42, 92); // Band an der Südseite, Blick vom Türrahmen auf die Wanne frei
    // Badewanne mit gefliester Schürze unter der Schräge, gefliester Absatz am Kopfende, Armatur mit Brauseschlauch
    T_(7.12, 7.9, 7.9, 9.6, 0, 0.55); BL(7.12, 7.9, 7.9, 9.6, 0, 0.6);
    B(white, 7.1, 7.88, 7.9, 9.62, 0.55, 0.6);
    B(colKey(0xeef1f2), 7.22, 8.02, 7.8, 9.48, 0.6, 0.602); B(colKey(0xdfe4e6), 7.24, 8.05, 7.78, 9.45, 0.598, 0.6005);
    T_(7.12, 7.66, 7.9, 7.88, 0, 0.92); B(white, 7.12, 7.66, 7.9, 7.88, 0.92, 0.94);
    B(colKey(0x8d857a), 7.5, 7.68, 7.86, 7.86, 0.94, 1.06); [[7.55, 0xe7e0f0], [7.62, 0x2f6fa8], [7.7, 0xf2f2f2], [7.78, 0xd9b2c8]].forEach(([x, c]) => B(colKey(c), x - 0.025, 7.74, x + 0.025, 7.8, 0.94, 1.14));
    B(chrome, 7.84, 8.15, 7.9, 8.3, 0.74, 0.79); Bm(chrome, [7.84, 8.22, 0.76], [7.74, 8.22, 0.72], 0.02, 0.02);
    Tb(chrome, [7.74, 8.22, 0.72], [7.6, 8.35, 0.62], 0.008, 5); Tb(chrome, [7.6, 8.35, 0.62], [7.78, 8.28, 0.95], 0.008, 5);
    // wandhängendes WC vor gefliester Vorwand (Drückerplatte), Papierhalter, Bürste
    T_(7.6, 9.65, 7.9, 10.67, 0, 1.15); B(white, 7.6, 9.65, 7.9, 10.67, 1.15, 1.17); BL(7.6, 9.65, 7.9, 10.67, 0, 1.2);
    B(white, 7.594, 9.98, 7.6, 10.22, 0.98, 1.1); B(colKey(0xdcdfe0), 7.592, 10.03, 7.594, 10.17, 1.0, 1.08);
    { const g = new T.CylinderGeometry(0.2, 0.15, 0.32, 18); g.scale(1.4, 1, 1); g.translate(7.33, ZO + 0.26, 10.1); add('DG', white, g); }
    B(white, 7.05, 9.92, 7.56, 10.28, 0.42, 0.44); Bm(white, [7.56, 10.1, 0.44], [7.56, 10.1, 0.86], 0.36, 0.03);
    BL(7.05, 9.92, 7.6, 10.28, 0, 0.45);
    B(chrome, 6.83, 10.63, 6.87, 10.665, 0.7, 0.74); Cy(white, 6.85, 10.6, 0.6, 0.74, 0.055, 12);
    Cy(white, 6.75, 10.52, 0, 0.12, 0.05, 12); Cy(chrome, 6.75, 10.52, 0.12, 0.4, 0.008, 6);
    // Heizkörper unter dem Fenster
    radiator(5.05, 10.58, 6.35, 10.665, 0.15, 0.72);
    // Waschtisch: Unterschrank (weiß, 2 Türen), Becken, schwarze Armatur, Spiegelschrank mit 2 Türen
    const vy0 = 9.48, vy1 = 10.08;
    B(white, 4.285, vy0, 4.66, vy1, 0.06, 0.6); BL(4.285, vy0, 4.66, vy1, 0, 0.85);
    B(colKey(0xd9d8d2), 4.66, (vy0 + vy1) / 2 - 0.002, 4.662, (vy0 + vy1) / 2 + 0.002, 0.08, 0.45); B(colKey(0xd9d8d2), 4.66, vy0 + 0.01, 4.662, vy1 - 0.01, 0.45, 0.455);
    for (const y of [(vy0 + vy1) / 2 - 0.1, (vy0 + vy1) / 2 + 0.1]) B(chrome, 4.662, y - 0.06, 4.672, y + 0.06, 0.5, 0.515);
    { const g = new T.CylinderGeometry(0.26, 0.2, 0.16, 20, 1); g.scale(0.85, 1, 1.15); g.translate(4.5, ZO + 0.72, (vy0 + vy1) / 2); add('DG', white, g);
      B(colKey(0xe8ecee), 4.42, vy0 + 0.12, 4.66, vy1 - 0.12, 0.795, 0.8); }
    B(black, 4.33, 9.76, 4.37, 9.8, 0.8, 1.02); Bm(black, [4.35, 9.78, 1.0], [4.46, 9.78, 0.96], 0.025, 0.025);
    Cy(colKey(0xe2b84a), 4.36, 9.9, 0.8, 0.96, 0.03, 10);
    B(white, 4.285, vy0 - 0.02, 4.44, vy1 + 0.02, 1.1, 1.84);
    for (const [y0, y1] of [[vy0, (vy0 + vy1) / 2 - 0.004], [(vy0 + vy1) / 2 + 0.004, vy1]]) B(colKey(0xb9c7ce), 4.44, y0 + 0.01, 4.444, y1 - 0.01, 1.12, 1.82);
    B(white, 4.285, 9.6, 4.31, 9.64, 1.22, 1.28);   // Lichtschalter-Abdeckung
    // Seitenschrank mit Pflanze in der Ecke am Giebel
    B(white, 4.285, 10.18, 4.62, 10.66, 0, 0.88); B(colKey(0xd9d8d2), 4.62, 10.2, 4.623, 10.64, 0.6, 0.606); BL(4.285, 10.18, 4.62, 10.66, 0, 0.88);
    plant(4.4, 10.55, 0.88, 0.06, 0.1, 0.12, 0.18, 0x2f3134, 'leaves');
    // Handtuchhaken mit grauem Handtuch, Bambusregal mit Körben und Handtüchern, Pflanze obenauf, Wäschesammler
    B(chrome, 4.285, 9.25, 4.31, 9.28, 1.52, 1.55); B(colKey(0x8f9396), 4.29, 9.17, 4.32, 9.36, 0.85, 1.53);
    { const bam = colKey(0xc9a063), x0 = 4.29, x1 = 4.63, y0 = 8.6, y1 = 9.05;
      for (const [x, y] of [[x0 + 0.02, y0 + 0.02], [x1 - 0.02, y0 + 0.02], [x0 + 0.02, y1 - 0.02], [x1 - 0.02, y1 - 0.02]]) B(bam, x - 0.016, y - 0.016, x + 0.016, y + 0.016, 0, 1.62);
      const zs = [0.08, 0.38, 0.66, 0.94, 1.22, 1.6];
      zs.forEach(z => { for (let k = 0; k < 5; k++) B(bam, x0 + 0.03 + k * 0.065, y0, x0 + 0.08 + k * 0.065, y1, z - 0.018, z); });
      const tw = colKey(0x7d8186);
      B(tw, x0 + 0.04, y0 + 0.05, x1 - 0.04, y1 - 0.05, 0.08, 0.24); B(tw, x0 + 0.04, y0 + 0.05, x1 - 0.04, y1 - 0.05, 0.38, 0.5); B(tw, x0 + 0.04, y0 + 0.05, x1 - 0.04, y1 - 0.05, 0.66, 0.8);
      B(colKey(0xb98f5e), x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, 0.94, 1.1); B(colKey(0xb98f5e), x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, 1.22, 1.38);
      plant(x0 + 0.17, y0 + 0.22, 1.6, 0.08, 0.1, 0.16, 0.22, 0xb98f5e, 'leaves'); BL(x0, y0, x1, y1, 0, 1.62); }
    B(colKey(0xeae5d9), 4.32, 8.05, 4.8, 8.55, 0, 0.68); Tb(colKey(0xc9a063), [4.32, 8.05, 0.7], [4.8, 8.55, 0.7], 0.012, 6);
    B(colKey(0x1e1f22), 4.36, 8.1, 4.76, 8.5, 0.66, 0.78); BL(4.32, 8.05, 4.8, 8.55, 0, 0.75);
    B(colKey(0xf2f1ec), 4.33, 7.7, 5.15, 8.0, 0, 0.015);                 // heller Vorleger/Duschtasse in der Ecke
    B(chrome, 4.285, 7.8, 4.31, 8.0, 1.2, 1.22);                         // Handtuchhalter
  }
  LV = 'EG'; ZO = 0;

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
    const lt = new T.CanvasTexture(c); lt.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: lt, depthTest: false, transparent: true, toneMapped: false }));
    let cx = 0, cy = 0; r.p.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r.p.length; cy /= r.p.length;
    sp.position.set(cx, H.FL[r.lvl] + 1.3, cy); sp.scale.set(2.5, 0.78, 1); sp.renderOrder = 10; sp.userData.lvl = r.lvl;
    labels.add(sp);
  }

  Object.assign(H, { groups, walkMesh, colliders, map, mapWin, labels, M });
}

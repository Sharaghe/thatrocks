// Gebäudedaten, abgelesen aus den Bauplänen (Maße in Metern).
// Grundriss-Koordinaten wie auf den Plänen: X nach rechts (= Norden), Y nach unten (= Osten).
// Höhen: OK Fertigfußboden EG = 0.00.
window.H = window.H || {};
{
  const FL = { KG: -2.54, EG: 0, DG: 2.85 };          // Fertigfußböden
  const CEIL = { KG: -0.28, EG: 2.61, DG: 5.25 };     // Deckenunterseiten (DG: Kehlbalkendecke 2,40 m)
  const W = 8.83, L = 10.955;                         // Außenmaße EG/DG
  // Dach 45°: Oberkante Dachhaut über Außenwand = 3.515, First = 7.93
  const roofOut = (x) => 3.43 + Math.min(x, W - x);   // Giebelwand endet knapp unter der Dachhaut
  const roofIn = (x) => Math.min(CEIL.DG, 3.165 + Math.min(x, W - x));

  // Wandarten: [z unten, z oben | 'in' | 'out', Material]
  const K = {
    kgx: [-2.62, -0.28, 'kg'], kgi: [-2.54, -0.28, 'kg'],
    egx: [-0.28, 2.85, 'facade'], egi: [0, 2.61, 'wall'],
    dgi: [2.85, 'in', 'wall'], dgg: [2.85, 'out', 'facade'],
    dgk: [2.85, 3.66, 'wall'], dge: [2.85, 3.515, 'facade'],
  };
  // Öffnungen: [von, bis (entlang der Wand), Brüstung, Sturz (über Fußboden des Geschosses), Art]
  // Art: w Fenster, f Fenster Milchglas, d Innentür, x Außentür (verglast)
  const ID = 0.885, IDH = 2.01;
  const walls = [];
  const R = (lvl, k, x0, y0, x1, y1, ops = []) => {
    const alongX = (x1 - x0) >= (y1 - y0);
    if (alongX) walls.push({ lvl, k, a: [x0, (y0 + y1) / 2], b: [x1, (y0 + y1) / 2], t: y1 - y0, ops: ops.map(o => [o[0] - x0, o[1] - x0, o[2], o[3], o[4]]) });
    else walls.push({ lvl, k, a: [(x0 + x1) / 2, y0], b: [(x0 + x1) / 2, y1], t: x1 - x0, ops: ops.map(o => [o[0] - y0, o[1] - y0, o[2], o[3], o[4]]) });
  };
  const Dg = (lvl, k, ax, ay, bx, by, t, door) => {
    const len = Math.hypot(bx - ax, by - ay);
    walls.push({ lvl, k, a: [ax, ay], b: [bx, by], t, ops: door ? [[(len - ID) / 2, (len + ID) / 2, 0, IDH, 'd']] : [] });
  };

  // ---------- Kellergeschoss (Außenwände 36,5 cm, 11 cm hinter der EG-Fassade) ----------
  R('KG', 'kgx', 0.11, 0.11, 0.475, 10.845);
  R('KG', 'kgx', 8.355, 0.11, 8.72, 10.845, [[1.015, 2.025, 1.605, 2.24, 'w']]);
  R('KG', 'kgx', 0.475, 0.11, 8.355, 0.475);
  R('KG', 'kgx', 0.475, 10.48, 8.355, 10.845, [[2.475, 3.485, 1.605, 2.24, 'w'], [5.345, 6.355, 1.605, 2.24, 'w']]);
  R('KG', 'kgi', 5.235, 0.475, 5.41, 3.6);
  Dg('KG', 'kgi', 5.3225, 3.5515, 4.4475, 4.4265, 0.175, false);
  R('KG', 'kgi', 4.36, 4.4, 4.535, 10.48, [[4.775, 5.66, 0, IDH, 'd']]);
  R('KG', 'kgi', 5.41, 3.375, 8.355, 3.66, [[5.45, 6.335, 0, IDH, 'd']]);
  R('KG', 'kgi', 6.375, 3.66, 6.5, 5.285, [[3.75, 4.635, 0, IDH, 'd']]);
  R('KG', 'kgi', 5.545, 5.16, 7.48, 5.285);
  R('KG', 'kgi', 5.545, 5.285, 5.67, 6.295);
  R('KG', 'kgi', 4.535, 6.295, 8.355, 6.58, [[4.6, 5.485, 0, IDH, 'd']]);

  // ---------- Erdgeschoss ----------
  R('EG', 'egx', 0, 0, 0.285, L, [[0.785, 2.545, 0.86, 2.37, 'w'], [3.41, 4.42, 0, 2.37, 'x'], [5.535, 7.295, 0.86, 2.37, 'w'], [8.41, 10.17, 0.86, 2.37, 'w']]);
  R('EG', 'egx', 8.545, 0, W, L, [[0.91, 2.17, 0.985, 2.37, 'w'], [3.66, 4.795, 0, 2.37, 'x'], [6.66, 7.92, 0.985, 2.37, 'f']]);
  R('EG', 'egx', 0.285, 0, 8.545, 0.285, [[2.41, 3.42, 0, 2.37, 'x'], [5.41, 6.42, 0, 2.37, 'x']]);
  R('EG', 'egx', 0.285, 10.67, 8.545, L, [[5.16, 6.42, 0.985, 2.37, 'w']]);
  R('EG', 'egi', 5.235, 0.285, 5.41, 3.6);
  Dg('EG', 'egi', 5.3225, 3.5515, 4.4475, 4.4265, 0.175, true);
  R('EG', 'egi', 5.41, 3.545, 8.545, 3.66, [[6.535, 7.42, 0, IDH, 'd']]);
  R('EG', 'egi', 4.36, 4.4, 4.535, 10.67, [[7.7225, 8.6075, 0, IDH, 'd']]);
  R('EG', 'egi', 0.285, 7.545, 4.36, 7.66);
  R('EG', 'egi', 5.67, 6.295, 8.545, 6.41);
  R('EG', 'egi', 5.67, 6.41, 5.785, 8.67, [[6.8, 7.685, 0, IDH, 'd']]);
  R('EG', 'egi', 4.535, 8.67, 8.545, 8.785, [[4.64, 5.525, 0, IDH, 'd']]);

  // ---------- Dachgeschoss ----------
  R('DG', 'dgg', 0, 0, W, 0.285, [[2.41, 3.42, 0.02, 2.38, 'w'], [5.41, 6.42, 0.02, 2.38, 'w']]);
  R('DG', 'dgg', 0, 10.67, W, L, [[2.41, 3.67, 0.02, 2.38, 'w'], [5.16, 6.42, 1.0, 2.385, 'f']]);
  R('DG', 'dge', 0, 0.285, 0.285, 10.67);
  R('DG', 'dge', 8.545, 0.285, W, 10.67);
  R('DG', 'dgk', 0.395, 0.285, 0.495, 10.67);
  R('DG', 'dgk', 8.335, 0.285, 8.435, 10.67);
  R('DG', 'dgi', 4.295, 0.285, 4.41, 4.42);
  Dg('DG', 'dgi', 4.3525, 4.444, 3.4775, 5.319, 0.115, true);
  Dg('DG', 'dgi', 4.3525, 4.394, 5.186, 5.2275, 0.115, true);
  R('DG', 'dgi', 0.495, 5.42, 3.535, 5.535);
  R('DG', 'dgi', 3.42, 5.3, 3.535, 7.66, [[6.56, 7.445, 0, IDH, 'd']]);
  R('DG', 'dgi', 3.42, 7.545, 7.9, 7.66, [[5.2, 6.085, 0, IDH, 'd']]);
  R('DG', 'dgi', 4.17, 7.66, 4.285, 10.67);
  R('DG', 'dgi', 6.16, 6.295, 6.275, 7.545, [[6.535, 7.42, 0, IDH, 'd']]);
  R('DG', 'dgi', 6.16, 6.295, 8.335, 6.41);
  R('DG', 'dgi', 5.15, 5.17, 7.46, 5.285);
  R('DG', 'dgi', 7.345, 4.92, 7.46, 5.285);
  R('DG', 'dgi', 7.345, 4.92, 8.335, 5.035);
  R('DG', 'dgi', 7.9, 7.66, 8.0, 10.67);

  // ---------- Räume (Fußbodenbelag: wood, tile, stone, concrete) ----------
  const rooms = [
    { lvl: 'KG', n: 'Keller II', f: 'concrete', p: [[0.475, 0.475], [5.235, 0.475], [5.235, 3.515], [4.36, 4.39], [4.36, 10.48], [0.475, 10.48]] },
    { lvl: 'KG', n: 'Keller III', f: 'concrete', p: [[5.41, 0.475], [8.355, 0.475], [8.355, 3.375], [5.41, 3.375]] },
    { lvl: 'KG', n: 'Flur', f: 'concrete', p: [[4.535, 4.463], [5.338, 3.66], [6.375, 3.66], [6.375, 5.16], [5.545, 5.16], [5.545, 6.295], [4.535, 6.295]] },
    { lvl: 'KG', n: 'Vorraum', f: 'concrete', p: [[6.5, 3.66], [8.355, 3.66], [8.355, 4.7], [7.48, 4.7], [7.48, 5.16], [6.5, 5.16]] },
    { lvl: 'KG', n: 'Keller I', f: 'concrete', p: [[4.535, 6.58], [8.355, 6.58], [8.355, 10.48], [4.535, 10.48]] },
    { lvl: 'EG', n: 'Wohnen', f: 'wood', p: [[0.285, 0.285], [5.235, 0.285], [5.235, 3.515], [4.36, 4.39], [4.36, 7.545], [0.285, 7.545]] },
    { lvl: 'EG', n: 'Küche', f: 'tile', p: [[5.41, 0.285], [8.545, 0.285], [8.545, 3.545], [5.41, 3.545]] },
    { lvl: 'EG', n: 'Diele', f: 'stone', p: [[4.535, 4.463], [5.338, 3.66], [8.545, 3.66], [8.545, 4.795], [7.48, 4.795], [7.48, 5.285], [5.67, 5.285], [5.67, 6.295], [4.535, 6.295]] },
    { lvl: 'EG', n: 'Flur', f: 'stone', p: [[4.535, 6.295], [5.67, 6.295], [5.67, 8.67], [4.535, 8.67]] },
    { lvl: 'EG', n: 'Bad', f: 'tile', p: [[5.785, 6.41], [8.545, 6.41], [8.545, 8.67], [5.785, 8.67]] },
    { lvl: 'EG', n: 'Eltern', f: 'wood', p: [[0.285, 7.66], [4.36, 7.66], [4.36, 10.67], [0.285, 10.67]] },
    { lvl: 'EG', n: 'HAR', f: 'tile', p: [[4.535, 8.785], [8.545, 8.785], [8.545, 10.67], [4.535, 10.67]] },
    { lvl: 'DG', n: 'Kind II', f: 'wood', p: [[0.495, 0.285], [4.295, 0.285], [4.295, 4.42], [3.42, 5.295], [3.42, 5.42], [0.495, 5.42]] },
    { lvl: 'DG', n: 'Kind III', f: 'wood', p: [[4.41, 0.285], [8.335, 0.285], [8.335, 4.92], [7.345, 4.92], [7.345, 5.17], [5.21, 5.17], [4.41, 4.37]] },
    { lvl: 'DG', n: 'Flur', f: 'wood', p: [[3.535, 5.342], [4.377, 4.5], [5.163, 5.285], [5.4, 5.285], [5.4, 6.295], [6.16, 6.295], [6.16, 7.545], [3.535, 7.545]] },
    { lvl: 'DG', n: 'Abstellraum', f: 'wood', p: [[6.275, 6.41], [8.335, 6.41], [8.335, 7.545], [6.275, 7.545]] },
    { lvl: 'DG', n: 'Bad', f: 'tile', p: [[4.285, 7.66], [7.9, 7.66], [7.9, 10.67], [4.285, 10.67]] },
    { lvl: 'DG', n: 'Kind I', f: 'wood', p: [[0.495, 5.535], [3.42, 5.535], [3.42, 7.66], [4.17, 7.66], [4.17, 10.67], [0.495, 10.67]] },
  ];
  const areas = { 'KG Keller II': 41.91, 'KG Keller III': 8.54, 'KG Flur': 3.59, 'KG Vorraum': 2.68, 'KG Keller I': 14.9,
    'EG Wohnen': 32.44, 'EG Küche': 10.03, 'EG Diele': 6.69, 'EG Flur': 2.62, 'EG Bad': 6.09, 'EG Eltern': 12.05, 'EG HAR': 7.38,
    'DG Kind II': 15.31, 'DG Kind III': 15.23, 'DG Flur': 5.41, 'DG Abstellraum': 1.49, 'DG Bad': 9.55, 'DG Kind I': 13.56 };
  rooms.forEach(r => r.a = areas[r.lvl + ' ' + r.n]);

  // ---------- Treppen ----------
  // Winkel-Treppe mit 4 Wendelstufen um die Innenecke C; Stufen von unten nach oben.
  function lStair(base, rise, n, x0, xC, xR, y0, yC, yB, nLow, nStraight) {
    const t = [];
    const legW = (yC - y0) / nLow;
    for (let i = 0; i < nLow; i++) t.push([[xC, y0 + i * legW], [xR, y0 + i * legW], [xR, y0 + (i + 1) * legW], [xC, y0 + (i + 1) * legW]]);
    const hit = (a) => { // Strahl von C=(xC,yC) mit Winkel a (0 = +X, 90° = +Y) bis zum Rand des Wendelquadrats
      const dx = Math.cos(a), dy = Math.sin(a);
      const tx = dx > 1e-6 ? (xR - xC) / dx : 1e9, ty = dy > 1e-6 ? (yB - yC) / dy : 1e9;
      const s = Math.min(tx, ty); return [xC + dx * s, yC + dy * s];
    };
    const corner = Math.atan2(yB - yC, xR - xC);
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 8, a1 = (k + 1) * Math.PI / 8;
      const p = [[xC, yC], hit(a0)];
      if (corner > a0 && corner < a1) p.push([xR, yB]);
      p.push(hit(a1)); t.push(p);
    }
    const g = (xC - x0) / nStraight;
    for (let i = 0; i < nStraight; i++) t.push([[xC - (i + 1) * g, yC], [xC - i * g, yC], [xC - i * g, yB], [xC - (i + 1) * g, yB]]);
    return t.map((p, i) => ({ p, z: base + (i + 1) * rise }));
  }
  const stairs = [
    // EG -> DG: 15 Steigungen 19/26, Antritt an der Haustür, Austritt im DG-Flur
    { lvl: 'EG', solid: false, steps: lStair(0, 0.19, 15, 5.4, 7.48, 8.545, 4.795, 5.285, 6.295, 2, 8) },
    // KG -> EG: 13 Steigungen 19,5/23, unter der Geschosstreppe
    { lvl: 'KG', solid: true, steps: lStair(-2.54, 0.195, 13, 5.67, 7.48, 8.355, 4.7, 5.285, 6.295, 2, 6) },
  ];

  // Geländer [x0,y0,x1,y1, z unten, Höhe, Ebene] – auch als Kollision
  const rails = [
    [5.67, 5.285, 7.48, 5.285, 0, 1.0, 'EG'],
    [5.4, 6.295, 6.16, 6.295, 2.85, 1.0, 'DG'],
    [9.0, 3.38, 10.03, 3.38, -0.03, 1.0, 'AU'], [9.0, 5.07, 10.03, 5.07, -0.03, 1.0, 'AU'],
    [8.83, -3.0, -0.6, -3.0, -0.15, 1.0, 'AU'], [8.83, -3.0, 8.83, -0.05, -0.15, 1.0, 'AU'],
  ];

  // ---------- Einrichtung (vereinfachte Möbel) [x0,y0,x1,y1, z0,z1 über Fußboden, Farbe] ----------
  const C = { oak: 0xc9a47a, white: 0xf3f2ee, grey: 0xc9ccd0, dark: 0x3a3d42, sofa: 0x5b6f80, bed: 0xe9e4da, cover: 0x8fa6b8, steel: 0xb9bec4, black: 0x1e1f22, green: 0x6f8f62 };
  const furn = {
    KG: [[0.6, 0.6, 1.0, 4.0, 0, 2.0, C.grey], [0.6, 6.0, 1.0, 10.3, 0, 2.0, C.grey], [7.9, 9.6, 8.3, 10.4, 0.9, 1.7, C.white], [5.6, 0.6, 8.2, 1.0, 0, 1.9, C.grey], [4.7, 9.8, 5.4, 10.4, 0, 0.85, C.white]],
    EG: [
      [7.95, 0.885, 8.545, 2.95, 0, 0.9, C.white], [6.75, 0.285, 8.545, 0.885, 0, 0.9, C.white], [7.0, 0.33, 7.6, 0.85, 0.9, 0.92, C.black],
      [8.05, 2.0, 8.45, 2.6, 0.9, 0.91, C.steel], [7.95, 2.95, 8.545, 3.54, 0, 1.85, C.grey], [6.75, 0.285, 8.545, 0.62, 1.45, 2.15, C.white],
      [0.42, 4.6, 1.3, 7.2, 0, 0.42, C.sofa], [0.3, 4.6, 0.55, 7.2, 0, 0.85, C.sofa], [1.3, 6.5, 2.3, 7.2, 0, 0.42, C.sofa],
      [1.9, 5.2, 2.7, 6.1, 0, 0.4, C.oak], [4.02, 5.0, 4.36, 6.8, 0, 0.5, C.dark], [4.2, 5.25, 4.28, 6.55, 0.95, 1.65, C.black],
      [1.5, 8.7, 3.3, 10.67, 0, 0.45, C.bed], [1.5, 8.7, 3.3, 9.8, 0.45, 0.52, C.cover], [1.4, 10.55, 3.4, 10.67, 0, 1.0, C.oak], [1.0, 7.66, 3.8, 8.26, 0, 2.2, C.white],
      [5.785, 7.67, 6.785, 8.67, 0, 0.06, C.white], [6.95, 7.9, 8.545, 8.67, 0, 0.55, C.white], [8.1, 6.55, 8.545, 6.95, 0, 0.42, C.white], [6.3, 6.41, 6.9, 6.86, 0.8, 0.9, C.white],
      [8.2, 9.3, 8.545, 9.8, 1.1, 1.9, C.white], [4.65, 10.05, 5.25, 10.67, 0, 0.85, C.white], [5.3, 10.05, 5.9, 10.67, 0, 0.85, C.white], [6.4, 10.3, 8.0, 10.67, 0, 2.0, C.grey],
      [5.5, 3.66, 6.45, 4.0, 0, 0.9, C.oak],
    ],
    DG: [
      [0.8, 8.4, 1.8, 10.4, 0, 0.45, C.bed], [0.8, 8.4, 1.8, 9.6, 0.45, 0.5, C.cover], [3.55, 8.0, 4.15, 9.4, 0.72, 0.75, C.oak], [2.4, 5.535, 3.4, 6.135, 0, 2.1, C.white],
      [0.8, 1.0, 1.8, 3.0, 0, 0.45, C.bed], [0.8, 1.8, 1.8, 3.0, 0.45, 0.5, C.cover], [3.0, 0.3, 4.2, 0.9, 0.72, 0.75, C.oak], [2.3, 4.8, 3.3, 5.4, 0, 2.1, C.white],
      [7.0, 1.0, 8.0, 3.0, 0, 0.45, C.bed], [7.0, 1.8, 8.0, 3.0, 0.45, 0.5, C.cover], [4.6, 0.3, 5.8, 0.9, 0.72, 0.75, C.oak], [5.9, 4.55, 6.9, 5.15, 0, 2.1, C.white],
      [4.285, 7.66, 5.185, 8.56, 0, 0.06, C.white], [7.1, 7.9, 7.9, 9.6, 0, 0.55, C.white], [7.45, 9.9, 7.9, 10.3, 0, 0.42, C.white], [4.285, 9.3, 4.75, 9.9, 0.8, 0.9, C.white],
      [6.4, 7.1, 7.4, 7.545, 0, 1.8, C.grey],
    ],
  };
  // Tische [x0,y0,x1,y1,Höhe]
  const tables = { EG: [[1.4, 1.3, 3.2, 2.2, 0.76], [5.9, 1.4, 6.8, 2.3, 0.76]], DG: [], KG: [] };

  // Sprungziele [Name, x, y, Fußhöhe, Blickrichtung in Grad (0 = Norden/+X, 90 = Osten/+Y)]
  const places = [
    ['Eingang (außen)', 12.6, 4.22, -1.45, 180], ['Diele', 8.1, 4.2, 0, 180], ['Wohnen', 3.4, 6.6, 0, -120], ['Küche', 6.0, 2.9, 0, -45],
    ['Eltern', 0.8, 9.0, 0, 30], ['Bad EG', 6.2, 7.3, 0, 10], ['HAR', 5.0, 9.3, 0, 30], ['Keller', 5.0, 4.9, -2.54, 180],
    ['Flur DG', 4.6, 7.0, 2.85, -90], ['Kind I', 2.3, 6.4, 2.85, 90], ['Kind II', 2.6, 4.2, 2.85, -100], ['Kind III', 6.0, 3.6, 2.85, -80],
    ['Bad DG', 5.6, 8.4, 2.85, 60], ['Terrasse', 3.0, -2.2, -0.15, 90], ['Garten Süd', -6.5, 3.5, -0.7, 20],
  ];

  Object.assign(H, { FL, CEIL, W, L, roofOut, roofIn, K, walls, rooms, stairs, rails, furn, tables, places, ID, IDH });
}

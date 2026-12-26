// 3B sahne: arena, birim animasyonları, efektler. Oyun durumunu yalnızca okur.
const Stage = (() => {
  const T = THREE, { sin, cos, PI, max, min, abs, atan2, hypot, random: R } = Math, { STAT, CARDS, H, BRIDGES } = Sim, { TEAM, lin } = Models;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, rnd = (a, b) => a + R() * (b - a), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const wx = x => x - 9, wz = y => y - 15;
  let gl, scene, cam, W = 1, Hh = 1, time = 0, shake = 0, pts, water, boom, camBase = new T.Vector3(), zones = [], ringG, ghost, clouds = [];
  const units = new Map(), dead = [], shots = new Map(), ruins = [], seen = new WeakSet(), rings = [], slashes = [], scorch = [], P = [], C = [];
  const bridgeY = (x, y) => abs(y - 15) < 1.9 && BRIDGES.some(b => abs(x - b) < 1.6) ? .32 * cos((y - 15) / 1.9 * PI / 2) : 0;

  function canvasTex(w, h, fn) { const k = document.createElement('canvas'); k.width = w; k.height = h; fn(k.getContext('2d'), w, h); const t = new T.CanvasTexture(k); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }

  function init(canvas) {
    gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(15, 1, 20, 220);
  }
  function lights(s, box = 17) {
    s.add(new T.HemisphereLight('#e6f1ff', '#6b5a6a', .5)); const d = new T.DirectionalLight('#ffeccb', 1.0); d.position.set(-9, 20, 9); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -box * .75, right: box * .75, top: box, bottom: -box, near: 1, far: 50 }); d.shadow.bias = -.0006; d.shadow.normalBias = .03; s.add(d);
    const b = new T.DirectionalLight('#7fb6ff', .38); b.position.set(8, 6, -14); s.add(b);
  }

  // Kart resimleri: aynı modeller, küçük stüdyoda
  function portraits() {
    const s = new T.Scene(), c = new T.PerspectiveCamera(26, 1, .1, 50), out = {}; lights(s, 5); gl.setPixelRatio(1); gl.setSize(256, 256, false); gl.setClearColor(0, 0);
    const look = { sovalye: [5.4, 1.25, -.45], okcu: [4.5, 1.05, -.6], dev: [8.7, 1.75, -.35], iskelet: [3.4, .72, -.35], tank: [5.1, .72, -.75], ejder: [6.3, .75, -.55], top: [4.7, .62, -.8], ates: [4, .1, 0] };
    for (const k in CARDS) {
      const g = new T.Group(), [d, y, ry] = look[k];
      if (k === 'ates') { const f = Models.mesh(Models.geo('ates'), Models.mat.clone()); f.material.emissive = lin('#ff4a00'); f.material.emissiveIntensity = .5; f.position.set(.25, -.15, 0); g.add(f); [['#e2431e', 1, 0], ['#ff8a22', .75, .2], ['#ffd84a', .45, .4]].forEach(([c, r, z]) => { const o = new T.Mesh(new T.ConeGeometry(.62 * r, 1.9 * r, 12), new T.MeshBasicMaterial({ color: lin(c) })); o.position.set(-.3 + z * .2, .42 - z * .3, -.5 + z); o.rotation.z = .72; g.add(o); }); }
      else for (const [x, z] of k === 'iskelet' ? [[0, .3], [-.6, -.5], [.6, -.5]] : [[0, 0]]) { const u = Models.rig(k, 0); g.add(u.g); u.g.position.set(x, 0, z); const p = u.P; if (p.aR && k !== 'okcu') { p.aR.rotation.x = k === 'dev' ? -2.5 : -1.5; p.aL.rotation.x = -.5; p.aR.rotation.z = .3; } if (p.wL) { p.wL.rotation.z = -.5; p.wR.rotation.z = .5; } if (k === 'okcu') p.aR.position.z = -.12; }
      g.rotation.y = -ry; s.add(g); c.position.set(0, y + d * .22, d); c.lookAt(0, y, 0); gl.render(s, c);
      const o = out[k] = document.createElement('canvas'); o.width = o.height = 256; o.getContext('2d').drawImage(gl.domElement, 0, 0); s.remove(g);
    }
    return out;
  }

  function arena() {
    scene.background = lin('#5d9a3c'); lights(scene);
    let sd = 11; const q = () => (sd = sd * 16807 % 2147483647) / 2147483647, { ball, cyl, box, put } = Models.h;
    const tex = canvasTex(1024, 800, (c, w, h) => { // çim damalı zemin + taş yol
      const U = w / 19, r = (x, y, a, b, k, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, a, b, k); c.fill(); };
      for (let j = 0; j < 15; j++) for (let i = 0; i < 19; i++) { c.fillStyle = (i + j) % 2 ? '#8cc152' : '#7fb548'; c.fillRect(i * U, j * U, U + 1, U + 1); }
      for (let i = 0; i < 1500; i++) { const x = q() * w, y = q() * h; c.strokeStyle = q() < .5 ? '#b1e36a66' : '#5f9c2f66'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + q() * 4 - 2, y - 5 - q() * 5); c.stroke(); }
      const path = (x, y, a, b) => { r(x * U - 9, y * U - 9, a * U + 18, b * U + 18, 22, '#5f9c2f'); r(x * U - 3, y * U - 3, a * U + 6, b * U + 6, 18, '#a08762'); for (let j = 0; j < b / .62; j++) for (let i = -1; i < a / .85; i++) { const X = max(x, x + i * .85 + (j % 2) * .42), E = min(x + a, x + (i + 1) * .85 + (j % 2) * .42); if (E - X < .15) continue; const v = q(); r(X * U + 2, (y + j * .62) * U + 2, (E - X) * U - 4, .62 * U - 4, 8, v < .3 ? '#e2cfa8' : v < .7 ? '#d6c097' : '#cbb387'); r(X * U + 4, (y + j * .62) * U + 3, (E - X) * U - 10, 4, 2, '#fff3d670'); } };
      path(8.3, 11, 2.4, 1.86); path(2.4, 10.54, 14.2, 2.48); for (const b of BRIDGES) path(b - .7, 0, 2.4, 11.2);
      for (const [x, y, R0] of [[4, 8.2, 2.05], [15, 8.2, 2.05], [9.5, 11.4, 2.7]]) { for (const [k, f] of [[1, '#5f9c2f'], [.95, '#a08762'], [.9, '#e2cfa8'], [.72, '#c4ab80']]) { c.fillStyle = f; c.beginPath(); c.arc(x * U, y * U, R0 * U * k, 0, 7); c.fill(); } }
      for (let i = 0; i < 46; i++) { const x = q() * w, y = q() * h; c.fillStyle = ['#fff', '#ffe25a', '#ff9ac8'][i % 3]; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + cos(k * 1.26) * 4, y + sin(k * 1.26) * 4, 2.8, 0, 7); c.fill(); } c.fillStyle = '#f2a01e'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
      const g = c.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, '#fff6b066'); g.addColorStop(1, '#fff6b000'); c.fillStyle = g; c.fillRect(0, 0, w, 60);
    });
    for (const s of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(19, 14.84), new T.MeshStandardMaterial({ map: tex, roughness: .9 })); p.rotation.set(-PI / 2, 0, s < 0 ? PI : 0); p.position.set(0, .012, s * (1.05 + 7.42)); p.receiveShadow = true; scene.add(p); }
    // sabit dekor tek modelde
    const tree = (x, z, k, a) => { cyl(.16 * k, .24 * k, 1.1 * k, '#7a4a2a', x, .4 * k, z); for (const [dx, y, dz, r] of [[0, 1.7, 0, .95], [-.55, 1.35, .3, .62], [.55, 1.3, .2, .66], [.1, 2.3, -.1, .62]]) put(new T.IcosahedronGeometry(r * k, 2), a, x + dx * k, y * k, z + dz * k, 0, q() * 3, 0, 1, .92, 1, .55, 1.25); };
    const pine = (x, z, k) => { cyl(.14 * k, .2 * k, .8 * k, '#7a4a2a', x, .3 * k, z); for (let i = 0; i < 3; i++) put(new T.ConeGeometry((1.05 - i * .24) * k, 1.25 * k, 9), '#3f8f4a', x, (1.1 + i * .7) * k, z, 0, i, 0, 1, 1, 1, .5, 1.3); };
    const rock = (x, y, z, k) => put(new T.DodecahedronGeometry(k, 0), q() < .5 ? '#a99b93' : '#c2b4a6', x, y, z, q() * 3, q() * 3, 0, 1, .75, 1);
    const st = Models.mesh(Models.build(() => {
      for (const s of [-1, 1]) {
        box(19.2, 1.2, 14.9, '#8b5a36', 0, -.6, s * 8.48, 0, 0, 0, .12); box(60, 1.2, 30, '#5a9440', 0, -.75, s * 16.2, 0, 0, 0, .1);
        for (let i = 0; i < 46; i++) { const x = -14 + i * .63 + q() * .3; if (BRIDGES.every(b => abs(wx(b) - x) > 1.85)) rock(x, -.5 + q() * .1, s * .98, .24 + q() * .2); }
        for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const z = s * (2.2 + i * 1.6), x = e * 9.8; box(.24, .95, .24, '#8a5630', x, .42, z, 0, 0, 0, .06); put(new T.ConeGeometry(.17, .2, 4), '#d79a5b', x, .98, z, 0, PI / 4); if (i < 8) for (const y of [.35, .66]) box(.1, .13, 1.6, '#c08248', x, y, z + s * .8, 0, 0, 0, .04); }
        for (let i = 0; i < 20; i++) { const x = -9.2 + i * .97; box(.92, .8 + (i % 2) * .22, .5, i % 2 ? '#cdbfae' : '#b7a797', x, .3, s * 16.05); }
      }
      for (let i = 0; i < 44; i++) { const e = i % 2 ? 1 : -1, z = -21 + i * .92; if (abs(z) < 2.4) continue; const x = e * (12 + q() * 3), k = .8 + q() * .5; i % 3 ? tree(x, z, k, ['#58a83a', '#79bd3f', '#e2923a', '#4b9a48'][Math.floor(q() * 4)]) : pine(x, z, k * 1.1); }
      for (let i = 0; i < 16; i++) { const x = -12 + i * 1.6; (i % 3 ? tree : pine)(x, -18.6 - q() * 2, .95 + q() * .3, i % 2 ? '#58a83a' : '#79bd3f'); }
      for (const b of BRIDGES) { // kemerli köprü
        const x = wx(b); for (let i = 0; i < 10; i++) { const z = -1.75 + i * .39; box(3.3, .16, .35, i % 2 ? '#d39a5c' : '#bd8147', x, bridgeY(b, z + 15) - .02, z, z * .16, 0, 0, .05); }
        for (const e of [-1, 1]) { for (const z of [-1.8, 0, 1.8]) { const y = bridgeY(b, z + 15) * .99; cyl(.15, .17, 1.15, '#7d4a28', x + e * 1.72, y + .3, z); ball(.19, '#ffc531', x + e * 1.72, y + .92, z); } for (const z of [-.9, .9]) box(.12, .14, 1.85, '#a5683a', x + e * 1.72, .72, z, z * .19, 0, 0, .05); }
      }
      for (const [x, z] of [[-9.9, -.3], [-1.6, .4], [1.8, -.4], [9.5, .3], [-12, .4], [12.2, -.2]]) { rock(x, -.55, z, .36); cyl(.3, .3, .05, '#6dbb45', x + .8, -.42, z + .3); }
    }), Models.mat); scene.add(st);
    water = new T.Mesh(new T.PlaneGeometry(60, 3), new T.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform float t;varying vec2 p;void main(){float e=abs(p.y);vec2 q=p*vec2(1.1,2.4)+vec2(t*.9,0.);float a=sin(q.x+sin(q.y*1.7+t))+sin(q.y*2.1-q.x*.7+sin(q.x*1.3)*1.4);float l=smoothstep(.12,.0,abs(a-.5))*.55+smoothstep(.07,.0,abs(a+.9))*.3;float f=smoothstep(.72+.1*sin(p.x*2.6+t*2.),.98,e);vec3 c=mix(vec3(.13,.72,.85),vec3(.05,.45,.72),smoothstep(1.,-.6,p.y));gl_FragColor=vec4(mix(c+l*.45,vec3(.93,1.,1.),f*.85),1.);}' }));
    water.rotation.x = -PI / 2; water.position.y = -.42; scene.add(water);
    const soft = canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffffffb0'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    const flat = (g, o) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o })); m.rotation.x = -PI / 2; scene.add(m); return m; };
    for (let i = 0; i < 2; i++) clouds.push(flat(new T.PlaneGeometry(13, 8), { map: soft, color: lin('#15321a'), opacity: .2 }));
    for (let i = 0; i < 2; i++) { const z = flat(new T.PlaneGeometry(1, 1), { color: lin('#ff2f3f'), opacity: .26 }); z.visible = false; zones.push(z); }
    ringG = flat(new T.RingGeometry(.93, 1, 48), { color: 0xffffff, opacity: .95, depthTest: false }); ringG.renderOrder = 5; const f = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ transparent: true, opacity: .2, depthWrite: false, depthTest: false })); ringG.add(f); ringG.visible = false;
    for (let i = 0; i < 24; i++) { const m = flat(new T.RingGeometry(.72, 1, 40), { blending: T.AdditiveBlending, opacity: 0 }); m.visible = false; rings.push(m); }
    for (let i = 0; i < 6; i++) { const m = flat(new T.PlaneGeometry(2, 2), { map: soft, color: lin('#1d0f0c') }); m.visible = false; scorch.push(m); }
    const arc = new T.RingGeometry(.5, 1, 32, 1, 0, 2.6), ac = new Float32Array(arc.attributes.position.count * 3); for (let i = 0; i < ac.length / 3; i++) { const x = arc.attributes.position.getX(i), y = arc.attributes.position.getY(i), j = clamp(atan2(y, x) / 2.6), k = j ** 1.6 * min(1, (1 - j) * 7) * (hypot(x, y) > .8 ? 1 : 0); ac.set([k, k * .92, k * .7], i * 3); } arc.setAttribute('color', new T.BufferAttribute(ac, 3)); arc.rotateX(-PI / 2);
    for (let i = 0; i < 16; i++) { const m = new T.Mesh(arc, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })); m.visible = false; scene.add(m); slashes.push(m); }
    boom = new T.PointLight('#ff8a30', 0, 11, 1.6); scene.add(boom);
    // parçacıklar: tek çizim çağrısı, toplamalı + normal karışım birlikte
    const atlas = canvasTex(512, 128, c => {
      const g = (x, s) => { const k = c.createRadialGradient(x, 64, 0, x, 64, 62); s.forEach(([a, b]) => k.addColorStop(a, b)); return k; };
      c.fillStyle = g(64, [[0, '#fff'], [.25, '#ffffffb0'], [1, '#ffffff00']]); c.fillRect(0, 0, 128, 128);
      for (const [x, y, r] of [[172, 74, 34], [212, 74, 36], [192, 48, 38], [192, 84, 34]]) { c.fillStyle = '#b9b0b8'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } for (const [x, y, r] of [[168, 62, 26], [206, 60, 27], [186, 42, 31]]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i * PI / 10, d = i % 2 ? 22 : i % 4 ? 60 : 46; c.lineTo(320 + cos(a) * d, 64 + sin(a) * d); } c.fill();
      c.beginPath(); c.arc(448, 64, 48, 0, 7); c.fill();
    });
    const N = 600, bg = new T.BufferGeometry(); for (const [n, k] of [['position', 3], ['tint', 4], ['info', 4]]) { const a = new T.BufferAttribute(new Float32Array(N * k), k); a.usage = T.DynamicDrawUsage; bg.setAttribute(n, a); }
    pts = new T.Points(bg, new T.ShaderMaterial({ uniforms: { map: { value: atlas }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 tint;attribute vec4 info;uniform float k;varying vec4 c;varying vec4 i;void main(){c=tint;i=info;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=info.x*k/-m.z;}',
      fragmentShader: 'uniform sampler2D map;varying vec4 c;varying vec4 i;void main(){vec2 p=gl_PointCoord-.5;float s=sin(i.z),o=cos(i.z);p=mat2(o,-s,s,o)*p+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)discard;vec4 t=texture2D(map,vec2((p.x+i.y)/4.,1.-p.y));float a=t.a*c.a;gl_FragColor=vec4(t.rgb*c.rgb*a,a*(1.-i.w));}' })); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
    const cm = new T.InstancedMesh(Models.geo('chunk'), Models.mat, 90); cm.castShadow = true; cm.frustumCulled = false; for (let i = 0; i < 90; i++) cm.setColorAt(i, lin('#fff')); scene.add(cm); C.mesh = cm;
  }

  // ---- efekt yardımcıları (dünya koordinatı) ----
  const GLOW = 0, PUFF = 1, STAR = 2, DOT = 3;
  const emit = (k, x, y, z, o) => { if (P.length < 600) { const p = { k, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, t: 0, life: .4, r: .5, r2: null, a: rnd(0, 6), col: '#fff', add: k === GLOW ? 1 : 0, op: 1, ...o }; p.c = new T.Color(p.col); P.push(p); } };
  const many = (n, k, x, y, z, v, o) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, s = rnd(.4, 1) * v; emit(k, x, y, z, { vx: cos(a) * s, vz: sin(a) * s, vy: rnd(.3, 1) * v, ...o(i) }); } };
  const dust = (x, z, n, r, y = .15) => many(n, PUFF, x, y, z, 2.2, () => ({ vy: rnd(.3, 1), drag: 4, r: r * .5, r2: r * 1.3, life: rnd(.35, .6), col: '#efe0bd', op: .85 }));
  const pool = (a, f) => { const m = a.find(m => !m.visible) || a[0]; m.visible = true; m.t = 0; f(m); };
  const ring = (x, z, r, col, life = .4, y = .08) => pool(rings, m => { m.position.set(x, y, z); m.r = r; m.life = life; m.material.color.copy(lin(col)); });
  const chunks = (n, x, y, z, v, cols, s) => { for (let i = 0; i < n && C.length < 90; i++) { const a = R() * 6.28, q = rnd(.3, 1) * v; C.push({ x, y: y + R() * 1.5, z, vx: cos(a) * q, vz: sin(a) * q, vy: rnd(.5, 1.2) * v, rx: R() * 6, ry: R() * 6, w: rnd(-9, 9), s: rnd(.4, 1) * s, t: 0, life: rnd(.9, 1.6), c: lin(cols[i % cols.length]) }); } };
  const hit = (x, y, z, r) => { emit(STAR, x, y, z, { r: r * .8, r2: r * 1.7, life: .14, col: '#fff6c4', add: 1 }); emit(GLOW, x, y, z, { r: r * 3, life: .18, col: '#ffb545' }); many(6, DOT, x, y, z, 4.5, i => ({ r: .15, r2: .04, g: 12, life: .32, col: i % 2 ? '#fff' : '#ffd24a' })); };
  const quake = a => { if (!calm) shake = max(shake, a); };
  const flash = (x, y, z, a) => { boom.position.set(x, y, z); boom.intensity = a; };

  // ---- birim pozları: w yürüme, m yürüme miktarı, up gerilme 0..1, hit vuruştan sonra 1..0, n kaçıncı vuruş ----
  const chop = (up, h, rest, top, low) => h > 0 ? lerp(rest, low, h) : lerp(rest, top, up);
  const POSE = {
    sovalye(p, w, m, up, h, n) {
      const s = sin(w) * m; p.lL.rotation.x = s * .9; p.lR.rotation.x = -s * .9; p.body.position.y = .55 + abs(cos(w)) * .1 * m; p.body.rotation.set(.16 * m + h * .35 - up * .22, 0, s * .06);
      if (n % 2) { p.aR.rotation.set(-1.25, 0, 0); p.aR.rotation.z = chop(up, h, .2, 1.5, -.9); p.body.rotation.y = chop(up, h, 0, -.8, .9); } else p.aR.rotation.set(chop(up, h, -.55 - s * .3, -2.9, -.15), 0, .15);
      p.aL.rotation.set(-.5 + s * .3 - up * .5, 0, -.15); p.cape.rotation.x = .12 + m * (.55 + sin(w * 2) * .14) + h * .5; p.head.rotation.set(-.1 * m, sin(time * 1.3) * .15 * (1 - m), 0);
    },
    okcu(p, w, m, up, h) {
      const s = sin(w) * m; p.lL.rotation.x = s; p.lR.rotation.x = -s; p.body.position.y = .5 + abs(cos(w)) * .08 * m; p.body.rotation.x = -up * .12 + h * .1; p.head.position.y = .56 + sin(time * 3) * .01;
      p.aR.position.z = -up * .3 + h * .1; p.arrow.visible = h < .4; p.arrow.position.z = .1 - up * .26; p.aL.rotation.x = -h * .5 + (1 - up) * .25 * (h > 0 ? 0 : 1); p.aL.position.z = h * -.12;
    },
    dev(p, w, m, up, h, n) {
      const s = sin(w) * m; p.lL.rotation.x = s * .6; p.lR.rotation.x = -s * .6; p.body.position.y = .8 + abs(cos(w)) * .13 * m + up * .15 - h * .2; p.body.rotation.set(.08 * m - up * .28 + h * .45, s * .16, cos(w) * .07 * m);
      const L = n % 3 === 2, a = chop(up, h, -.15 + s * .5, -3, -.75), b = chop(up, h, -.15 - s * .5, -.6, .4), r = n % 3 === 1; p.aR.rotation.set(L || !r ? a : b, 0, L ? -.25 * (up + h) : .16); p.aL.rotation.set(L || r ? chop(up, h, -.15 - s * .5, -3, -.75) : b, 0, L ? .25 * (up + h) : -.16); p.head.rotation.set(-up * .25 + h * .2, 0, -s * .08);
    },
    iskelet(p, w, m, up, h) {
      const s = sin(w) * m; p.lL.rotation.x = s * 1.15; p.lR.rotation.x = -s * 1.15; p.body.position.y = .4 + abs(cos(w)) * .12 * m; p.body.rotation.set(.25 * m + h * .5, 0, s * .15); p.head.rotation.set(-.2 * m, 0, sin(w * .5 + 1) * .2); p.aR.rotation.x = chop(up, h, -1 - s * .6, -2.8, -.7); p.aL.rotation.x = -1.4 + s * .8;
    },
    tank(p, w, m, up, h) {
      const j = sin(w * 3) * .03 * m; p.body.position.y = .34 + j + up * -.05; p.body.rotation.set(-h * .22 + up * .07, 0, j); p.gun.position.z = .36 - h * .34 - up * .06; p.gun.scale.set(1 + up * .18, 1 + up * .18, 1 - up * .12); p.key.rotation.z = w * .8 + up * 3; p.head.position.y = .78 + abs(j); p.lL.position.y = p.lR.position.y = .3 - j;
    },
    ejder(p, w, m, up, h) {
      const f = sin(time * 9), d = .5 + sin(time * 9 - .9) * .1; p.wL.rotation.z = -(.25 + f * .65); p.wR.rotation.z = .25 + f * .65; p.body.position.y = d - f * .06; p.body.rotation.x = .16 * m - up * .3 + h * .3; p.tail.rotation.set(sin(time * 4) * .2, sin(time * 2.6) * .4, 0); p.head.rotation.x = -up * .55 + h * .28; p.head.position.z = .42 - up * .18 + h * .24; p.jaw.rotation.x = .08 + max(up * .3, h * .8);
    },
    top(p, w, m, up, h) { p.gun.position.z = -h * .38; p.gun.rotation.x = -.18 - h * .25 + up * .05; p.gun.scale.set(1 + up * .16 + h * .1, 1 + up * .16 + h * .1, 1 - up * .1); p.head.position.y = .44 - h * .05; },
    kral(p, w, m, up, h, n, asleep, joy) { p.open.visible = !asleep; p.shut.visible = !!asleep; p.head.rotation.set(asleep ? .35 + sin(time * 1.6) * .08 : -h * .3, asleep ? .1 : sin(time) * .15, asleep ? .2 : 0); const c = joy ? -2.7 + sin(time * 12) * .4 : 0; p.aR.rotation.x = joy ? c : up * -.8 - h * 1.6; p.aL.rotation.x = c; p.body.scale.y = 1 + sin(time * (asleep ? 1.6 : 3)) * .03; },
  };
  POSE.kral.off = 1;

  function sync(S, a, dt) {
    const ids = new Map(S.ents.map(e => [e.id, e]));
    for (const e of S.ents) {
      const s = STAT[e.type]; let u = units.get(e.id);
      if (!u) { u = s.tower ? Models.towerRig(e.type, e.side) : Models.rig(e.type, e.side); u.yaw = e.side ? 0 : PI; u.atk = e.atk; u.hp = e.hp; u.n = e.id; u.mv = 0; u.land = s.tower || S.t - e.born > .3; u.squash = 0; u.side = e.side; units.set(e.id, u); scene.add(u.g); if (!s.tower) { const d = new T.Mesh(ringGeo ||= new T.RingGeometry(.82, 1, 28), ringMat[e.side] ||= new T.MeshBasicMaterial({ color: lin(TEAM[e.side].l), transparent: true, opacity: .75, depthWrite: false })); d.rotation.x = -PI / 2; d.scale.setScalar(s.r * 1.25); scene.add(d); u.mark = d; } }
      const x = wx(lerp(e.px, e.x, a)), z = wz(lerp(e.py, e.y, a)), t = ids.get(e.target), age = S.t - e.born;
      const near = t && hypot(t.x - e.x, t.y - e.y) - s.r - STAT[t.type].r <= s.range + .1, h = e.atk < .34 ? (1 - e.atk / .34) ** 1.6 : 0, up = !h && near && e.wait <= 0 && !e.asleep && e.cd < .32 ? Math.sin((1 - max(0, e.cd) / .32) * PI / 2) : 0;
      u.mv = lerp(u.mv, e.moving ? 1 : 0, min(1, dt * 12));
      let want = u.yaw; if (e.moving && !near) { if (hypot(e.x - e.px, e.y - e.py) > .004) want = atan2(e.x - e.px, e.y - e.py); } else if (t && !e.asleep) want = atan2(t.x - e.x, t.y - e.y);
      u.yaw += atan2(sin(want - u.yaw), cos(want - u.yaw)) * min(1, dt * 11);
      u.w = (u.w || e.id) + dt * s.speed * (e.type === 'dev' ? 5.2 : e.type === 'iskelet' ? 8 : 7) * u.mv;
      const gy = s.fly ? 1.55 + sin(time * 2.2 + e.id) * .12 : s.tower ? 0 : bridgeY(e.x, e.y), fall = s.tower ? 0 : max(0, 1 - age / .3);
      if (!u.land && age >= .3) { u.land = 1; u.squash = 1; const big = e.type === 'dev'; ring(x, z, s.r * (big ? 4 : 3), TEAM[e.side].l, .45); dust(x, z, e.type === 'iskelet' ? 2 : 9, s.r * .9); if (big) { quake(.5); chunks(6, x, 0, z, 4, ['#8b5a36', '#6aa83a'], .35); } }
      if (e.hp < u.hp - 25 && u.land) { u.hurt = 1; if (!s.tower) u.squash = max(u.squash, .5); if (s.tower) chunks(2, x + rnd(-.8, .8), 1.4, z + rnd(-.6, .6), 3, ['#cdbfae', '#a39384'], .3); } u.hp = e.hp;
      u.hurt = max(0, (u.hurt || 0) - dt * 7); u.squash = max(0, u.squash - dt * 3.4); u.m.emissive.setRGB(1, 1 - .25 * u.hurt, .8); u.m.emissiveIntensity = u.hurt * (s.tower ? .22 : .75);
      const c = cos(u.yaw), n = sin(u.yaw), melee = !s.bld && !s.shot, push = melee ? h * .45 - up * .16 : s.bld ? 0 : -h * .2;
      if (e.atk < u.atk) { u.n++; strike(e, s, u, x, z, n, c, t); } u.atk = e.atk;
      if (s.tower) {
        const G = u.guard, top = G.g.position.y; G.g.rotation.y = u.yaw; const joy = S.over && S.winner === e.side; POSE[G.type](G.P, 0, 0, up, h, 0, e.asleep, joy); if (joy) G.g.position.y = (e.type === 'ana' ? 3.05 : 2.65) + abs(sin(time * 8)) * .35;
        if (G.gun) { G.gun.g.rotation.y = u.yaw; G.gun.g.position.set(n * .95, 2.92, c * .95); POSE.top(G.gun.P, 0, 0, up, h); G.g.position.x = -n * .35; G.g.position.z = -c * .35; if (e.asleep && R() < dt * .9) emit(GLOW, x + .5, 5.2, z, { vy: .8, vx: .3, r: .5, life: 1.2, col: '#bfe4ff' }); }
        u.g.position.set(x + sin(time * 70) * u.hurt * .05, 0, z);
        const hp = e.hp / s.hp; if (hp < .5 && R() < dt * (hp < .25 ? 16 : 8)) { const dx = rnd(-.9, .9); emit(PUFF, x + dx, 3, z, { vy: 2, vx: .5, r: .5, r2: 1.5, life: 1.2, col: '#5a4b57', op: .7 }); emit(GLOW, x + dx, 2.7, z + .3, { vy: 1.5, r: 1.3, r2: .3, life: .45, col: '#ff7a1e' }); }
      } else {
        POSE[e.type](u.P, u.w, u.mv, up, h, u.n);
        const q = sin(u.squash * PI) * .32 * (u.squash > .5 ? 1 : -.5), st = fall ? .35 : 0; u.g.scale.set(1 + q - st * .5, 1 - q + st, 1 + q - st * .5).multiplyScalar(BIG[e.type] || 1.22);
        if (S.over && S.winner === e.side) u.g.scale.y *= 1 + abs(sin(time * 8 + e.id)) * .1;
        u.g.position.set(x + n * push, gy + fall * fall * 7 + (S.over && S.winner === e.side ? abs(sin(time * 8 + e.id)) * .6 : 0), z + c * push); u.g.rotation.y = u.yaw; u.mark.position.set(x, bridgeY(e.x, e.y) + .07, z);
        if (e.type === 'dev' && u.mv > .5) { const f = Math.floor(u.w / PI); if (f !== u.f) { u.f = f; dust(x + rnd(-.4, .4), z, 4, .45); quake(.12); } } else if (u.mv > .5 && !s.fly && s.r >= .5 && R() < dt * 6) emit(PUFF, x, .1, z, { vy: .6, r: .15, r2: .5, life: .4, col: '#efe0bd', op: .7 });
      }
    }
    for (const [id, u] of units) if (!ids.has(id)) { units.delete(id); if (u.mark) scene.remove(u.mark); if (S.ents.length) { u.t = 0; u.vx = -sin(u.yaw) * 2.4; u.vz = -cos(u.yaw) * 2.4; u.x = u.g.position.x; u.y0 = u.g.position.y; u.z = u.g.position.z; dead.push(u); } else kill(u); }
    // ölüm: birim savrulup döner, kule çöker
    for (let i = dead.length; i--;) { const u = dead[i]; u.t += dt; const tw = !!u.guard, L = tw ? .9 : u.type === 'dev' ? .75 : .5, q = u.t / L; if (q >= 1) { kill(u); dead.splice(i, 1); continue; }
      if (tw) { u.g.position.set(u.x + sin(u.t * 60) * .08, -q * q * 4.6, u.z); u.g.rotation.z = q * .3; if (R() < dt * 40) emit(PUFF, u.x + rnd(-1.6, 1.6), .3, u.z + rnd(-1.2, 1.4), { vy: 1.5, r: .6, r2: 1.9, life: .7, col: '#e6d8c0' }); }
      else { u.g.position.set(u.x + u.vx * u.t, u.y0 + (u.y0 > 1 ? -u.y0 * q : 6 * u.t - 14 * u.t * u.t > -u.y0 ? 6 * u.t - 14 * u.t * u.t : 0), u.z + u.vz * u.t); u.g.rotation.x = -q * 1.7; u.g.scale.setScalar((BIG[u.type] || 1.22) * (q > .6 ? 1 - (q - .6) / .4 : 1)); u.m.emissiveIntensity = max(0, .7 - q); } }
    const alive = new Set(S.ents.filter(e => STAT[e.type].tower).map(e => e.side + e.type + e.x));
    for (const r of ruins) r.visible = !alive.has(r.key) && !dead.some(u => u.guard && abs(u.x - r.position.x) < .1 && abs(u.z - r.position.z) < .1 && u.t < .55);
  }
  const BIG = { dev: 1.12, top: 1.1, tank: 1.15 };
  let ringGeo; const ringMat = [];
  const kill = u => { scene.remove(u.g); u.m.dispose(); };

  function strike(e, s, u, x, z, n, c, t) {
    if (e.type === 'sovalye' || e.type === 'iskelet') pool(slashes, m => { const k = e.type === 'sovalye', side = u.n % 2; m.life = .22; m.position.set(x + n * .45, k ? .95 : .55, z + c * .45); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.yaw = u.yaw - PI / 2 - 1.3; m.tilt = k && !side ? 1.15 : .15; m.scale.setScalar(k ? 1.9 : .95); m.k = k; });
    if (e.type === 'dev') { const X = x + n * 1.7, Z = z + c * 1.7; ring(X, Z, 2.6, '#ffe9b0', .4); emit(GLOW, X, .5, Z, { r: 3, life: .2, col: '#ffc860' }); dust(X, Z, 10, .7); chunks(7, X, 0, Z, 4.5, ['#8b5a36', '#cdbfae'], .35); quake(.45); }
    if (s.shot === 'gulle') { const y = s.tower ? 3.4 : e.type === 'top' ? 1.1 : 1.15, d = s.tower ? 2 : 1.2, X = x + n * d, Z = z + c * d; emit(STAR, X, y, Z, { r: 1.1, r2: 1.8, life: .1, col: '#fff0a0', add: 1 }); emit(GLOW, X, y, Z, { r: 3.4, life: .16, col: '#ff9a2e' }); many(6, PUFF, X, y, Z, .6, () => ({ vx: n * rnd(1, 4), vz: c * rnd(1, 4), vy: rnd(.2, 1), drag: 4, r: .35, r2: 1.05, life: rnd(.35, .7), col: '#ece6ea' })); flash(X, y, Z, 1.6); }
    if (e.type === 'ejder') { const X = x + n * 1.2, Z = z + c * 1.2; many(6, GLOW, X, 2.3, Z, .6, () => ({ vx: n * 4, vz: c * 4, r: .9, r2: .2, life: .22, col: '#ff8a22' })); }
  }

  function impacts(S) {
    for (const f of S.fx) if (!seen.has(f)) {
      seen.add(f); const x = wx(f.x), z = wz(f.y), r = f.r;
      if (f.k === 'vur') hit(x, .9, z, max(.55, r * 1.2));
      if (f.k === 'toz') { dust(x, z, 7, r * 1.2, .6); emit(GLOW, x, .8, z, { vy: 2.6, r: 1.4, r2: .3, life: .6, col: '#d86bff' }); many(3, DOT, x, .8, z, 1, () => ({ vy: 2.6, r: .2, r2: .05, life: .6, col: '#ee7bff', add: 1 })); chunks(r < .4 ? 3 : 2, x, .4, z, 3.5, r < .4 ? ['#fbf3df'] : ['#c3cedd', '#a5683a'], .28); }
      if (f.k === 'patla') {
        const B = r > 2; emit(GLOW, x, .8, z, { r: r * 3.4, r2: r * 4.4, life: B ? .5 : .25, col: '#ff8a22' }); emit(STAR, x, .8, z, { r: r * 1.6, r2: r * 2.6, life: .15, col: '#fffbe0', add: 1 }); ring(x, z, r * 1.25, '#ffd070', .45); if (B) ring(x, z, r * 1.7, '#ff6a1e', .7);
        many(B ? 24 : 8, PUFF, x, .5, z, r * 2.6, i => ({ drag: 3.5, r: r * .3, r2: r * rnd(.55, .95), life: rnd(.35, .85), col: ['#ffb02e', '#ff7a1e', '#e2431e', '#5a4450'][i % 4] })); many(B ? 26 : 6, DOT, x, .4, z, r * 4, i => ({ g: 16, r: .22, r2: .05, life: rnd(.5, .9), col: i % 2 ? '#ffe06a' : '#ff7a1e', add: 1 }));
        if (B) { flash(x, 2, z, 5); quake(1.3); chunks(16, x, .2, z, 7, ['#5a3a28', '#8b5a36', '#3b2a26'], .5); pool(scorch, m => { m.position.set(x, .05, z); m.scale.setScalar(r * 1.05); m.life = 5; }); }
      }
      if (f.k === 'yikim') { const B = r > 1; quake(B ? 2 : .5); flash(x, 2, z, B ? 6 : 2); emit(GLOW, x, 1.5, z, { r: r * 7, life: .4, col: '#ffc060' }); ring(x, z, r * 4, '#fff0c0', .7); chunks(B ? 40 : 10, x, 1, z, B ? 8 : 5, ['#cdbfae', '#a39384', '#ddd0bf', '#a5683a', '#ffc531'], B ? .95 : .5); many(B ? 34 : 10, PUFF, x, .8, z, r * 3, () => ({ drag: 2.4, r: r * .6, r2: r * 1.7, life: rnd(.7, 1.5), col: '#eadcc4' })); }
    }
  }

  function fly(S, a, dt) {
    const live = new Set(S.shots); for (const [p, o] of shots) if (!live.has(p)) { scene.remove(o); shots.delete(p); }
    for (const p of S.shots) {
      let o = shots.get(p); const F = p.kind === 'ates' || p.kind === 'alev';
      if (!o) { o = Models.mesh(Models.geo(p.kind), F ? (fireMat ||= new T.MeshStandardMaterial({ vertexColors: true, emissive: lin('#ff5a10'), emissiveIntensity: .7 })) : Models.mat); const t = S.ents.find(e => e.id === p.to), s = t && STAT[t.type]; o.end = p.kind === 'ates' ? .2 : s ? s.fly ? 2.1 : s.tower ? 1.7 : .9 : .9; o.lit = p.h > 2 ? 3.4 : p.h > 1 ? 2.3 : 1.1; if (p.kind === 'ates') o.lit = 4; scene.add(o); shots.set(p, o); o.old = null; }
      const all = hypot(p.tx - p.sx, p.ty - p.sy) || 1, x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(hypot(x - p.sx, y - p.sy) / all), at = new T.Vector3(wx(x), lerp(o.lit, o.end, k) + sin(k * PI) * (p.kind === 'ates' ? 6.5 : p.kind === 'alev' ? .2 : all * .13), wz(y));
      if (o.old && at.distanceToSquared(o.old) > 1e-5) o.lookAt(at.clone().multiplyScalar(2).sub(o.old)); o.position.copy(at); o.old = at;
      if (p.kind === 'ates') { o.rotateZ(time * 9); flash(at.x, at.y, at.z, 2.6); for (let i = 0; i < 3; i++) emit(i ? GLOW : PUFF, at.x + rnd(-.3, .3), at.y + rnd(-.3, .3), at.z + rnd(-.3, .3), { r: i ? 2.4 : 1.1, r2: .3, life: rnd(.25, .5), col: i ? '#ff6a1e' : '#ff9a2e' }); }
      else if (F) { emit(GLOW, at.x, at.y, at.z, { r: 1.5, r2: .3, life: .22, col: '#ff7a1e' }); emit(PUFF, at.x, at.y, at.z, { r: .5, r2: .1, life: .25, col: '#ffb02e' }); }
      else if (p.kind === 'gulle') emit(PUFF, at.x, at.y, at.z, { r: .3, r2: .1, life: .25, col: '#f1ecef', op: .7 }); else emit(GLOW, at.x, at.y, at.z, { r: .4, r2: .1, life: .12, col: '#fff2c0' });
    }
  }
  let fireMat;

  function particles(dt) {
    const g = pts.geometry.attributes; let n = 0;
    for (let i = P.length; i--;) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); } }
    for (const p of P) { const q = p.t / p.life, e = 1 - (1 - q) ** 2, d = max(0, 1 - p.drag * dt); p.vy -= p.g * dt; p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vy *= -.4; } g.position.setXYZ(n, p.x, p.y, p.z); g.tint.setXYZW(n, p.c.r, p.c.g, p.c.b, p.op * (1 - q * q)); g.info.setXYZW(n, lerp(p.r, p.r2 ?? p.r, e), p.k, p.a, p.add); n++; }
    pts.geometry.setDrawRange(0, n); for (const k of ['position', 'tint', 'info']) g[k].needsUpdate = true;
    const m = C.mesh, M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), Z = new T.Vector3();
    for (let i = C.length; i--;) { const c = C[i]; c.t += dt; if (c.t > c.life) { C[i] = C[C.length - 1]; C.pop(); } }
    C.forEach((c, i) => { c.vy -= 20 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.s * .2) { c.y = c.s * .2; c.vy *= -.38; c.vx *= .6; c.vz *= .6; c.w *= .6; } c.rx += c.w * dt; c.ry += c.w * .7 * dt; const s = c.s * min(1, (c.life - c.t) * 4); m.setMatrixAt(i, M.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.rx, c.ry, 0)), Z.set(s, s, s))); m.setColorAt(i, c.c); });
    m.count = C.length; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    for (const r of rings) if (r.visible) { r.t += dt; const q = r.t / r.life; if (q >= 1) r.visible = false; else { r.scale.setScalar(r.r * (1 - (1 - q) ** 3) + .01); r.material.opacity = (1 - q) * .9; } }
    for (const s of scorch) if (s.visible) { s.t += dt; const q = s.t / s.life; if (q >= 1) s.visible = false; else s.material.opacity = .75 * (1 - q * q); }
    for (const s of slashes) if (s.visible) { s.t += dt; const q = s.t / s.life; if (q >= 1) s.visible = false; else { s.rotation.set(s.k && s.tilt > 1 ? 0 : 0, s.yaw + (1 - (1 - q) ** 2) * 1.9 - .9, 0); if (s.tilt > 1) { s.rotation.set(0, s.yaw + 1.3, 0); s.rotateX(PI / 2); s.rotateY(1.7 - (1 - (1 - q) ** 2) * 1.9); } s.material.opacity = 1 - q * q; } }
    boom.intensity *= Math.exp(-dt * 7);
  }

  function preview(S, v) {
    const c = v.card && CARDS[v.card]; zones.forEach((z, i) => { z.visible = !!c && !c.spell && !v.quiet; if (z.visible) { const f = Sim.frontier(S, 0, i ? 14 : 3) - .6; z.scale.set(9.2, f + 1, 1); z.position.set(i ? 4.6 : -4.6, .06, wz((f - 1) / 2)); } });
    const g = v.ghost && c, s = c && STAT[v.card]; ringG.visible = !!g && !!(c.spell || s.range > 1);
    if (ringG.visible) { ringG.scale.setScalar(c.spell ? c.radius : s.range); ringG.position.set(wx(v.ghost.x), .12, wz(v.ghost.y)); ringG.material.opacity = .75 + sin(time * 8) * .2; }
    const k = g && !c.spell ? v.card : null; if (ghost && ghost.type !== k) { kill(ghost); ghost = null; }
    if (k) { if (!ghost) { ghost = Models.rig(k, 0); ghost.m.transparent = true; ghost.m.opacity = .72; ghost.m.emissive = lin('#7fc0ff'); ghost.m.emissiveIntensity = .3; scene.add(ghost.g); } ghost.g.position.set(wx(v.ghost.x), (s.fly ? 1.5 : 0) + .15 + sin(time * 6) * .08, wz(v.ghost.y)); ghost.g.rotation.y = PI; ghost.g.scale.setScalar(BIG[k] || 1.22); POSE[k](ghost.P, 0, 0, 0, 0, 0); }
  }

  // Yavaş cihazda kaliteyi kademeli düşür: önce çözünürlük, sonra gölge
  let slow = 0, lastT = 0, n = 0, level = 0, api;
  function adapt() {
    const now = performance.now(), ms = now - lastT; lastT = now; if (ms > 400 || !api.auto) return;
    slow = lerp(slow, ms, .05); if (++n < 80 || slow < 24 || level > 2) return;
    level++; n = 0; slow = 16; if (level < 3) resize(W, Hh, baseDpr); else { gl.shadowMap.autoUpdate = false; scene.traverse(o => { if (o.isDirectionalLight) o.castShadow = false; }); }
  }
  let baseDpr = 1;
  function frame(S, a, dt, v) {
    adapt();
    time += dt; sync(S, a, dt); impacts(S); fly(S, a, dt); particles(dt); preview(S, v);
    water.material.uniforms.t.value = time; clouds.forEach((c, i) => c.position.set((time * .5 + i * 17) % 34 - 17, .09, i ? 7 : -6));
    shake *= Math.exp(-dt * 7); cam.position.copy(camBase); cam.position.x += sin(time * 71) * shake * .28; cam.position.y += cos(time * 83) * shake * .22; gl.render(scene, cam); cam.position.copy(camBase);
  }

  function resize(w, h, dpr) { // kamerayı arena tam sığacak şekilde oturt
    W = w; Hh = h; baseDpr = dpr; dpr *= [1, .75, .55, .55][level]; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix(); const el = 1, need = [[-9.5, 0, 15.9], [9.5, 0, 15.9], [0, 5.6, -12.4]], v = new T.Vector3();
    let lo = 35, hi = 200, tz = 0; for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; let mx, y0, y1; for (let j = 0; j < 6; j++) { cam.position.set(0, sin(el) * d, tz + cos(el) * d); cam.lookAt(0, 0, tz); cam.updateMatrixWorld(); mx = 0; y0 = 9; y1 = -9; for (const p of need) { v.set(...p).project(cam); mx = max(mx, abs(v.x)); y0 = min(y0, v.y); y1 = max(y1, v.y); } tz -= (y0 + y1) / 2 * d * .15; } mx <= 1 && y1 - y0 <= 1.98 ? hi = d : lo = d; }
    camBase.copy(cam.position); pts.material.uniforms.k.value = h * dpr / (2 * Math.tan(cam.fov * PI / 360));
  }
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), tmp = new T.Vector3();
  const pick = (x, y) => { ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / Hh * 2 }, cam); return ray.ray.intersectPlane(plane, tmp) ? { x: tmp.x + 9, y: tmp.z + 15 } : null; };
  const project = (x, y, h) => { tmp.set(wx(x), h, wz(y)).project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * Hh]; };
  function reset() { for (const u of units.values()) { kill(u); if (u.mark) scene.remove(u.mark); } units.clear(); dead.forEach(kill); dead.length = 0; for (const o of shots.values()) scene.remove(o); shots.clear(); P.length = C.length = 0; for (const a of [rings, scorch, slashes]) a.forEach(m => m.visible = false); shake = 0; }
  function start(canvas) { init(canvas); const p = portraits(); arena(); for (const d of [0, 1]) for (const [x, y] of [[3.5, 23.8], [14.5, 23.8], [9, 27]]) { const m = Models.mesh(Models.geo('ruin', d), Models.mat); m.position.set(wx(x), 0, wz(d ? H - y : y)); m.key = d + (x === 9 ? 'ana' : 'yan') + x; m.visible = false; scene.add(m); ruins.push(m); } return p; }
  return api = { auto: true, start, frame, resize, pick, project, reset, info: () => gl.info.render };
})();

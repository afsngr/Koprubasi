// 3B modeller. Her parça küçük şekillerden birleşir, boya ışığı köşe rengine işlenir (altı koyu, üstü açık).
// İleri yön +z, yukarı +y, ölçü 1 = bir kare.
const Models = (() => {
  const T = THREE, TEAM = [{ m: '#2f74ee', d: '#1c46a8', l: '#79b4ff' }, { m: '#e8404a', d: '#9c1f30', l: '#ff938a' }];
  const lin = h => new T.Color(h).convertSRGBToLinear(), { sin, cos, PI, abs, max, min } = Math;
  const STEEL = '#c3cedd', DARK = '#3b3746', GOLD = '#ffc531', WOOD = '#a5683a', WOOD2 = '#6f4224', SKIN = '#f3b98c', BONE = '#fbf3df', STONE = '#cdbfae', STONE2 = '#a39384', INK = '#2a1a2a';
  let list;
  function put(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, lo = .62, hi = 1.14) {
    g.scale(sx, sy, sz); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
    g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, c = lin(col), a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const s = lo + (hi - lo) * (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1); a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); list.push(g);
  }
  const ball = (r, col, x, y, z, sx, sy, sz, n = 14) => put(new T.SphereGeometry(r, n, Math.ceil(n * .7)), col, x, y, z, 0, 0, 0, sx, sy, sz);
  const cyl = (a, b, h, col, x, y, z, rx, ry, rz, n = 14) => put(new T.CylinderGeometry(a, b, h, n), col, x, y, z, rx, ry, rz);
  const cap = (r, h, col, x, y, z, rx, ry, rz) => put(new T.CapsuleGeometry(r, h, 4, 10), col, x, y, z, rx, ry, rz);
  const tor = (r, q, col, x, y, z, rx, ry, rz) => put(new T.TorusGeometry(r, q, 7, 20), col, x, y, z, rx, ry, rz);
  function box(w, h, d, col, x, y, z, rx, ry, rz, r = .07) { // yuvarlak köşeli kutu
    r = min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), q = new T.Vector3();
    const lim = [w / 2 - r, h / 2 - r, d / 2 - r], S = [w / 2, h / 2, d / 2], snap = (a, i) => { const f = a / S[i]; return abs(f) > .9 ? a : abs(f) > .1 ? Math.sign(a) * (lim[i] + r * .35) : 0; };
    for (let i = 0; i < p.count; i++) { v.set(snap(p.getX(i), 0), snap(p.getY(i), 1), snap(p.getZ(i), 2)); q.set(max(-lim[0], min(lim[0], v.x)), max(-lim[1], min(lim[1], v.y)), max(-lim[2], min(lim[2], v.z))); v.sub(q); if (v.lengthSq() < 1e-9) v.set(n.getX(i), n.getY(i), n.getZ(i)); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); }
    put(g, col, x, y, z, rx, ry, rz);
  }
  function merge(gs) {
    let n = 0, m = 0; for (const g of gs) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m); let o = 0, j = 0;
    for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) I[j++] = i + o; else for (let i = 0; i < c; i++) I[j++] = i + o; o += c; }
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(P, 3)); r.setAttribute('normal', new T.BufferAttribute(N, 3)); r.setAttribute('color', new T.BufferAttribute(C, 3)); r.setIndex(new T.BufferAttribute(I, 1)); return r;
  }
  const build = fn => { list = []; fn(); return merge(list); };
  const eyes = (x, y, z, r, w = 1) => { for (const s of [-1, 1]) { ball(r * 1.5, '#ffffff', s * x, y, z, 1, 1.15 * w, .6, 10); ball(r * .85, INK, s * x * .9, y, z + r * .7, 1, 1.2 * w, .6, 8); } };
  const brow = (x, y, z, col, a, w = .2) => { for (const s of [-1, 1]) box(w, .07, .08, col, s * x, y, z, 0, 0, -s * a, .03); };

  // p(ad, [eksen], çizim, üst parça)
  const DEF = {
    sovalye(t, p) {
      p('body', [0, .55, 0], () => { box(.66, .66, .5, t.m, 0, .3, 0, 0, 0, 0, .16); box(.5, .4, .14, STEEL, 0, .4, .22, 0, 0, 0, .07); cyl(.36, .37, .13, WOOD2, 0, .06, 0); box(.18, .16, .08, GOLD, 0, .06, .35); for (const s of [-1, 0, 1]) box(.24, .3, .1, s ? t.d : t.l, s * .22, -.12, .22, -.12); });
      p('cape', [0, .62, -.24], () => { box(.74, 1.02, .07, t.d, 0, -.48, 0); box(.78, .1, .1, GOLD, 0, -.96, 0); box(.2, .3, .09, GOLD, 0, -.45, -.01, 0, 0, .78); }, 'body');
      p('head', [0, .66, 0], () => { ball(.4, STEEL, 0, .3, 0, 1, 1.05, 1, 18); box(.52, .13, .16, INK, 0, .28, .33); ball(.05, '#fff7c0', -.11, .28, .42); ball(.05, '#fff7c0', .11, .28, .42); box(.09, .42, .1, GOLD, 0, .36, .38); tor(.39, .05, GOLD, 0, .13, 0, PI / 2); for (let i = 0; i < 6; i++) ball(.17 - i * .012, i % 2 ? t.l : t.m, 0, .78 + sin(i * .6) * .16 - i * .03, .12 - i * .15, .75, 1, 1, 10); }, 'body');
      p('aR', [.44, .54, 0], () => { ball(.21, STEEL, .02, 0, 0); tor(.17, .035, GOLD, .02, -.06, 0, PI / 2); cap(.11, .28, t.d, 0, -.26, 0); ball(.14, STEEL, 0, -.5, 0); cyl(.045, .045, .34, WOOD2, 0, -.5, .06, PI / 2); box(.46, .1, .11, GOLD, 0, -.5, .24); box(.17, .06, 1.12, '#f2f7ff', 0, -.5, .84, 0, 0, 0, .03); box(.05, .08, 1, '#a8b8cf', 0, -.5, .8); put(new T.ConeGeometry(.12, .24, 4), '#f2f7ff', 0, -.5, 1.5, PI / 2, PI / 4, 0, 1, 1, .4); }, 'body');
      p('aL', [-.44, .54, 0], () => { ball(.21, STEEL, 0, 0, 0); cap(.11, .28, t.d, 0, -.26, 0); cyl(.4, .4, .1, GOLD, -.08, -.4, .24, PI / 2, 0, 0, 20); cyl(.33, .33, .13, t.m, -.08, -.4, .25, PI / 2, 0, 0, 20); ball(.12, GOLD, -.08, -.4, .32); }, 'body');
      for (const s of [-1, 1]) p(s < 0 ? 'lL' : 'lR', [s * .18, .5, 0], () => { cap(.13, .18, DARK, 0, -.16, 0); box(.25, .22, .4, STEEL, 0, -.39, .06, 0, 0, 0, .09); });
    },
    okcu(t, p) {
      p('body', [0, .5, 0], () => { put(new T.CylinderGeometry(.2, .38, .62, 14), t.m, 0, .24, 0); cyl(.27, .28, .09, WOOD2, 0, .2, 0); ball(.07, GOLD, 0, .2, .27); cyl(.12, .1, .6, WOOD, -.12, .42, -.27, .15, 0, .45); for (let i = 0; i < 3; i++) box(.05, .2, .1, ['#fff', t.l, GOLD][i], -.3 + i * .07, .78, -.32, 0, 0, .45); });
      p('head', [0, .56, 0], () => { ball(.33, SKIN, 0, .24, .03, 1, 1, 1, 16); eyes(.12, .24, .31, .05); brow(.12, .37, .32, '#8a3d1c', -.1, .13); ball(.045, '#ec9a72', 0, .16, .37); ball(.38, t.d, 0, .3, -.06, 1.02, 1.08, 1, 16); ball(.3, INK, 0, .25, .06, 1.02, 1, .98); ball(.33, SKIN, 0, .23, .055, .92, .92, .95, 16); put(new T.ConeGeometry(.22, .5, 12), t.d, 0, .66, -.22, -.9); ball(.12, '#c4521f', -.2, .42, .27, 1.3, .8, .8); ball(.12, '#c4521f', .1, .45, .29, 1.6, .7, .8); }, 'body');
      p('aL', [-.24, .46, 0], () => { cap(.085, .3, t.l, 0, 0, .2, PI / 2); ball(.1, SKIN, 0, 0, .46); put(new T.TorusGeometry(.56, .045, 6, 18, 2.3), WOOD, 0, 0, -.02, 0, -PI / 2, -1.15); for (const s of [-1, 1]) ball(.07, GOLD, 0, s * .51, .21); });
      p('aR', [.24, .46, 0], () => { cap(.085, .24, t.l, -.04, 0, .1, PI / 2); ball(.1, SKIN, -.1, 0, .28); });
      p('arrow', [-.2, .46, .1], () => { cyl(.022, .022, .8, WOOD, 0, 0, .3, PI / 2, 0, 0, 6); put(new T.ConeGeometry(.07, .18, 6), '#eef4ff', 0, 0, .76, PI / 2); });
      for (const s of [-1, 1]) p(s < 0 ? 'lL' : 'lR', [s * .13, .46, 0], () => { cap(.09, .18, WOOD, 0, -.15, 0); box(.19, .2, .32, WOOD2, 0, -.36, .05, 0, 0, 0, .08); });
    },
    dev(t, p) {
      p('body', [0, .8, 0], () => { ball(.86, '#e3a06c', 0, .62, 0, 1.05, .98, .88, 20); ball(.8, SKIN, 0, .78, .16, .92, .8, .8, 18); ball(.05, '#a8623c', 0, .55, .78); put(new T.CylinderGeometry(.86, .74, .6, 18), t.m, 0, .12, 0); tor(.8, .11, WOOD2, 0, .4, 0, PI / 2); cyl(.22, .22, .12, GOLD, 0, .4, .8, PI / 2); box(.24, 1.45, .1, WOOD, -.1, .98, .66, -.42, 0, .55); box(.24, 1.45, .1, WOOD, .1, .98, -.7, .35, 0, -.55); for (const s of [-1, 1]) { ball(.36, '#e3a06c', s * .72, 1.14, 0); for (let i = 0; i < 3; i++) put(new T.ConeGeometry(.08, .22, 8), BONE, s * (.7 + i * .1), 1.5 - i * .12, -.1 + i * .08, 0, 0, -s * (.2 + i * .35)); } });
      p('head', [0, 1.42, .12], () => { ball(.46, SKIN, 0, .3, .04, 1, 1.02, 1, 18); eyes(.16, .37, .42, .06, .8); brow(.17, .52, .45, '#8f3412', -.35, .28); ball(.12, '#ec9a72', 0, .26, .52); for (const s of [-1, 1]) ball(.12, '#ec9a72', s * .46, .3, 0); ball(.36, '#d9571f', 0, .02, .22, 1.2, .95, 1, 14); for (const s of [-1, 1]) { ball(.17, '#f07a34', s * .18, .16, .47, 1.35, .6, .8); cap(.1, .3, '#d9571f', s * .2, -.28, .36, .2); tor(.1, .035, GOLD, s * .2, -.3, .36, PI / 2); } tor(.42, .06, t.m, 0, .58, .02, PI / 2 - .1); ball(.38, '#8f3412', 0, .52, -.05, 1.05, .7, 1.05); }, 'body');
      for (const s of [-1, 1]) p(s < 0 ? 'aL' : 'aR', [s * .92, 1.16, .02], () => { ball(.3, '#e3a06c', 0, -.02, 0); cap(.22, .5, SKIN, s * .06, -.42, 0); cyl(.26, .28, .34, WOOD2, s * .06, -.82, 0); tor(.27, .05, GOLD, s * .06, -.68, 0, PI / 2); ball(.35, SKIN, s * .06, -1.14, .04); for (let i = 0; i < 3; i++) ball(.12, '#e3a06c', s * .06 - .17 + i * .17, -1.26, .28); }, 'body');
      for (const s of [-1, 1]) p(s < 0 ? 'lL' : 'lR', [s * .42, .85, 0], () => { cap(.27, .2, t.d, 0, -.22, 0); box(.52, .4, .82, WOOD2, 0, -.64, .1, 0, 0, 0, .17); box(.56, .12, .88, DARK, 0, -.8, .1); tor(.27, .06, GOLD, 0, -.42, 0, PI / 2); });
    },
    iskelet(t, p) {
      const b = (r, x, y, z) => ball(r, BONE, x, y, z, 1, 1, 1, 9);
      p('body', [0, .4, 0], () => { cyl(.05, .05, .42, BONE, 0, .16, 0, 0, 0, 0, 7); for (let i = 0; i < 3; i++) put(new T.TorusGeometry(.16 - i * .02, .035, 5, 10), BONE, 0, .32 - i * .1, 0, PI / 2, 0, 0, 1, .8, 1); ball(.13, BONE, 0, -.02, 0, 1.2, .7, .9, 9); box(.34, .14, .05, t.m, 0, .4, -.14); box(.32, .42, .05, t.m, 0, .18, -.19, .25); });
      p('head', [0, .46, .02], () => { ball(.29, BONE, 0, .2, 0, 1, .98, 1, 14); box(.28, .16, .2, BONE, 0, .0, .14); for (const s of [-1, 1]) { ball(.095, INK, s * .11, .2, .235, 1, 1.15, .6, 9); ball(.035, '#ffe36a', s * .11, .2, .29, 1, 1, 1, 6); } for (let i = 0; i < 3; i++) box(.03, .1, .03, INK, -.07 + i * .07, -.01, .24, 0, 0, 0, .01); }, 'body');
      p('aR', [.2, .34, 0], () => { cyl(.035, .035, .3, BONE, 0, -.14, 0, 0, 0, 0, 6); b(.06, 0, -.3, 0); box(.2, .05, .06, GOLD, 0, -.3, .1); box(.1, .035, .5, '#e4ecf7', 0, -.3, .36, 0, 0, 0, .015); }, 'body');
      p('aL', [-.2, .34, 0], () => { cyl(.035, .035, .3, BONE, 0, -.14, 0, 0, 0, 0, 6); b(.06, 0, -.3, 0); }, 'body');
      for (const s of [-1, 1]) p(s < 0 ? 'lL' : 'lR', [s * .09, .38, 0], () => { cyl(.035, .035, .3, BONE, 0, -.16, 0, 0, 0, 0, 6); ball(.075, BONE, 0, -.32, .04, 1, .7, 1.6, 8); });
    },
    tank(t, p) { // kurmalı oyuncak tank
      p('body', [0, .34, 0], () => { box(1, .42, 1.35, t.m, 0, .22, 0, 0, 0, 0, .16); box(1.04, .1, 1.39, GOLD, 0, .1, 0); for (const x of [-.36, .36]) for (const z of [-.5, .5]) ball(.05, GOLD, x, .43, z); box(.6, .2, .12, '#fff3d6', 0, .13, .68); for (let i = 0; i < 4; i++) box(.05, .2, .06, INK, -.21 + i * .14, .13, .73, 0, 0, 0, .01); });
      for (const s of [-1, 1]) p(s < 0 ? 'lL' : 'lR', [s * .56, .3, 0], () => { box(.32, .54, 1.55, DARK, 0, 0, 0, 0, 0, 0, .24); for (let i = -1; i < 2; i++) { cyl(.18, .18, .36, STONE2, 0, -.02, i * .46, 0, 0, PI / 2); cyl(.08, .08, .4, GOLD, 0, -.02, i * .46, 0, 0, PI / 2); } for (let i = 0; i < 6; i++) box(.36, .05, .12, INK, 0, .27, -.55 + i * .22, 0, 0, 0, .02); });
      p('head', [0, .78, -.05], () => { ball(.5, t.m, 0, .06, 0, 1, .86, 1.05, 18); tor(.46, .07, t.d, 0, 0, 0, PI / 2); eyes(.18, .24, .4, .09); brow(.19, .43, .42, INK, -.3, .24); cyl(.2, .2, .1, GOLD, 0, .46, -.08); ball(.16, t.d, 0, .5, -.08, 1, .6, 1); }, 'body');
      p('gun', [0, .82, .36], () => { cyl(.16, .2, .75, DARK, 0, 0, .3, PI / 2); cyl(.24, .24, .2, STEEL, 0, 0, .7, PI / 2); cyl(.15, .15, .22, INK, 0, 0, .7, PI / 2); }, 'body');
      p('key', [0, .5, -.7], () => { cyl(.05, .05, .34, GOLD, 0, 0, -.1, PI / 2); for (const s of [-1, 1]) tor(.15, .05, GOLD, s * .17, 0, -.3); }, 'body');
    },
    ejder(t, p) {
      const G = '#2fae8c', G2 = '#57d3a8', BL = '#ffe6a6';
      p('body', [0, .5, 0], () => { ball(.5, G, 0, 0, 0, 1, .95, 1.15, 18); ball(.42, BL, 0, -.1, .16, .88, .9, .98, 16); for (let i = 0; i < 3; i++) put(new T.ConeGeometry(.12, .28, 6), t.m, 0, .46 - i * .1, -.05 - i * .24, -.5 - i * .35); box(.66, .12, .5, t.m, 0, .36, .04, 0, 0, 0, .05); tor(.45, .06, t.d, 0, .05, .06, 0, PI / 2); for (const s of [-1, 1]) { ball(.17, G, s * .28, -.42, .1, 1, 1, 1.3); for (let i = -1; i < 2; i++) put(new T.ConeGeometry(.04, .12, 6), BL, s * .28 + i * .07, -.46, .33, PI / 2); } });
      p('head', [0, .42, .42], () => { cyl(.2, .27, .4, G, 0, -.02, -.08, .7); ball(.4, G2, 0, .3, .1, 1.05, .92, 1, 18); ball(.27, G2, 0, .2, .42, 1.1, .75, 1); for (const s of [-1, 1]) { ball(.05, INK, s * .1, .29, .66); put(new T.ConeGeometry(.09, .42, 8), BL, s * .22, .66, -.12, -.6, 0, -s * .3); put(new T.ConeGeometry(.12, .34, 6), t.m, s * .42, .34, -.08, -.5, 0, -s * 1.2); put(new T.ConeGeometry(.035, .1, 6), '#fff', s * .13, .02, .6, PI); } eyes(.2, .42, .4, .085); brow(.2, .57, .4, G, -.3, .2); }, 'body');
      p('jaw', [0, .1, .28], () => { ball(.22, BL, 0, 0, .15, 1.05, .4, 1.1); }, 'head');
      p('tail', [0, -.05, -.5], () => { for (let i = 0; i < 6; i++) ball(.25 - i * .034, G, 0, i * i * .018, -i * .2, 1, 1, 1.2, 10); put(new T.ConeGeometry(.17, .34, 4), t.m, 0, .5, -1.26, -1); }, 'body');
      for (const s of [-1, 1]) p(s < 0 ? 'wL' : 'wR', [s * .34, .28, -.08], () => { const sh = new T.Shape(); sh.moveTo(0, .12); sh.quadraticCurveTo(.6, .8, 1.55, .5); sh.quadraticCurveTo(1.25, .1, 1.3, -.4); sh.quadraticCurveTo(1, -.12, .82, -.55); sh.quadraticCurveTo(.55, -.2, .3, -.5); sh.quadraticCurveTo(.2, -.2, 0, -.2); const g = new T.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1, curveSegments: 6 }); g.rotateX(-PI / 2); if (s < 0) g.rotateZ(PI); put(g, t.l, 0, 0, 0); cap(.055, .6, G, s * .36, .1, -.38, 0, s < 0 ? -.75 : .75, PI / 2); cap(.05, .7, G, s * 1.05, .1, -.6, 0, 0, PI / 2); }, 'body');
    },
    top(t, p) {
      p('body', [0, 0, 0], () => { cyl(.78, .88, .3, STONE2, 0, .15, 0, 0, 0, 0, 10); cyl(.7, .74, .16, t.m, 0, .36, 0, 0, 0, 0, 10); for (let i = 0; i < 10; i++) ball(.06, GOLD, cos(i * .628) * .74, .36, sin(i * .628) * .74); });
      p('head', [0, .44, 0], () => { for (const s of [-1, 1]) { box(.16, .56, .74, WOOD, s * .42, .22, 0); cyl(.32, .32, .12, WOOD2, s * .54, .24, -.05, 0, 0, PI / 2); cyl(.1, .1, .18, GOLD, s * .56, .24, -.05, 0, 0, PI / 2); } });
      p('gun', [0, .46, 0], () => { ball(.36, DARK, 0, 0, -.22, 1, 1, 1.1); cyl(.27, .36, .95, DARK, 0, .04, .28, PI / 2, 0, 0, 16); cyl(.36, .34, .2, STEEL, 0, .04, .8, PI / 2, 0, 0, 16); cyl(.21, .21, .22, INK, 0, .04, .81, PI / 2); tor(.35, .05, GOLD, 0, .04, .1); cap(.03, .1, WOOD, 0, .4, -.34); }, 'head');
    },
    kral(t, p) {
      p('body', [0, 0, 0], () => { ball(.5, t.m, 0, .34, 0, 1, 1, .85, 16); box(.24, .7, .1, '#fff6e6', 0, .36, .4); tor(.42, .1, '#fff6e6', 0, .72, 0, PI / 2); });
      p('head', [0, .78, .02], () => { ball(.4, SKIN, 0, .26, .02, 1, 1, 1, 16); ball(.09, '#ec9a72', 0, .24, .43); brow(.15, .46, .38, '#f4f0ea', -.15, .2); ball(.3, '#f4f0ea', 0, .02, .2, 1.15, .95, .9); for (const s of [-1, 1]) ball(.13, '#ffffff', s * .14, .15, .4, 1.3, .6, .7); cyl(.4, .37, .2, GOLD, 0, .56, 0); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .52; put(new T.ConeGeometry(.12, .28, 6), GOLD, cos(a) * .32, .74, sin(a) * .32); ball(.06, i % 2 ? '#ff4f6a' : '#56c8ff', cos(a) * .4, .56, sin(a) * .4); } }, 'body');
      p('open', [0, 0, 0], () => eyes(.15, .32, .36, .055), 'head');
      p('shut', [0, 0, 0], () => { for (const s of [-1, 1]) box(.15, .035, .05, INK, s * .15, .3, .39, 0, 0, s * .15, .01); }, 'head');
      for (const s of [-1, 1]) p(s < 0 ? 'aL' : 'aR', [s * .46, .58, 0], () => { cap(.14, .24, t.d, 0, -.18, .04, -.3); ball(.14, SKIN, 0, -.4, .1); }, 'body');
    },
  };
  function tower(t, r, h, king) {
    cyl(r * 1.1, r * 1.14, .3, STONE2, 0, .15, 0, 0, PI / 8, 0, 8); cyl(r * .98, r * 1.12, h, STONE, 0, h / 2 + .25, 0, 0, PI / 8, 0, 8);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) if ((i * 3 + j * 5) % 4 < 2) { const a = i * PI / 4 + (j % 2) * .22, R = r * (1.02 - j * .03); box(.52, .27, .12, (i + j) % 3 ? '#ddd0bf' : STONE2, sin(a) * R, .6 + j * h * .22, cos(a) * R, 0, a, 0, .05); }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; box(.26, h * .96, .26, WOOD2, sin(a) * r * 1.02, h / 2 + .2, cos(a) * r * 1.02, 0, a, 0, .06); for (const y of [.2, .8]) ball(.09, GOLD, sin(a) * r * 1.16, h * y + .25, cos(a) * r * 1.16); }
    for (const a of [0, PI]) { const S = sin(a), C = cos(a), z = r * 1.1; box(r * .78, h * .72, .08, t.m, 0, h * .6, C * z, -C * .05, a); box(r * .78, .1, .11, GOLD, 0, h * .25, C * z * 1.03, 0, a); if (king) { for (let i = -1; i < 2; i++) put(new T.ConeGeometry(.13, .4, 4), GOLD, i * .25, h * .66 + (i ? 0 : .06), C * (z + .07), 0, 0, 0, 1, 1, .4); box(.72, .16, .1, GOLD, 0, h * .5, C * (z + .07)); } else box(.34, .34, .1, GOLD, 0, h * .6, C * (z + .05), 0, 0, PI / 4); }
    cyl(r * 1.26, r * 1.02, .34, WOOD, 0, h + .22, 0, 0, PI / 8, 0, 8); cyl(r * 1.3, r * 1.3, .2, t.m, 0, h + .45, 0, 0, PI / 8, 0, 8); cyl(r * 1.16, r * 1.16, .06, '#8f7c6b', 0, h + .55, 0, 0, PI / 8, 0, 8);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; box(r * .56, .46, .26, i % 2 ? STONE : '#ddd0bf', sin(a) * r * 1.13, h + .74, cos(a) * r * 1.13, 0, a, 0, .08); }
  }
  const GEO = {
    yan: t => tower(t, 1.1, 2.1, 0), ana: t => tower(t, 1.45, 2.5, 1),
ruin: () => { cyl(1.35, 1.45, .06, STONE2, 0, .04, 0, 0, PI / 8, 0, 8); for (let i = 0; i < 16; i++) { const a = i * 2.4, d = .15 + i * .068; box(.34, .08, .28, i % 3 ? STONE : '#7d6c62', sin(a) * d, .09, cos(a) * d, 0, i, 0, .03); } },
    ok: () => { cyl(.035, .035, .95, WOOD, 0, 0, 0, PI / 2, 0, 0, 6); put(new T.ConeGeometry(.1, .26, 6), '#f2f7ff', 0, 0, .55, PI / 2); for (let i = 0; i < 3; i++) box(.02, .22, .26, '#ffffff', 0, 0, -.42, 0, 0, i * 2.09, .01); },
    gulle: () => { ball(.24, DARK, 0, 0, 0); ball(.07, '#fff', -.09, .13, .06); }, alev: () => ball(.24, '#ffcf4a', 0, 0, 0),
    ates: () => { put(new T.IcosahedronGeometry(.62, 1), '#ff7a1c', 0, 0, 0, 0, 0, 0, 1, 1, 1, .7, 1.5); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - i * .22, q = Math.sqrt(1 - y * y * .95); ball(.2, i % 2 ? '#5b2a22' : '#ffd84a', cos(a) * q * .5, y * .5, sin(a) * q * .5, 1, 1, 1, 6); } },
    chunk: () => box(.5, .5, .5, '#ffffff', 0, 0, 0, 0, 0, 0, .08),
  };
  const cache = {}, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: .02 });
  const geo = (k, side = 0) => cache[k + side] ||= build(() => GEO[k](TEAM[side]));
  const mesh = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  function rig(type, side, m = mat.clone()) {
    const d = cache['rig' + type + side] ||= (() => { const r = []; DEF[type](TEAM[side], (n, at, fn, up) => r.push([n, at, build(fn), up])); return r; })();
    const g = new T.Group(), P = {}; for (const [n, at, ge, up] of d) { const o = P[n] = mesh(ge, m); o.position.set(...at); o.home = at; (up ? P[up] : g).add(o); }
    return { g, P, m, type };
  }
  function towerRig(type, side) {
    const m = mat.clone(), g = new T.Group(), b = mesh(geo(type, side), m), gu = rig(type === 'ana' ? 'kral' : 'okcu', side, m); g.add(b, gu.g); gu.g.position.y = type === 'ana' ? 3.05 : 2.65; gu.g.scale.setScalar(type === 'ana' ? 1.12 : 1.05);
    if (type === 'ana') { gu.gun = rig('top', side, m); gu.gun.g.scale.setScalar(.72); gu.gun.P.body.visible = false; gu.gun.g.position.set(0, 2.85, 0); g.add(gu.gun.g); }
    return { g, P: { base: b }, m, type, guard: gu };
  }
  return { TEAM, lin, geo, mesh, mat, rig, towerRig, build, h: { ball, cyl, box, cap, tor, put } };
})();

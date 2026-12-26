// Oyun kuralları. Ekranı bilmez; durum düz JSON'dur, aynı tohum + aynı hamleler = aynı maç.
// Harita 18 x 30 kare. Taraf 0 altta (y büyük), taraf 1 üstte.
const Sim = (() => {
  const W = 18, H = 30, DT = 1 / 30, BRIDGES = [3.5, 14.5], MATCH = 180, OVERTIME = 60, KING_X = 9;

  // range: menzil, rate: vuruş aralığı (sn), air: havayı vurur, only: sadece bina hedefler
  const STAT = {
    sovalye: { hp: 1450, dmg: 165, rate: 1.1, range: .7, speed: 1.5, r: .5, sight: 5.5 },
    okcu: { hp: 310, dmg: 105, rate: 1.05, range: 5, speed: 1.5, r: .4, sight: 6, air: 1, shot: 'ok' },
    dev: { hp: 3500, dmg: 230, rate: 1.5, range: .7, speed: .95, r: .85, sight: 7, only: 1 },
    iskelet: { hp: 80, dmg: 70, rate: 1, range: .5, speed: 2, r: .3, sight: 5.5 },
    tank: { hp: 1150, dmg: 480, rate: 1.9, range: 2.6, speed: 1.6, r: .6, sight: 5.5, shot: 'gulle' },
    ejder: { hp: 1050, dmg: 150, rate: 1.5, range: 3.3, speed: 1.6, r: .6, sight: 5.5, air: 1, fly: 1, splash: 1.3, shot: 'alev' },
    top: { hp: 950, dmg: 170, rate: .95, range: 5.5, speed: 0, r: .7, sight: 5.5, bld: 1, life: 30, shot: 'gulle' },
    yan: { hp: 2400, dmg: 95, rate: .8, range: 7.3, speed: 0, r: 1.2, sight: 7.3, air: 1, bld: 1, tower: 1, shot: 'ok' },
    ana: { hp: 3900, dmg: 105, rate: 1, range: 7, speed: 0, r: 1.5, sight: 7, air: 1, bld: 1, tower: 1, shot: 'gulle' },
  };
  const CARDS = {
    sovalye: { name: 'Şövalye', cost: 3, n: 1 },
    okcu: { name: 'Okçular', cost: 3, n: 2 },
    dev: { name: 'Dev', cost: 5, n: 1 },
    iskelet: { name: 'İskeletler', cost: 3, n: 10 },
    tank: { name: 'Mini Tank', cost: 4, n: 1 },
    ejder: { name: 'Ejderha', cost: 4, n: 1 },
    ates: { name: 'Ateş Topu', cost: 4, spell: 1, radius: 2.4, dmg: 570, towerDmg: 200 },
    top: { name: 'Top Kulesi', cost: 3, n: 1 },
  };
  const SHOT_SPEED = { ok: 13, gulle: 12, alev: 9, ates: 15 };

  const rnd = S => { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = Math.imul(S.seed ^ S.seed >>> 15, 1 | S.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hyp = (x, y) => Math.sqrt(x * x + y * y), fix = v => Math.round(v * 1024) / 1024; // farklı telefonlarda bit bit aynı sonuç
  const lane = s => Math.max(.35, 1.5 - s.r * 1.15); // köprüde merkezden en fazla sapma
  const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

  function add(S, side, type, x, y, wait = 0) {
    const s = STAT[type];
    const e = { id: S.nid++, side, type, x, y, px: x, py: y, hp: s.hp, cd: wait ? 0 : .5, wait, target: 0, face: 1, moving: 0, atk: 9, hit: 9, born: S.t };
    if (type === 'ana') e.asleep = 1;
    S.ents.push(e);
    return e;
  }

  function create(seed) {
    const S = { seed: seed | 0, t: 0, tick: 0, nid: 1, ents: [], shots: [], fx: [], elixir: [5, 5], hand: [], queue: [], crowns: [0, 0], over: 0, winner: -1, rate: [1, 1] };
    for (const side of [0, 1]) {
      const y = v => side ? H - v : v;
      add(S, side, 'yan', BRIDGES[0], y(23.8)); add(S, side, 'yan', BRIDGES[1], y(23.8)); add(S, side, 'ana', KING_X, y(27));
      const d = Object.keys(CARDS);
      for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      S.hand[side] = d.slice(0, 4); S.queue[side] = d.slice(4);
    }
    return S;
  }

  // Kendi yarısının sınırı; rakibin yan kulesi yıkılınca o koridor açılır.
  function frontier(S, side, x) {
    const lane = x < W / 2 ? BRIDGES[0] : BRIDGES[1];
    const open = !S.ents.some(e => e.side !== side && e.type === 'yan' && e.x === lane);
    return open ? 10 : 16.6; // taraf 0 gözünden en küçük y
  }
  // Geçersiz noktayı en yakın geçerli yere çeker.
  function snap(S, side, card, x, y) {
    x = clamp(x, .6, W - .6); y = clamp(y, .6, H - .6);
    if (CARDS[card].spell) return { x, y };
    let v = side ? H - y : y;
    v = Math.max(v, frontier(S, side, x));
    if (v > 13.4 && v < 16.6) v = v < 15 ? 13.4 : 16.6;
    const p = { x, y: side ? H - v : v };
    for (const e of S.ents) if (STAT[e.type].bld) {
      const min = STAT[e.type].r + STAT[card].r + .1, d = dist(p, e);
      if (d < min) { const far = d > .01, dx = far ? (p.x - e.x) / d : 0, dy = far ? (p.y - e.y) / d : side ? -1 : 1; p.x = clamp(e.x + dx * min, .6, W - .6); p.y = clamp(e.y + dy * min, .6, H - .6); }
    }
    return p;
  }

  function play(S, side, slot, x, y) {
    const card = S.hand[side][slot], c = CARDS[card];
    if (S.over || !c || S.elixir[side] < c.cost) return false;
    const p = snap(S, side, card, x, y);
    S.elixir[side] -= c.cost;
    S.hand[side][slot] = S.queue[side].shift(); S.queue[side].push(card);
    if (c.spell) {
      const from = { x: KING_X, y: side ? 3 : H - 3 };
      S.shots.push({ side, kind: 'ates', x: from.x, y: from.y, px: from.x, py: from.y, sx: from.x, sy: from.y, tx: p.x, ty: p.y });
    } else for (let i = 0; i < c.n; i++) {
      const a = i * 2.4, d = c.n === 1 ? 0 : c.n === 2 ? .6 : .45 * Math.sqrt(i + .3);
      const q = c.n === 2 ? { x: p.x + (i ? d : -d), y: p.y } : { x: p.x + fix(Math.cos(a) * d), y: p.y + fix(Math.sin(a) * d) };
      add(S, side, card, clamp(q.x, .4, W - .4), clamp(q.y, .4, H - .4), 1 + i * .04);
    }
    return true;
  }

  const byId = (S, id) => id ? S.ents.find(e => e.id === id && e.hp > 0) : undefined;
  const gap = (a, b) => dist(a, b) - STAT[a.type].r - STAT[b.type].r;
  const canHit = (a, b) => { const s = STAT[a.type], t = STAT[b.type]; return b.hp > 0 && a.side !== b.side && (!t.fly || s.air) && (!s.only || t.bld); };

  function hurt(S, e, dmg) {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.hit = 0;
    if (e.type === 'ana') e.asleep = 0;
    if (e.hp > 0) return;
    const foe = 1 - e.side;
    S.fx.push({ k: STAT[e.type].bld ? 'yikim' : 'toz', x: e.x, y: e.y, t: 0, r: STAT[e.type].r });
    if (e.type === 'ana') { S.crowns[foe] = 3; finish(S, foe); }
    if (e.type === 'yan') { S.crowns[foe] = Math.min(3, S.crowns[foe] + 1); const k = S.ents.find(o => o.side === e.side && o.type === 'ana'); if (k) k.asleep = 0; }
  }
  function finish(S, w) { if (!S.over) { S.over = 1; S.winner = w; } }

  function acquire(S, e) {
    const s = STAT[e.type]; let best, bd = s.sight;
    for (const o of S.ents) if (canHit(e, o)) { const d = gap(e, o); if (d < bd) { bd = d; best = o; } }
    if (best || !s.speed) return best;
    bd = 1e9;
    for (const o of S.ents) if (o.side !== e.side && STAT[o.type].tower && o.hp > 0) { const d = dist(e, o); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  function walk(S, e, t) {
    const s = STAT[e.type]; let gx = t.x, gy = t.y;
    if (!s.fly) {
      const zone = y => y >= 16 ? 1 : y <= 14 ? -1 : 0, z = zone(e.y), tz = zone(t.y) || (t.y > 15 ? 1 : -1);
      if (z !== tz) {
        const b = Math.abs(e.x - BRIDGES[0]) + Math.abs(t.x - BRIDGES[0]) * .3 < Math.abs(e.x - BRIDGES[1]) + Math.abs(t.x - BRIDGES[1]) * .3 ? BRIDGES[0] : BRIDGES[1];
        if (z && Math.abs(e.x - b) > lane(s) * .95) { gx = b; gy = 15 + z * 1.3; } else { gx = clamp(e.x, b - lane(s) * .9, b + lane(s) * .9); gy = 15 + tz * 1.5; }
      }
    }
    const dx = gx - e.x, dy = gy - e.y, d = hyp(dx, dy) || 1, v = Math.min(d, s.speed * DT);
    e.x += dx / d * v; e.y += dy / d * v; e.moving = 1;
    if (Math.abs(dx) > .3) e.face = dx < 0 ? -1 : 1;
  }

  function separate(S) {
    const E = S.ents;
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j], s = STAT[a.type], t = STAT[b.type];
      if (!!s.fly !== !!t.fly || (s.bld && t.bld)) continue;
      const min = (s.r + t.r) * (s.bld || t.bld ? 1 : .95) + (s.bld || t.bld ? .2 : 0); let dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
      if (d >= min) continue;
      if (d < .001) { dx = .01 * (b.id % 2 ? 1 : -1); dy = .01; d = hyp(dx, dy); }
      const push = min - d; dx /= d; dy /= d;
      if (s.bld || t.bld) { // binanın etrafından kay
        const u = s.bld ? b : a, k = s.bld ? 1 : -1; let sx = k * dx;
        u.x += k * dx * push; u.y += k * dy * push;
        if (u.moving) u.x += (Math.abs(sx) < .02 ? (u.x < W / 2 ? 1 : -1) : Math.sign(sx)) * STAT[u.type].speed * DT * .7;
      } else {
        const wa = t.r * t.r / (s.r * s.r + t.r * t.r), f = push * .5;
        a.x -= dx * f * wa; a.y -= dy * f * wa; b.x += dx * f * (1 - wa); b.y += dy * f * (1 - wa);
        if (a.moving && b.moving && a.side !== b.side) { const k = STAT.dev.speed * DT * .5; a.x += dy * k; a.y -= dx * k; b.x -= dy * k; b.y += dx * k; } // kafa kafaya kilitlenme
      }
    }
    for (const e of E) {
      const s = STAT[e.type]; if (s.bld) continue;
      e.x = clamp(e.x, .4, W - .4); e.y = clamp(e.y, .4, H - .4);
      if (!s.fly && e.y > 14 && e.y < 16) {
        const b = e.x < W / 2 ? BRIDGES[0] : BRIDGES[1];
        if (Math.abs(e.x - b) > lane(s)) { if (e.py >= 16) e.y = 16; else if (e.py <= 14) e.y = 14; else e.x = clamp(e.x, b - lane(s), b + lane(s)); }
      }
    }
  }

  function area(S, side, x, y, r, dmg, tower, air = 1) {
    for (const o of S.ents) if (o.side !== side && o.hp > 0 && (air || !STAT[o.type].fly) && hyp(o.x - x, o.y - y) - STAT[o.type].r < r) hurt(S, o, STAT[o.type].tower ? tower : dmg);
  }

  const doubled = S => S.t >= MATCH - 60;
  const timeLeft = S => S.t < MATCH ? MATCH - S.t : MATCH + OVERTIME - S.t;

  function step(S) {
    if (S.over) { S.over++; for (const f of S.fx) f.t += DT; S.fx = S.fx.filter(f => f.t < 1); for (const e of S.ents) { e.px = e.x; e.py = e.y; } return; }
    S.t += DT; S.tick++;
    for (const i of [0, 1]) S.elixir[i] = Math.min(10, S.elixir[i] + DT / 2.8 * (doubled(S) ? 2 : 1) * S.rate[i]);
    const order = S.tick % 2 ? S.ents : S.ents.slice().reverse();
    for (const e of S.ents) { e.px = e.x; e.py = e.y; e.moving = 0; e.atk += DT; e.hit += DT; }
    for (const e of order) {
      const s = STAT[e.type];
      if (e.hp <= 0) continue;
      if (e.wait > 0) { e.wait -= DT; continue; }
      if (s.life) { e.hp -= s.hp / s.life * DT; if (e.hp <= 0) { e.hp = 1; hurt(S, e, 1); continue; } }
      e.cd -= DT;
      if (e.asleep) continue;
      let t = byId(S, e.target);
      if (!t || !canHit(e, t) || gap(e, t) > s.range) { t = acquire(S, e); e.target = t ? t.id : 0; }
      if (!t) continue;
      if (gap(e, t) > s.range) { walk(S, e, t); continue; }
      if (Math.abs(t.x - e.x) > .2) e.face = t.x < e.x ? -1 : 1;
      if (e.cd > 0) continue;
      e.cd = s.rate; e.atk = 0;
      if (s.shot) S.shots.push({ side: e.side, kind: s.shot, x: e.x, y: e.y, px: e.x, py: e.y, sx: e.x, sy: e.y, tx: t.x, ty: t.y, to: t.id, dmg: s.dmg, splash: s.splash || 0, h: s.tower ? 2.6 : s.fly ? 1.8 : .7 });
      else { hurt(S, t, s.dmg); S.fx.push({ k: 'vur', x: (e.x + t.x) / 2, y: (e.y + t.y) / 2, t: 0, r: .4 }); }
    }
    separate(S);
    for (const p of S.shots) {
      p.px = p.x; p.py = p.y;
      const t = byId(S, p.to); if (t) { p.tx = t.x; p.ty = t.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy), v = SHOT_SPEED[p.kind] * DT;
      if (d > v) { p.x += dx / d * v; p.y += dy / d * v; continue; }
      p.done = 1; p.x = p.tx; p.y = p.ty;
      if (p.kind === 'ates') { area(S, p.side, p.x, p.y, CARDS.ates.radius, CARDS.ates.dmg, CARDS.ates.towerDmg); S.fx.push({ k: 'patla', x: p.x, y: p.y, t: 0, r: CARDS.ates.radius }); }
      else if (p.splash) { area(S, p.side, p.x, p.y, p.splash, p.dmg, p.dmg); S.fx.push({ k: 'patla', x: p.x, y: p.y, t: 0, r: p.splash }); }
      else if (t) { hurt(S, t, p.dmg); S.fx.push({ k: 'vur', x: p.x, y: p.y, t: 0, r: p.kind === 'gulle' ? .7 : .3 }); }
    }
    S.shots = S.shots.filter(p => !p.done);
    S.ents = S.ents.filter(e => e.hp > 0);
    for (const f of S.fx) f.t += DT;
    S.fx = S.fx.filter(f => f.t < 1);
    const [a, b] = S.crowns;
    if (S.t >= MATCH && a !== b) finish(S, a > b ? 0 : 1);
    if (S.t >= MATCH + OVERTIME) { // uzatma da berabere: en hasarlı kule kaybeder
      const low = i => Math.min(...S.ents.filter(e => e.side === i && STAT[e.type].tower).map(e => e.hp / STAT[e.type].hp)), d = low(0) - low(1);
      finish(S, Math.abs(d) < .001 ? -1 : d > 0 ? 0 : 1);
    }
  }
  return { W, H, DT, BRIDGES, MATCH, STAT, CARDS, create, play, step, snap, frontier, doubled, timeLeft, rnd };
})();

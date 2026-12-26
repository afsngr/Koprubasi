// Arkadaş maçı. İki taraf aynı maçı hesaplar, yalnızca hamleler gider (lockstep).
// Her şey "presence" ile yollanır: hep son tam durum gider, kaçan mesaj maçı bozmaz.
const Net = (() => {
  const D = 15; // hamle gecikmesi (tik): birimlerin 1 sn iniş süresi bunu gizler
  const web = !window.claude?.use; // claude.ai dışında: davet linki + Relay
  let ready = null, room = null, user = null, status = 'wait', notify = () => {}, names = {}, game = null, out = null, refused = '', seenNo = '', sent = -9;
  const used = new Set();
  const put = p => room && room.presence(p).catch(() => {});
  const list = () => room ? room.peers() : [];
  const me = () => list().find(p => p.sameTab)?.peer;
  const others = () => list().filter(p => !p.sameTab && p.kind === 'viewer');
  const okCh = c => c && typeof c.id === 'string' && typeof c.to === 'string' && c.id.length < 40;
  const nameOf = p => web ? (typeof p?.presence.n === 'string' && p.presence.n.trim().slice(0, 16) || 'Arkadaşın') : p?.isMe ? 'Sen (diğer ekranın)' : String(names[p?.by]?.name || 'Misafir').slice(0, 24);
  const seedOf = id => { let h = 7; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

  function begin(id, side, peer) {
    used.add(id); const p = others().find(o => o.peer === peer);
    game = { id, side, peer, name: nameOf(p), seed: seedOf(id), mine: [], theirs: [], h: D - 1, hash: {}, cmp: null, left: 0, bye: false, bad: false }; out = null; sent = -9;
    publish({ tick: 0 }, true); notify('start');
  }
  function publish(S, force) {
    if (!game || !force && S.tick - sent < 3 && !S.over) return; sent = S.tick;
    put({ st: 'play', g: { id: game.id, h: S.tick + D - 1, m: game.mine, c: game.last || null } });
  }
  function scan() {
    const my = me(); if (!my) return notify('peers');
    if (game) {
      const p = others().find(o => o.peer === game.peer), g = p?.presence.g;
      if (!p) game.left ||= Date.now(); else { game.left = 0; if (p.presence.bye === game.id) game.bye = true; }
      if (g && g.id === game.id && Number.isFinite(g.h) && Array.isArray(g.m)) { if (g.m.length >= game.theirs.length) game.theirs = g.m; game.h = Math.max(game.h, g.h); if (Array.isArray(g.c)) game.cmp = g.c; }
    }
    if (!game || game.done) for (const p of others()) {
      const c = p.presence.ch, a = p.presence.ac;
      if (out && out.to === p.peer) {
        if (a && a.id === out.id && a.to === my) return begin(out.id, 0, p.peer);
        if (p.presence.no === out.id && seenNo !== out.id) { seenNo = out.id; out = null; put({ ch: null }); notify('no'); continue; }
        if (okCh(c) && c.to === my && !used.has(c.id)) { const low = my < p.peer; used.add(c.id); used.add(out.id); return begin(low ? out.id : c.id, low ? 0 : 1, p.peer); } // ikisi aynı anda çağırdı
      }
    }
    if (web && ready && (!game || game.done)) { // davet odası: iki taraf da hazırsa maç kendiliğinden başlar
      const c = others().filter(p => typeof p.presence.rdy === 'string' && p.presence.rdy.length < 20 && !used.has(p.presence.rdy) && (p.presence.st !== 'play' || String(p.presence.g?.id).includes(ready))).map(p => [p.peer, p.presence.rdy]).concat([[my, ready]]).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, 2);
      const i = c.findIndex(x => x[0] === my); if (c.length === 2 && i >= 0) { used.add(c[0][1]); used.add(c[1][1]); return begin(c[0][1] + c[1][1], i, c[1 - i][0]); }
    }
    if (out && !others().some(p => p.peer === out.to)) { out = null; put({ ch: null }); notify('gone'); }
    notify('peers');
    const ids = others().map(p => p.by).filter(b => b && !(b in names)); if (user && ids.length) { ids.forEach(i => names[i] = {}); user.profiles(ids).then(r => { Object.assign(names, r); notify('peers'); }, () => {}); }
  }
  async function init(fn) {
    notify = fn; if (web) { status = 'wait'; return; } const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
    use('user').then(r => { user = r; names = {}; if (room) scan(); });
    room = await use('room'); if (!room) { status = 'none'; return notify('peers'); }
    const dead = () => { status = 'none'; notify('peers'); };
    room.onConnection(c => { status = c ? 'on' : 'off'; notify('peers'); }, dead); room.onPeers(scan, dead); put({ st: 'menu' });
  }
  return {
    D, init, web, get ready_() { return ready; }, get code() { return web && room ? room.name : ''; },
    open(code, nick) { if (room) room.close(); room = Relay.join(code); status = 'wait'; const t = room; room.onConnection(c => { if (room === t) { status = c ? 'on' : status === 'wait' ? 'wait' : 'off'; notify('peers'); } }); room.onPeers(scan); put({ st: 'menu', n: nick || '' }); },
    close() { if (web && room) { room.close(); room = null; ready = null; game = out = null; } },
    arm(nick) { ready = Relay.code(8); put({ rdy: ready, n: nick || '' }); scan(); }, nick: n => put({ n }),
 scan, others, nameOf, get status() { return status; }, get game() { return game; }, get out() { return out; },
    incoming: () => { if (game && !game.done) return null; const my = me(); return my && others().find(p => { const c = p.presence.ch; return okCh(c) && c.to === my && c.id !== refused && !used.has(c.id); }) || null; },
    challenge(peer) { out = { to: peer, id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) }; put({ ch: out }); scan(); },
    cancel() { out = null; put({ ch: null }); notify('peers'); },
    accept(p) { const c = p.presence.ch; put({ ac: { id: c.id, to: p.peer } }); begin(c.id, 1, p.peer); },
    refuse(p) { refused = p.presence.ch.id; put({ no: refused }); notify('peers'); },
    state: st => put({ st }),
    move(S, card, x, y) { const t = S.tick + D; game.mine.push([t, card, Math.round(x * 100), Math.round(y * 100)]); publish(S, true); return t; },
    ready: S => game.h >= S.tick,
    ahead: S => S.tick - (game.h - D + 1),
    apply(S) { for (const side of [0, 1]) for (const m of side === game.side ? game.mine : game.theirs) if (Array.isArray(m) && m[0] === S.tick) { const i = S.hand[side].indexOf(m[1]); if (i >= 0 && Number.isFinite(m[2]) && Number.isFinite(m[3])) Sim.play(S, side, i, m[2] / 100, m[3] / 100); } },
    after(S) {
      if (S.tick % 90 === 0) { let h = 0; for (const e of S.ents) h = Math.imul(h ^ Math.round(e.x * 512) ^ Math.round(e.y * 512) << 9 ^ Math.round(e.hp) << 4 ^ e.id, 16777619) | 0; game.hash[S.tick] = h; game.last = [S.tick, h]; }
      const c = game.cmp; if (c && c[0] in game.hash && game.hash[c[0]] !== c[1]) game.bad = true;
      publish(S);
    },
    done(S) { game.done = true; publish(S, true); ready = null; put({ st: 'end', rdy: null }); },
    leave() { if (game && !game.done) put({ bye: game.id }); game = null; out = null; ready = null; put({ rdy: null, st: 'menu', ch: null, ac: null, g: null }); },
  };
})();

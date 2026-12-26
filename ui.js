// Ekran, girdi ve maç döngüsü.
{
  const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
  const LV = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }, { STAT, CARDS, DT, H } = Sim;
  let S, V, pend = [], stall = 0, bots, mode = 'menu', level = 'kolay', sel = -1, ghost = null, drag = false, acc = 0, last = 0, u = 20, w = 0, h = 0, dpr = 1, crowns = 0, said = {}, sayT = 0, endT = 0;

  // V: oyuncunun gördüğü maç. Arkadaş maçında ikinci oyuncu sahayı 180° çevrilmiş görür, kendisi hep mavi ve alttadır.
  const twin = new WeakMap(), side = () => friend ? friend.side : 0;
  let friend = null;
  const turn = o => { let m = twin.get(o); if (!m) twin.set(o, m = {}); Object.assign(m, o); for (const k of ['x', 'px', 'sx', 'tx']) if (k in o) m[k] = 18 - o[k]; for (const k of ['y', 'py', 'sy', 'ty']) if (k in o) m[k] = 30 - o[k]; if ('side' in o) m.side = 1 - o.side; if (o.face) m.face = -o.face; return m; };
  function look() {
    if (!friend) return V = S;
    pend = pend.filter(p => p.t >= S.tick); const f = a => side() ? [a[1], a[0]] : a.slice();
    V = { ...S, elixir: f(S.elixir), hand: f(S.hand), queue: f(S.queue), crowns: f(S.crowns), winner: S.winner < 0 ? -1 : S.winner ^ side() };
    if (side()) { V.ents = S.ents.map(turn); V.shots = S.shots.map(turn); V.fx = S.fx.map(turn); }
    for (const p of pend) V.elixir[0] = Math.max(0, V.elixir[0] - CARDS[p.card].cost);
    return V;
  }
  const busy = i => pend.some(p => p.card === V.hand[0][i]);

  const hand = [];
  for (let i = 0; i < 4; i++) {
    const b = document.createElement('button'); b.className = 'card'; b.innerHTML = '<canvas></canvas><b></b><span></span>'; $('hand').append(b); hand.push(b);
    b.addEventListener('pointerdown', e => { if (mode !== 'play' || busy(i)) return; b.setPointerCapture(e.pointerId); b.was = sel === i; sel = i; drag = true; ghost = null; });
    b.addEventListener('pointermove', e => { if (drag && sel === i) aim(e); });
    b.addEventListener('pointerup', e => { if (!drag) return; drag = false; aim(e); if (ghost) drop(); else if (b.was) sel = -1; });
    b.addEventListener('pointercancel', () => { drag = false; ghost = null; });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (mode === 'play') sel = i; } });
  }
  const nextCv = $('next').querySelector('canvas');

  function aim(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const m = sel < 0 ? null : Stage.pick(x, y);
    ghost = !m || x < 0 || y < 0 || x > r.width || y > r.height ? null : Sim.snap(V, 0, V.hand[0][sel], m.x, m.y);
  }
  function drop() {
    if (!ghost || sel < 0) return;
    const card = V.hand[0][sel];
    if (S.over) sel = -1;
    else if (friend) { if (V.elixir[0] >= CARDS[card].cost && !busy(sel)) { const p = side() ? { x: 18 - ghost.x, y: 30 - ghost.y } : ghost; pend.push({ card, x: ghost.x, y: ghost.y, t: Net.move(S, card, p.x, p.y) }); sel = -1; look(); } else say('İksir yetmiyor', 900); }
    else if (Sim.play(S, 0, sel, ghost.x, ghost.y)) sel = -1; else say('İksir yetmiyor', 900);
    ghost = null;
  }
  cv.addEventListener('pointerdown', e => { if (mode !== 'play' || sel < 0) return; cv.setPointerCapture(e.pointerId); drag = true; aim(e); });
  cv.addEventListener('pointermove', e => { if (mode === 'play' && sel >= 0 && (drag || e.pointerType === 'mouse')) aim(e); });
  cv.addEventListener('pointerup', e => { if (!drag) return; drag = false; aim(e); drop(); });
  cv.addEventListener('pointercancel', () => { drag = false; ghost = null; });
  cv.addEventListener('pointerleave', () => { if (!drag) ghost = null; });
  addEventListener('keydown', e => {
    if (mode === 'play' && e.key >= '1' && e.key <= '4' && !busy(+e.key - 1)) sel = +e.key - 1;
    if (e.key === 'Escape') mode === 'play' ? pause() : mode === 'pause' && resume();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !friend) pause(); });

  function say(t, ms = 1600) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), ms); }
  function show(m) { mode = m; $('menu').hidden = m !== 'menu'; $('lobby').hidden = m !== 'lobby'; $('stop').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; $('pause').style.visibility = m === 'play' ? '' : 'hidden'; }
  function menu(m) { if (friend) { Net.leave(); friend = null; } S = Sim.create(Date.now()); bots = [Bot.create(0, 'zor'), Bot.create(1, 'zor')]; reset(); $('who').textContent = 'Kırmızı bot'; $('lvl').textContent = 'Seni bekliyor'; show(m === 'lobby' ? m : 'menu'); people(); }
  function start(l) { friend = null; Net.state('bot'); $('who').textContent = 'Kırmızı bot'; level = l; S = Sim.create(Date.now()); bots = [Bot.create(1, l)]; reset(); $('lvl').textContent = LV[l]; show('play'); say('Başla!'); }
  function duel() { // arkadaş maçı başladı
    friend = Net.game; S = Sim.create(friend.seed); bots = []; reset(); $('who').textContent = friend.name; $('lvl').textContent = 'Arkadaş maçı'; show('play'); $('ask').hidden = true; say('Başla!');
  }
  function forfeit(t) { const n = friend.name; Net.done(S); sel = -1; $('res').textContent = 'Maç bitti'; $('s0').textContent = V.crowns[0]; $('s1').textContent = V.crowns[1]; $('why').textContent = `${n}: ${t}`; buttons(); show('end'); }
  function buttons() { $('again').textContent = friend ? 'Rövanş iste' : 'Tekrar oyna'; $('again').disabled = false; $('home').textContent = friend ? 'Lobiye dön' : 'Zorluk seç'; }
  // Davet linki (claude.ai dışındaki sürüm)
  const roomIn = () => (location.hash.match(/^#oda-([a-z0-9]{8,20})$/) || [])[1], nick = () => $('nick').value.trim().slice(0, 16);
  let guest = false; try { $('nick').value = localStorage.getItem('kb-ad') || ''; } catch {}
  $('nick').oninput = () => { try { localStorage.setItem('kb-ad', nick()); } catch {} Net.nick(nick()); };
  function lobby(code) {
    if (Net.web) { if (Net.code !== (code || Net.code) || !Net.code) { code ||= Relay.code(10); history.replaceState(null, '', '#oda-' + code); Net.open(code, nick()); } if (!guest) Net.arm(nick()); }
    show('lobby'); people();
  }
  const link = () => location.href.split('#')[0] + '#oda-' + Net.code;
  async function copy() { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link kopyalandı'; } catch { $('url').hidden = false; $('url').value = link(); $('url').select(); } setTimeout(() => $('copy').textContent = 'Linki kopyala', 2500); }
  $('copy').onclick = copy;
  $('invite').onclick = async () => { if (!navigator.share) return copy(); try { await navigator.share({ title: 'Köprübaşı', text: (nick() || 'Bir arkadaşın') + ' seni Köprübaşı maçına çağırıyor! Linke dokun, maç başlasın:', url: link() }); } catch (e) { if (e.name !== 'AbortError') copy(); } };
  $('ready').onclick = () => { guest = false; Net.arm(nick()); people(); };
  function webLobby() {
    const st = Net.status, n = Net.others().length; $('lobT').textContent = guest ? 'Maça davetlisin!' : 'Meydan oku';
    $('net').textContent = st === 'wait' ? 'Bağlanıyor…' : st === 'off' ? 'Bağlantı koptu, yeniden deneniyor…' : guest ? (n ? 'Arkadaşın seni bekliyor.' : 'Adını yaz ve katıl. Arkadaşın sayfaya dönünce maç başlar.') : n ? 'Arkadaşın burada, hazır olması bekleniyor…' : 'Linki gönder ve bu sayfaya dön. Arkadaşın katılınca maç kendiliğinden başlar.';
    $('ready').hidden = !guest; $('invite').hidden = $('copy').hidden = guest;
    const inc = Net.incoming(); $('ask').hidden = !inc; if (inc) $('asker').textContent = Net.nameOf(inc);
  }
  function people() {
    if (Net.web) return webLobby();
    const st = Net.status, all = Net.others(), box = $('peers');
    $('net').textContent = st === 'none' ? 'Canlı bağlantı burada kurulamadı. Sayfayı claude.ai üzerinde, hesabınla giriş yapmış olarak aç.' : st === 'wait' ? 'Bağlanıyor…' : st === 'off' ? 'Bağlantı koptu, yeniden deneniyor…' : all.length ? 'Sayfada olanlar:' : 'Şu an burada yalnızsın. Arkadaşın bu sayfayı açınca adı burada belirir.';
    box.replaceChildren(...all.slice(0, 8).map(p => {
      const r = document.createElement('div'), n = document.createElement('span'), b = document.createElement('button'), mine = Net.out?.to === p.peer, playing = p.presence.st === 'play' || p.presence.st === 'bot';
      n.textContent = Net.nameOf(p); b.textContent = mine ? 'Vazgeç' : p.presence.st === 'play' ? 'Maçta' : 'Meydan oku'; b.disabled = p.presence.st === 'play' || !mine && !!Net.out; b.onclick = () => mine ? Net.cancel() : Net.challenge(p.peer); if (mine) b.className = 'alt'; r.append(n, b); return r;
    }));
    const inc = Net.incoming(); $('ask').hidden = !inc; if (inc) { $('asker').textContent = Net.nameOf(inc); if (mode === 'play' && !friend) pause(); }
  }
  function news(k) {
    if (k === 'start') return duel();
    if (k === 'no' || k === 'gone') { say(k === 'no' ? 'Rakip kabul etmedi' : 'Rakip sayfadan ayrıldı', 2200); if (mode === 'end') { $('again').disabled = false; $('again').textContent = 'Rövanş iste'; $('why').textContent = k === 'no' ? 'Rakip kabul etmedi.' : 'Rakip sayfadan ayrıldı.'; } }
    people();
  }
  $('duel').onclick = () => { guest = false; lobby(); }; $('back').onclick = () => { if (Net.web) { Net.close(); history.replaceState(null, '', location.pathname + location.search); } else if (Net.out) Net.cancel(); show('menu'); };
  if (Net.web) { $('web').hidden = false; $('peers').hidden = true; }
  addEventListener('hashchange', () => { const c = roomIn(); if (c && c !== Net.code && !(friend && !friend.done)) { guest = true; menu('menu'); lobby(c); } });
  $('yes').onclick = () => { const p = Net.incoming(); if (p) Net.accept(p); }; $('no').onclick = () => { const p = Net.incoming(); if (p) Net.refuse(p); };
  function reset() { pend = []; stall = 0; look(); Stage.reset(); sel = -1; ghost = null; drag = false; crowns = 0; said = {}; endT = 0; acc = 0; $('say').classList.remove('on'); }
  function pause() { drag = false; ghost = null; $('stopT').textContent = friend ? 'Maç sürüyor' : 'Duraklatıldı'; show('pause'); }
  function resume() { show('play'); }
  document.querySelectorAll('[data-l]').forEach(b => b.onclick = () => start(b.dataset.l));
  $('pause').onclick = pause; $('go').onclick = resume; $('quit').onclick = $('home').onclick = () => { const f = friend; menu(f ? 'lobby' : 'menu'); if (f) { guest = false; lobby(); } };
  $('again').onclick = () => { if (!friend) return start(level); if (!Net.others().some(p => p.peer === friend.peer)) return news('gone'); $('again').disabled = true; $('again').textContent = 'Cevap bekleniyor…'; Net.challenge(friend.peer); };

  function finish() {
    const W = V.winner, [a, b] = V.crowns;
    $('res').textContent = W < 0 ? 'Berabere' : W ? 'Kaybettin' : 'Kazandın!';
    $('s0').textContent = a; $('s1').textContent = b;
    $('why').textContent = W < 0 ? 'Kuleler eşit hasarla ayakta kaldı.' : a === 3 || b === 3 ? (W ? 'Ana kulen yıkıldı.' : 'Rakibin ana kulesini yıktın.') : a === b ? (W ? 'Uzatma bitti, en çok hasarı senin kulen aldı.' : 'Uzatma bitti, en çok hasarı rakip kule aldı.') : (W ? 'Rakip daha çok kule yıktı.' : 'Daha çok kule yıktın.');
    if (friend) Net.done(S); buttons(); show('end'); people();
  }

  function face(c, card, bg) { // kart resmi
    const r = c.getBoundingClientRect(); if (!r.width) return;
    c.width = r.width * dpr; c.height = r.height * dpr;
    const k = c.getContext('2d'), W = c.width, Hh = c.height; k.fillStyle = bg; k.fillRect(0, 0, W, Hh); k.fillStyle = '#ffffff2b'; for (let i = 0; i < 10; i++) { k.beginPath(); k.moveTo(W / 2, Hh * .6); k.arc(W / 2, Hh * .6, W + Hh, i * .628, i * .628 + .3); k.fill(); } const q = k.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#ffffff55'); q.addColorStop(.4, '#ffffff00'); q.addColorStop(1, '#24132088'); k.fillStyle = q; k.fillRect(0, 0, W, Hh);
    const z = Math.min(W, Hh) * 1.12; k.drawImage(pics[card], (W - z) / 2, Hh - z * .97, z, z);
  }
  const BG = { sovalye: '#8fb7d9', okcu: '#a9cf8a', dev: '#f0a35e', iskelet: '#7a6a8f', tank: '#e6c15a', ejder: '#f2907b', ates: '#7a2f3f', top: '#8ecbc4' };
  const set = (e, k, val) => { if (e[k] !== val) e[k] = val; };
  let cw = 0;
  function hud() {
    const el = V.elixir[0], left = Math.max(0, Math.ceil(Sim.timeLeft(S))), size = hand[0].clientWidth;
    hand.forEach((b, i) => {
      const card = V.hand[0][i], c = CARDS[card];
      if (b.card !== card || cw !== size) { b.card = card; face(b.firstChild, card, BG[card]); b.children[1].textContent = c.cost; b.children[2].textContent = c.name; b.setAttribute('aria-label', `${c.name}, ${c.cost} iksir`); }
      b.classList.toggle('sel', sel === i && mode === 'play'); b.classList.toggle('poor', el < c.cost || busy(i)); b.style.setProperty('--f', Math.max(0, 100 - el / c.cost * 100) + '%');
    });
    const n = V.queue[0][0]; if (nextCv.card !== n || cw !== size) { nextCv.card = n; face(nextCv, n, BG[n]); }
    cw = size;
    set($('ev'), 'textContent', String(Math.floor(el))); $('bar').firstChild.style.transform = `scaleX(${el / 10})`;
    set($('time'), 'textContent', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); $('time').style.color = S.t > Sim.MATCH - 30 ? '#ffd24a' : '';
    set($('c0'), 'textContent', String(V.crowns[0])); set($('c1'), 'textContent', String(V.crowns[1]));
    const sum = V.crowns[0] + V.crowns[1]; if (sum > crowns) { crowns = sum; if (mode === 'play' && !S.over) say('Kule yıkıldı!'); }
    if (mode === 'play') { if (Sim.doubled(S) && !said.d) { said.d = 1; say('İksir iki kat!'); } if (S.t >= Sim.MATCH && !S.over && !said.o) { said.o = 1; say('Uzatma: ilk kule kazanır', 2200); } }
  }

  function resize() {
    const r = $('stage').getBoundingClientRect(); if (!r.width || !r.height) return; dpr = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height;
    cv.width = w * dpr; cv.height = h * dpr; Stage.resize(w, h, dpr); u = Stage.project(9.5, 15, 0)[0] - Stage.project(8.5, 15, 0)[0]; cw = 0;
  }

  function bar(e, x, y) {
    const s = STAT[e.type], f = Math.max(0, e.hp / s.hp); if (f >= .999 && !s.tower) return;
    const W = (s.tower ? 2.6 : Math.max(.9, s.r * 2)) * u, hh = s.tower ? u * .42 : u * .24;
    g.fillStyle = '#33202b'; g.beginPath(); g.roundRect(x - W / 2 - 1.5, y - 1.5, W + 3, hh + 3, 3); g.fill();
    g.fillStyle = Models.TEAM[e.side].m; g.fillRect(x - W / 2, y, W * f, hh); g.fillStyle = Models.TEAM[e.side].l; g.fillRect(x - W / 2, y, W * f, hh * .5);
    if (s.tower) { g.font = `800 ${Math.max(11, u * .62)}px "Baloo 2",sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#33202b'; g.fillStyle = '#fff'; g.strokeText(Math.ceil(e.hp), x, y - 2); g.fillText(Math.ceil(e.hp), x, y - 2); }
  }

  const TALL = { sovalye: 3, okcu: 2.6, dev: 4.1, iskelet: 2, tank: 2.5, ejder: 4, top: 1.9 };
  function draw(a, dt) {
    const card = mode === 'play' && sel >= 0 ? V.hand[0][sel] : null;
    const w8 = !card && pend[0];
    Stage.frame(V, a, dt, w8 ? { card: w8.card, ghost: w8, quiet: 1 } : { card, ghost });
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    for (const e of V.ents) {
      const s = STAT[e.type], px = e.px + (e.x - e.px) * a, py = e.py + (e.y - e.py) * a;
      if (s.tower) { const [x, y] = Stage.project(px, py + (e.side ? 1.7 : 2), 0); bar(e, x, y); continue; }
      const [x, y] = Stage.project(px, py, TALL[e.type]);
      if (e.wait > 0) { g.fillStyle = '#241320'; g.beginPath(); g.arc(x, y, u * .5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, u * .4, -1.57, -1.57 + 6.28 * Math.min(1, e.wait)); g.fill(); } else bar(e, x, y);
    }
  }

  function tick() { for (const b of bots) Bot.think(S, b); Sim.step(S); }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (friend && !friend.done) {
      acc += dt * (Net.ahead(S) > 7 ? .93 : 1); let moved = 0;
      while (acc >= DT && !S.over) { if (!Net.ready(S)) { acc = DT; break; } Net.apply(S); Sim.step(S); Net.after(S); acc -= DT; moved = 1; }
      if (S.over) { Sim.step(S); acc = 0; }
      stall = moved || S.over ? 0 : stall + dt; if (stall > 1) say('Rakip bekleniyor…', 400);
      if (!S.over) { if (friend.bad) forfeit('iki taraf farklı sonuç hesapladı, maç geçersiz.'); else if (stall > .5 && friend.bye) forfeit('maçtan ayrıldı, sen kazandın.'); else if (stall > 30 && friend.left || stall > 45) forfeit('bağlantısı koptu.'); }
    } else if (mode === 'menu' || mode === 'lobby' || mode === 'play') { acc += dt; while (acc >= DT) { tick(); acc -= DT; } }
    look();
    if (S.over && (mode === 'play' || friend && !friend.done && mode === 'pause')) { sel = -1; ghost = null; if ((endT += dt) > 1.3) finish(); }
    if (S.over && !friend && (mode === 'menu' || mode === 'lobby')) menu(mode);
    draw(Math.min(1, acc / DT), mode === 'pause' && !friend ? 0 : dt); hud();
  }
  let pics;
  try { pics = Stage.start($('gl')); } catch (e) { $('stage').insertAdjacentHTML('beforeend', '<p style="padding:24px">Bu tarayıcı 3B grafik (WebGL) açamadı. Başka bir tarayıcıda dene.</p>'); throw e; }
  window.PICS = pics;
  new ResizeObserver(resize).observe($('stage'));
  const boot = d => {
    menu(); resize();
    if (d && d.S && LV[d.level]) { S = d.S; level = d.level; bots = d.bots; reset(); $('lvl').textContent = LV[level]; crowns = S.crowns[0] + S.crowns[1]; show(S.over ? 'play' : 'pause'); }
    Net.init(news); if (Net.web && roomIn()) { guest = true; lobby(roomIn()); } requestAnimationFrame(loop);
  };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => !friend && (mode === 'play' || mode === 'pause') ? { S, bots, level } : {});
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
}

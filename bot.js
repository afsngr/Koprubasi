// Kural tabanlı rakip. Oyuncuyla aynı Sim.play kapısını kullanır, hile yapmaz (Kolay seviyede iksiri yavaş dolar).
const Bot = (() => {
  const LEVEL = {
    kolay: { every: 2.6, push: 7, miss: .45, rate: .75 },
    orta: { every: 2.2, push: 8.5, miss: .28, rate: .95 },
    zor: { every: .6, push: 7.5, miss: 0, rate: 1 },
  };
  const COUNTER = {
    dev: ['tank', 'iskelet', 'top', 'okcu', 'sovalye', 'ejder'],
    tank: ['iskelet', 'sovalye', 'top', 'okcu', 'tank', 'ejder'],
    sovalye: ['iskelet', 'tank', 'ejder', 'okcu', 'top', 'sovalye'],
    ejder: ['okcu', 'ejder'],
    iskelet: ['ejder', 'sovalye', 'okcu', 'top'],
    okcu: ['sovalye', 'ejder', 'iskelet', 'tank'],
    top: [],
  };
  const { STAT, CARDS, H, W } = Sim;
  const worth = e => CARDS[e.type].cost / CARDS[e.type].n * (.4 + .6 * e.hp / STAT[e.type].hp);
  const create = (side, level) => ({ side, level, next: 2 });

  function think(S, bot) {
    const L = LEVEL[bot.level], me = bot.side;
    S.rate[me] = L.rate;
    if (S.over || S.t < bot.next) return;
    bot.next = S.t + L.every * (.7 + Sim.rnd(S) * .6);
    const Y = y => me ? H - y : y; // benim gözümden: kendi üssüm hep y=30 tarafında
    const el = S.elixir[me], hand = S.hand[me];
    const has = c => { const i = hand.indexOf(c); return i >= 0 && el >= CARDS[c].cost ? i : -1; };
    const put = (c, x, y) => { const i = has(c); return i >= 0 && Sim.play(S, me, i, x, Y(y)); };
    const first = (list, x, y) => list.some(c => put(c, x, y(c)));

    if (Sim.rnd(S) < L.miss) { // hata payı: rastgele oyna ya da bekle
      const c = hand[Math.floor(Sim.rnd(S) * 4)];
      if (el >= 5 && c !== 'ates') put(c, 2 + Sim.rnd(S) * 14, 17 + Sim.rnd(S) * 8);
      return;
    }
    const units = S.ents.filter(e => !STAT[e.type].tower), foes = units.filter(e => e.side !== me), mine = units.filter(e => e.side === me);

    if (has('ates') >= 0) {
      let best, bv = 0;
      for (const f of foes) {
        let v = 0; for (const o of foes) if (Math.hypot(o.x - f.x, o.y - f.y) < 2.2) v += worth(o) * Math.min(1, 570 / o.hp);
        if (v > bv) { bv = v; best = f; }
      }
      const weak = S.ents.find(e => e.side !== me && STAT[e.type].tower && e.hp <= 200);
      if (weak) return put('ates', weak.x, Y(weak.y));
      if (best && bv >= 3.2) return put('ates', best.x, Y(best.y) + (best.moving ? .8 : 0));
    }

    // Savunma: koridordaki tehdit, oradaki savunmamdan değerliyse karşılık ver
    for (const left of [true, false]) {
      const here = e => (e.x < W / 2) === left;
      const th = foes.filter(e => here(e) && Y(e.y) > 12.5 && e.type !== 'top');
      if (!th.length) continue;
      const need = th.reduce((a, e) => a + worth(e), 0), got = mine.filter(e => here(e) && Y(e.y) > 13).reduce((a, e) => a + worth(e), 0);
      if (need < 1.2 || got >= need * .9) continue;
      const lead = th.reduce((a, b) => worth(a) >= worth(b) ? a : b), ly = Y(lead.y);
      const x = lead.x + (W / 2 - lead.x) * .3;
      if (first(COUNTER[lead.type], x, c => Math.min(27, Math.max(17, ly + (c === 'okcu' || c === 'top' ? 5 : 1.5))))) return;
      return; // kart yoksa iksir biriktir
    }

    // Hücum
    const tank = mine.filter(e => ['dev', 'sovalye', 'tank'].includes(e.type) && Y(e.y) < 26).sort((a, b) => b.hp - a.hp)[0];
    if (tank && el >= 5 && Y(tank.y) > 7 && first(['ejder', 'okcu', 'tank', 'iskelet'], tank.x, () => Math.max(17, Y(tank.y) + 2))) return;
    if (el < (Sim.doubled(S) ? L.push - 1.5 : L.push)) return;
    const t = S.ents.filter(e => e.side !== me && e.type === 'yan').sort((a, b) => a.hp - b.hp)[0];
    const lane = t && t.hp < 2400 ? t.x : Sim.BRIDGES[Math.floor(Sim.rnd(S) * 2)];
    if (first(['dev'], lane, () => el > 9 ? 26 : 18)) return;
    if (first(['tank', 'sovalye', 'ejder', 'okcu'], lane, () => 17.5)) return;
    if (el > 9.5) first(['iskelet', 'top'], lane, c => c === 'top' ? 19 : 17.5);
  }
  return { LEVEL, create, think };
})();

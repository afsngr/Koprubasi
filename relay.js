// Hesapsız bağlantı: odadaki telefonlar herkese açık ücretsiz aktarıcılar (MQTT, wss) üzerinden haberleşir.
// Aynı anda birkaç aktarıcı kullanılır; biri çökerse maç sürer. Net'in beklediği "room" arayüzünü sağlar.
const Relay = (() => {
  const BROKERS = window.RELAYS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder(), ALIVE = 7000;
  const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { const len = []; let n = body.length; do { let b = n % 128; n = n >> 7; len.push(n ? b | 128 : b); } while (n); return new Uint8Array([head, ...len, ...body]); };

  // Tek aktarıcıya bağlantı: MQTT 3.1.1, QoS 0
  function link(url, base, onMsg, onState) {
    let ws, up = false, closed = false, wait = 800, ping, buf = new Uint8Array(0), retry;
    const send = p => { if (ws && ws.readyState === 1) ws.send(p); };
    function down() { if (up) { up = false; onState(); } clearInterval(ping); }
    function open() {
      if (closed || ws && ws.readyState < 2) return; clearTimeout(retry);
      let s; try { s = new WebSocket(url, 'mqtt'); } catch { return; } ws = s; s.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
      const guard = setTimeout(() => !up && s.close(), 8000);
      s.onopen = () => s.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('kb' + code(12))]));
      s.onmessage = e => { const d = new Uint8Array(e.data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j; read(); };
      s.onclose = () => { clearTimeout(guard); if (ws !== s) return; down(); if (!closed) { retry = setTimeout(open, wait); wait = Math.min(8000, wait * 1.7); } };
    }
    function read() {
      for (;;) {
        let n = 0, m = 1, i = 1, b; do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128 && i < 5);
        if (buf.length < i + n) return; const t = buf[0] >> 4, p = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (t === 2) { if (p[1]) return ws.close(); send(packet(0x82, [0, 1, ...str(base + '/+'), 0])); }
        if (t === 9) { up = true; wait = 800; ping = setInterval(() => send(new Uint8Array([0xC0, 0])), 20000); onState(); }
        if (t === 3) { const k = p[0] << 8 | p[1]; onMsg(dec.decode(p.subarray(2, 2 + k)), dec.decode(p.subarray(2 + k))); }
      }
    }
    open();
    return { get up() { return up; }, open, publish: (topic, text) => up && send(packet(0x30, [...str(topic), ...enc.encode(text)])), close() { closed = true; clearTimeout(retry); down(); ws && ws.close(); } };
  }

  function join(name) {
    const base = 'koprubasi/v1/' + name, id = code(12), self = { peer: id, by: null, isMe: true, sameTab: true, kind: 'viewer', presence: {} }, peers = new Map([[id, self]]), seen = {}, H = [], C = [];
    let seq = Date.now(), dirty = true, lastSent = 0, awake = !document.hidden, was = null;
    const fire = () => H.forEach(h => h()), up = () => links.some(l => l.up);
    const state = () => { dirty = true; if (up() !== was) { was = up(); C.forEach(c => c(was)); } };
    function hear(topic, text) {
      const p = topic.slice(base.length + 1); if (p === id || !/^[a-z0-9]{12}$/.test(p) || text.length > 6000 || !awake) return;
      let m; try { m = JSON.parse(text); } catch { return; } if (!m || !(m.k > (seen[p] || 0))) return; seen[p] = m.k;
      if (m.off) { if (peers.delete(p)) fire(); return; } if (!m.p || typeof m.p !== 'object' || peers.size > 8 && !peers.has(p)) return;
      const o = peers.get(p), j = JSON.stringify(m.p); if (o) { o.at = Date.now(); if (o.j === j) return; }
      peers.set(p, { peer: p, by: null, isMe: false, sameTab: false, kind: 'viewer', presence: m.p, at: Date.now(), j }); if (!o) dirty = true; fire();
    }
    const out = o => { const t = JSON.stringify({ k: ++seq, ...o }); links.forEach(l => l.publish(base + '/' + id, t)); };
    const links = BROKERS.map(u => link(u, base, hear, () => state()));
    const timer = setInterval(() => {
      if (!awake) return; const now = Date.now(); if (now - lastSent > (dirty ? 90 : 1500)) { dirty = false; lastSent = now; out({ p: self.presence }); }
      let gone = false; for (const [k, p] of peers) if (k !== id && now - p.at > ALIVE) { peers.delete(k); gone = true; } if (gone) fire();
    }, 30);
    const vis = () => { if (document.hidden) { out({ off: 1 }); awake = false; } else { awake = true; dirty = true; for (const p of peers.values()) p.at = Date.now(); links.forEach(l => l.open()); } fire(); };
    const bye = () => out({ off: 1 });
    document.addEventListener('visibilitychange', vis); addEventListener('pagehide', bye);
    return {
      name, peers: () => [...peers.values()], onPeers(h) { H.push(h); setTimeout(h); }, onConnection(c) { C.push(c); setTimeout(() => c(up())); },
      async presence(patch) { const p = { ...self.presence, ...patch }; for (const k in p) if (p[k] === null) delete p[k]; self.presence = p; dirty = true; },
      close() { bye(); clearInterval(timer); document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', bye); H.length = C.length = 0; setTimeout(() => links.forEach(l => l.close()), 200); },
    };
  }
  return { join, code };
})();

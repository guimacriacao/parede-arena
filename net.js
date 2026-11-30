// Parede Arena · comunicação em tempo real via Supabase Realtime (broadcast).
// Não usa banco de dados: as mensagens só passam entre quem está na mesma sala.
(function () {
  const cfg = window.ARENA_CONFIG || {};
  function randomId() { return Math.random().toString(36).slice(2, 10); }
  function stableId(role) {
    const k = 'parede-arena:id:' + role;
    try { let v = sessionStorage.getItem(k); if (!v) { v = randomId(); sessionStorage.setItem(k, v); } return v; } catch { return randomId(); }
  }
  function banner(text) {
    let el = document.getElementById('net-banner');
    if (!el) {
      el = document.createElement('div'); el.id = 'net-banner';
      el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99;padding:8px 12px;text-align:center;font:700 14px system-ui,sans-serif;background:#FF7466;color:#1a1730';
      document.body.appendChild(el);
    }
    el.textContent = text; el.style.display = text ? 'block' : 'none';
  }
  // Código de sala: 4 caracteres sem letras ambíguas
  window.newRoomCode = function () {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = '';
    for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  };
  window.roomFromUrl = function () {
    const v = new URLSearchParams(location.search).get('sala');
    return v ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : '';
  };
  window.createLink = function ({ role, room, onMessage, onReady }) {
    const id = stableId(role);
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) {
      banner('Falta configurar o Supabase em config.js.');
      return { id, send() {}, ready: () => false };
    }
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
    const ch = sb.channel('parede-arena-' + room, { config: { broadcast: { self: false, ack: false } } });
    let ready = false;
    ch.on('broadcast', { event: 'm' }, ({ payload }) => {
      if (!payload || (payload.to && payload.to !== id)) return;
      onMessage(payload.msg, payload.from, payload.role);
    });
    ch.subscribe((status) => {
      ready = status === 'SUBSCRIBED';
      banner(ready ? '' : (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') ? 'Sem conexão. Tentando de novo…' : '');
      if (ready && onReady) onReady();
    });
    return {
      id,
      ready: () => ready,
      send(msg) {
        if (!ready) return;
        ch.send({ type: 'broadcast', event: 'm', payload: { from: id, role, to: msg.to || null, msg } });
      },
    };
  };
})();

/* SeatBreak and the VR All-Access Pass. Asleep until midnight Mountain Time, December 31, 2026: until then every room is open
   and this file contacts nobody. After that the lobby and the Toy Workshop stay free, and the other rooms need the pass.
   Add ?passpreview=1 to the address to see the locked version early. */
(() => {
  'use strict';
  const START = Date.UTC(2027, 0, 1, 7), DAY = 864e5, KEY = 'sb-pass', FREE = ['hub', 'kids'];
  const API = 'https://vra-pass.pages.dev/api/game', UNLOCK = 'https://virtualrealityadventure.com/unlock/?game=seatbreak';
  const preview = new URLSearchParams(location.search).has('passpreview');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
  const asleep = () => !preview && Date.now() < START;
  // Works offline for up to 7 days after the last good check.
  const good = () => { const s = read(); return !!s.key && Date.now() < s.until && Date.now() - s.seen < 7 * DAY; };
  const call = async body => { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: 'seatbreak', ...body }) }); if (!r.ok) throw new Error('pass ' + r.status); return r.json(); };
  let box = null;
  function panel(title, text, unlocked) {
    if (box) box.remove();
    box = document.createElement('dialog');
    box.setAttribute('aria-labelledby', 'pass-h');
    box.style.cssText = 'font:18px/1.45 system-ui;max-width:26rem;border:2px solid #ffb547;border-radius:16px;padding:24px;background:#101426;color:#fff';
    const h = document.createElement('h2'), p = document.createElement('p'), row = document.createElement('div');
    h.id = 'pass-h'; h.textContent = title; h.style.marginTop = '0'; p.textContent = text; row.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px';
    const css = 'font:700 18px system-ui;min-height:48px;padding:10px 18px;border-radius:10px;border:2px solid #ffb547;cursor:pointer;';
    if (!unlocked) { const a = document.createElement('button'); a.type = 'button'; a.textContent = 'Unlock the rooms'; a.style.cssText = css + 'background:#ffb547;color:#14100a'; a.onclick = () => { location.href = UNLOCK; }; row.append(a); }
    const c = document.createElement('button'); c.type = 'button'; c.textContent = unlocked ? 'Play' : 'Keep playing free'; c.style.cssText = css + 'background:transparent;color:#fff'; c.onclick = () => box.close(); row.append(c);
    box.append(h, p, row); document.body.append(box); box.showModal();
  }
  window.SBPass = {
    ok: room => asleep() || FREE.includes(room) || good(),
    /** say = the game's own message line, xr = the renderer's headset link. In VR the message shows first, then the headset view closes. */
    ask(say, xr) {
      const show = () => panel('This room is in the VR pass', 'The Toy Workshop is free to play. One pass opens every SeatBreak room and our other VR games. Playing with a grown-up? You can ask them to unlock it.');
      const s = xr && xr.getSession && xr.getSession();
      if (!s) return show();
      try { say('This room is in the VR pass. Opening the unlock page...', '#ffd27a', 5); } catch {}
      setTimeout(() => { s.addEventListener('end', show, { once: true }); s.end().catch(show); }, 3500);
    },
  };
  const hash = /^#vrpass=([0-9a-f]{64})$/.exec(location.hash);
  if (hash) {
    history.replaceState(null, '', location.pathname + location.search);
    call({ ticket: hash[1] }).then(j => { if (!j.active || !j.key) throw 0; save({ key: j.key, until: j.until, seen: Date.now() }); panel('You\'re in!', 'Every SeatBreak room is unlocked on this device.', true); })
      .catch(() => panel('That didn\'t finish', 'We could not unlock the rooms just now. Please try once more.'));
  } else if (!asleep()) {
    const s = read();
    if (s.key && (Date.now() - s.seen > DAY || Date.now() >= s.until)) call({ key: s.key }).then(j => save(j.active ? { key: s.key, until: j.until, seen: Date.now() } : null)).catch(() => {});
  }
})();

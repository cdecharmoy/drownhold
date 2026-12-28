/* Playtest kit: anonymous play counts and the after-match question, sent to a Google Form.
   Nothing is sent until KIT.url and KIT.field are filled in, and only from the public page. */
const KIT = { url: '', field: '' }; // url: https://docs.google.com/forms/d/e/…/formResponse   field: entry.123456789

const Kit = (() => {
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem('spanfall-' + k)); return v === null ? d : v; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem('spanfall-' + k, JSON.stringify(v)); } catch { } };
  const on = () => !!(KIT.url && KIT.field) && (location.hostname.endsWith('github.io') || !!window.KIT_TEST);
  const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }; // the player's own calendar day
  let who = null, errors = 0, match = null;

  function me() { // a random number for this phone, never a name
    if (who) return who;
    who = get('kit', null) || { id: Math.random().toString(36).slice(2, 10), first: today(), visits: 0, matches: 0, group: '' };
    const g = new URLSearchParams(location.search).get('g'); if (g) who.group = g.slice(0, 12);
    return who;
  }
  function send(e, more) {
    if (!on()) return;
    const u = me(), row = { e, id: u.id, g: u.group, day: today() - u.first, visit: u.visits, m: u.matches, at: new Date().toISOString().slice(0, 16), ...more };
    const body = new URLSearchParams({ [KIT.field]: JSON.stringify(row) });
    try { if (!navigator.sendBeacon(KIT.url, body)) fetch(KIT.url, { method: 'POST', mode: 'no-cors', keepalive: true, body }); } catch { }
  }
  const secs = () => Math.round((performance.now() - match.from) / 1000);
  const speed = () => match.frames ? { fps: Math.round(match.frames / match.drawn), stalls: match.stalls } : {};

  addEventListener('error', e => { if (errors++ < 3) send('error', { msg: String(e.message).slice(0, 200), line: `${String(e.filename).split('/').pop()}:${e.lineno}` }); });
  addEventListener('pagehide', () => { if (match) send('leave', { how: 'closed', secs: secs(), ...speed() }); match = null; });

  return {
    on,
    open() { if (!on()) return; const u = me(); u.visits++; set('kit', u); send('open', { w: screen.width, h: screen.height, os: /iPhone|iPad|Android|Windows|Mac/.exec(navigator.userAgent)?.[0] || '' }); },
    start(info) { if (!on()) return; const u = me(); u.matches++; set('kit', u); match = { from: performance.now(), frames: 0, drawn: 0, stalls: 0 }; send('start', info); },
    frame(dt) { if (!match || document.hidden || dt <= 0) return; match.frames++; match.drawn += dt; if (dt >= .25) match.stalls++; }, // dt: seconds since the last frame
    end(info) { if (!match) return; send('end', { secs: secs(), ...speed(), ...info }); match = null; },
    leave(how) { if (!match) return; send('leave', { how, secs: secs(), ...speed() }); match = null; },
    note(msg) { send('note', { msg }); },
    rate(fun, text) { send('say', { fun, text: text.slice(0, 500) }); }
  };
})();

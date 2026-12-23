/* Matches play sideways. Safari cannot lock the screen, so on a phone held upright the whole page is drawn turned a quarter,
   and screen sizes, media queries and touches are turned to match. */
const Turn = (() => {
  let on = false, want = false; const coarse = matchMedia('(pointer: coarse)'), rules = [];
  for (const s of document.styleSheets) { try { for (const r of s.cssRules) if (r.media && /orientation|max-width|max-height/.test(r.media.mediaText)) rules.push([r, r.media.mediaText]); } catch { } } // fonts from elsewhere are not readable, and have none
  const fits = (q, w, h) => q.split(',').some(p => p.split(' and ').every(c => { const m = c.match(/(orientation|max-width|max-height):\s*(\w+)/); if (!m) return true; return m[1] === 'orientation' ? (m[2] === 'portrait') === (h >= w) : (m[1] === 'max-width' ? w : h) <= parseInt(m[2]); }));
  const api = {
    get on() { return on; },
    w: () => on ? innerHeight : innerWidth, h: () => on ? innerWidth : innerHeight,
    pt: e => on ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }, // a touch, in the page's own directions
    set(v) { want = v; apply(); },
  };
  function apply() {
    const next = want && coarse.matches && innerHeight > innerWidth; if (!next && !on) return; on = next;
    const root = document.documentElement, b = document.body.style, w = api.w(), h = api.h();
    root.classList.toggle('rot', on);
    b.width = on ? w + 'px' : ''; b.height = on ? h + 'px' : ''; b.transform = on ? `translate(${innerWidth}px,0) rotate(90deg)` : '';
    for (const [k, v] of [['--vw', w], ['--vh', h]]) if (on) root.style.setProperty(k, v / 100 + 'px'); else root.style.removeProperty(k);
    for (const [r, q] of rules) r.media.mediaText = on ? fits(q, w, h) ? 'all' : 'not all' : q;
  }
  addEventListener('resize', apply); // registered before the 3D view's own, so it sees the new shape
  return api;
})();

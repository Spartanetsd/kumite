/* KUMITE '88 — ui.js : DOM menu panels with touch, keyboard and gamepad navigation */
'use strict';
(function (K) {
  const UI = { root: null, items: [], fi: 0, back: null, custom: null, lockUntil: 0 };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  UI.esc = esc;
  UI.init = function () { UI.root = document.getElementById('ui'); };
  UI.clear = function () { UI.root.innerHTML = ''; UI.items = []; UI.fi = 0; UI.back = null; UI.custom = null; document.body.classList.remove('panel'); };
  UI.hidden = () => !UI.root.firstChild;
  UI.sound = n => K.Audio.sfx(n);

  function setFocus(i, silent) {
    if (!UI.items.length) return;
    i = (i + UI.items.length) % UI.items.length;
    UI.items.forEach((it, k) => it.el.classList.toggle('f', k === i));
    UI.fi = i; const el = UI.items[i].el;
    if (el.scrollIntoView) try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { }
    if (!silent) UI.sound('menu');
  }
  UI.setFocus = setFocus;

  function mkItem(spec) {
    const b = document.createElement('div'); b.className = 'it' + (spec.cls ? ' ' + spec.cls : '') + (spec.dis ? ' dis' : ''); b.setAttribute('role', 'button'); b.tabIndex = -1;
    const lab = (spec.icon ? '<i class="ico">' + esc(spec.icon) + '</i>' : '') + '<span class="lb">' + esc(spec.label) + (spec.sub ? '<small>' + esc(spec.sub) + '</small>' : '') + '</span>';
    const it = { el: b, spec };
    const render = () => {
      if (spec.t === 'toggle') b.innerHTML = lab + '<span class="v">' + (spec.get() ? K.L.t('on') : K.L.t('off')) + '</span>';
      else if (spec.t === 'cycle') { const v = spec.get(), o = spec.opts.find(x => x[0] === v) || spec.opts[0]; b.innerHTML = lab + '<span class="v">◀ ' + esc(o[1]) + ' ▶</span>'; }
      else if (spec.t === 'range') { b.innerHTML = lab; const r = document.createElement('input'); r.type = 'range'; r.min = spec.min !== undefined ? spec.min : 0; r.max = spec.max !== undefined ? spec.max : 1; r.step = spec.step || 0.05; r.value = spec.get(); r.addEventListener('input', () => { spec.set(+r.value); }); r.addEventListener('pointerdown', e => e.stopPropagation()); b.appendChild(r); it.range = r; }
      else b.innerHTML = lab + (spec.v ? '<span class="v">' + esc(spec.v) + '</span>' : '');
    };
    it.render = render; render();
    it.act = dir => {
      if (spec.dis) return;
      if (spec.t === 'toggle') { spec.set(!spec.get()); render(); UI.sound('select'); }
      else if (spec.t === 'cycle') { const i = spec.opts.findIndex(x => x[0] === spec.get()); const n = spec.opts[(i + (dir || 1) + spec.opts.length) % spec.opts.length]; spec.set(n[0]); render(); UI.sound('select'); }
      else if (spec.t === 'range') { const st = +(spec.step || 0.05), v = Math.max(+it.range.min, Math.min(+it.range.max, +it.range.value + (dir || 1) * st)); it.range.value = v; spec.set(v); UI.sound('menu'); }
      else if (spec.on) { UI.sound('select'); spec.on(it); }
    };
    b.addEventListener('click', e => { if (Date.now() < UI.lockUntil) return; const k = UI.items.indexOf(it); if (k >= 0) setFocus(k, true); if (spec.t !== 'range') it.act(1); e.stopPropagation(); });
    return it;
  }
  UI.item = mkItem;

  // o: {title, sub, items:[spec|{t:'html',html}|{t:'row',items:[...]}], back, wide, cls, focus}
  UI.panel = function (o) {
    UI.clear();
    const p = document.createElement('div'); p.className = 'pn' + (o.wide ? ' wide' : '') + (o.cls ? ' ' + o.cls : '');
    if (o.title) { const h = document.createElement('h1'); h.textContent = o.title; if (o.big) h.classList.add('big'); p.appendChild(h); }
    p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
    if (o.sub) { const h = document.createElement('h2'); h.textContent = o.sub; p.appendChild(h); }
    const add = (spec, parent) => {
      if (spec.t === 'html') { const d = document.createElement('div'); d.innerHTML = spec.html; parent.appendChild(d); if (spec.mount) spec.mount(d); return; }
      if (spec.t === 'row') { const r = document.createElement('div'); r.className = 'row'; parent.appendChild(r); spec.items.forEach(s => add(s, r)); return; }
      if (spec.t === 'el') { parent.appendChild(spec.el); return; }
      const it = mkItem(spec); parent.appendChild(it.el); UI.items.push(it);
    };
    (o.items || []).forEach(s => add(s, p));
    UI.root.appendChild(p);
    UI.back = o.back || null; UI.custom = o.nav || null;
    UI.lockUntil = Date.now() + (o.lock || 180);
    if (UI.items.length) setFocus(o.focus || 0, true);
    document.body.classList.add('panel');
    return p;
  };
  UI.nav = function (n) {
    if (UI.hidden()) return false;
    if (UI.custom && UI.custom(n) === true) return true;
    if (n === 'up') setFocus(UI.fi - 1); else if (n === 'down') setFocus(UI.fi + 1);
    else if (n === 'left' || n === 'right') { const it = UI.items[UI.fi]; if (it && (it.spec.t === 'cycle' || it.spec.t === 'range')) it.act(n === 'left' ? -1 : 1); else setFocus(UI.fi + (n === 'left' ? -1 : 1)); }
    else if (n === 'ok') { if (Date.now() < UI.lockUntil) return true; const it = UI.items[UI.fi]; if (it) it.act(1); }
    else if (n === 'back') { if (UI.back) { UI.sound('back'); UI.back(); } }
    else return false;
    return true;
  };
  UI.toast = function (title, text, ms) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = '<b>' + esc(title) + '</b>' + esc(text || '');
    const box = document.getElementById('toasts'); box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, ms || 3200);
  };
  K.UI = UI;
})(window.K88 = window.K88 || {});

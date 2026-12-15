/* Utilidades de interface compartilhadas. */
(function (EG) {
  'use strict';
  var UI = EG.UI = {};
  UI.$ = function (id) { return document.getElementById(id); };
  UI.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  UI.fmtDate = function (t) {
    if (!t) return '—';
    var d = new Date(t);
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };
  UI.fmtDuration = function (ms) {
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    return h ? h + ' h ' + (m % 60) + ' min' : m + ' min';
  };
  UI.color = function (db, e) { return db.categories[e.cat].color; };
  /** Rótulo curto de um elemento: emoji + nome. */
  UI.label = function (e) { return e.emoji + ' ' + UI.esc(e.name); };
  UI.toast = function (html, opts) {
    opts = opts || {};
    var box = UI.$('toasts'), t = document.createElement('div');
    t.className = 'toast ' + (opts.type || '');
    t.innerHTML = (opts.icon ? '<span class="ti">' + opts.icon + '</span>' : '') + '<div>' + html + '</div>';
    box.appendChild(t);
    while (box.children.length > 2) box.removeChild(box.firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, opts.ms || 3200);
  };
  /** Medalhão redondo de um elemento + nome, montado sem HTML em texto. */
  UI.orbNode = function (db, e, cls) {
    var wrap = document.createElement('div'), orb = document.createElement('div'), em = document.createElement('span'), nm = document.createElement('span');
    wrap.className = cls; wrap.dataset.id = e.id; wrap.title = e.name;
    orb.className = 'orb-i' + (e.rarityIndex === 4 ? ' legend' : ''); orb.style.setProperty('--c', db.categories[e.cat].color);
    em.className = 'em'; em.textContent = e.emoji; nm.className = 'nm'; nm.textContent = e.name;
    orb.appendChild(em); wrap.appendChild(orb); wrap.appendChild(nm);
    return wrap;
  };
  UI.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  UI.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
})(window.EG);

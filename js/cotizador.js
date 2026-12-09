/* DuoTech - Presupuesto online: pestañas y cotizador de celulares.
   Los precios y los problemas se editan en js/precios.js */
(function () {
  var WA = '5493815795254';
  var DATA = window.DUOTECH_PRECIOS || [];
  var PROBS = window.DUOTECH_PROBLEMAS || [];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var money = function (n) { return '$ ' + n.toLocaleString('es-AR'); };

  /* ---------- Pestañas ---------- */
  var tabs = [].slice.call(document.querySelectorAll('.tab'));
  function showTab(t) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute('aria-selected', on);
      x.tabIndex = on ? 0 : -1;
      $(x.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { showTab(t); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!n) return;
      var x = tabs[(i + n + tabs.length) % tabs.length];
      showTab(x); x.focus();
    });
  });

  /* ---------- Modelos: se agrupan las versiones original y alternativa ---------- */
  var ALT = /\s*(ALTERNATIVO|ALTERNATIV|ALTERNAT|ALTER)\.?\s*$/i;
  var ORI = /\s*(ORIGINAL|ORIG|ORG)\.?\s*$/i;
  function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var groups = {}, list = [];
  DATA.forEach(function (r) {
    var name = String(r[1]).trim(), kind = 'orig';
    if (ALT.test(name)) { kind = 'alt'; name = name.replace(ALT, ''); }
    else if (ORI.test(name)) { name = name.replace(ORI, ''); }
    var key = r[0] + '|' + name.toUpperCase();
    var g = groups[key];
    if (!g) {
      var title = name.toUpperCase().indexOf(r[0].toUpperCase()) === 0 ? name : r[0] + ' ' + name;
      g = groups[key] = { brand: r[0], name: name, title: title, v: {} };
      var k = norm(title);
      if (/^R NOTE/i.test(name)) k += ' ' + norm(r[0] + ' ' + name.replace(/^R NOTE/i, 'REDMI NOTE'));
      if (r[0] === 'Motorola') k += ' moto';
      g.key = k;
      list.push(g);
    }
    g.v[kind] = { m: r[2], g: r[3], p: r[4] };
  });

  function search(q) {
    var qn = norm(q);
    var tokens = qn.split(' ').filter(function (t) { return t && ['galaxy', 'celular', 'telefono'].indexOf(t) < 0; });
    if (!tokens.length) return [];
    var out = list.filter(function (g) { return tokens.every(function (t) { return g.key.indexOf(t) >= 0; }); });
    out.sort(function (a, b) {
      var ea = norm(a.title) === qn ? 0 : 1, eb = norm(b.title) === qn ? 0 : 1;
      if (ea !== eb) return ea - eb;
      var sa = a.key.indexOf(tokens[0]) === 0 || a.key.indexOf(' ' + tokens[0]) >= 0 ? 0 : 1;
      var sb = b.key.indexOf(tokens[0]) === 0 || b.key.indexOf(' ' + tokens[0]) >= 0 ? 0 : 1;
      return sa - sb || a.title.length - b.title.length || a.title.localeCompare(b.title);
    });
    return out;
  }

  /* ---------- Cotizador ---------- */
  var inp = $('c-model'), ul = $('c-list'), hint = $('c-hint'), res = $('c-res'),
      go = $('c-go'), phelp = $('c-phelp'), pbox = $('c-prob');
  var HINT = 'Escribí la marca o el modelo y elegí el tuyo de la lista.';
  var sel = null, matches = [], act = -1;

  pbox.innerHTML = PROBS.map(function (p, i) {
    return '<label class="opt"><input type="radio" name="cprob" value="' + esc(p.id) + '"' + (i ? '' : ' checked') +
      '><span>' + esc(p.label) + '</span></label>';
  }).join('');

  function closeList() { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); act = -1; inp.removeAttribute('aria-activedescendant'); }
  function drawList() {
    if (!matches.length) { closeList(); return; }
    ul.innerHTML = matches.map(function (g, i) {
      return '<li role="option" id="c-o' + i + '" data-i="' + i + '" aria-selected="' + (i === act) + '"><span>' +
        esc(g.title) + '</span></li>';
    }).join('');
    ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
    if (act >= 0) inp.setAttribute('aria-activedescendant', 'c-o' + act);
  }
  function choose(g) {
    sel = g; inp.value = g.title; closeList();
    hint.textContent = 'Modelo elegido. Ahora contanos qué le pasa.';
    render();
  }

  function currentProblem() {
    var c = document.querySelector('input[name="cprob"]:checked');
    return PROBS.filter(function (p) { return c && p.id === c.value; })[0] || PROBS[0];
  }

  function render() {
    var p = currentProblem(), typed = inp.value.trim(), html = '';
    var lines = ['Hola DuoTech, hice un presupuesto online.'];
    phelp.textContent = p ? p.detalle : '';
    if (!sel) {
      var none = typed && !matches.length;
      html = '<p class="empty">' + (none
        ? 'No encontramos ese modelo en nuestra lista. Escribinos igual y lo consultamos.'
        : 'Elegí el modelo y el problema para ver el precio estimado.') + '</p>';
      if (typed) lines.push('Celular: ' + typed + (none ? ' (no figuraba en la lista)' : ''));
      lines.push('Problema: ' + p.label);
    } else {
      lines.push('Celular: ' + sel.title, 'Problema: ' + p.label);
      var multi = !!(sel.v.orig && sel.v.alt), rows = [];
      if (!p.consultar) {
        ['orig', 'alt'].forEach(function (k) {
          var v = sel.v[k];
          if (v && v[p.campo] != null) rows.push({ label: k === 'orig' ? 'Original' : 'Alternativo', n: v[p.campo] });
        });
      }
      if (rows.length) {
        html = '<h3>Precio estimado</h3>' + rows.map(function (r) {
          return '<div class="pr"><span>' + (multi ? r.label : '') + '</span><strong>' + money(r.n) + '</strong></div>';
        }).join('');
        lines.push('Precio estimado: ' + rows.map(function (r) { return (multi ? r.label + ' ' : '') + money(r.n); }).join(' / '));
      } else {
        html = '<p class="empty">' + (p.consultar
          ? 'Este caso lo revisamos y te pasamos el precio por WhatsApp.'
          : 'Para este caso no tenemos un precio cargado. Consultanos por WhatsApp y te lo confirmamos.') + '</p>';
      }
    }
    res.innerHTML = html;
    go.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  inp.addEventListener('input', function () {
    sel = null;
    if (!inp.value.trim()) { matches = []; hint.textContent = HINT; closeList(); render(); return; }
    matches = search(inp.value).slice(0, 8); act = -1; drawList();
    hint.textContent = matches.length ? HINT : 'No encontramos ese modelo. Revisá cómo lo escribiste o consultanos por WhatsApp.';
    render();
  });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!matches.length) return;
      e.preventDefault();
      act = (act + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      drawList();
    } else if (e.key === 'Enter') {
      if (!ul.hidden && matches.length) { e.preventDefault(); choose(matches[act >= 0 ? act : 0]); }
    } else if (e.key === 'Escape') { closeList(); }
  });
  ul.addEventListener('click', function (e) {
    var li = e.target.closest('li');
    if (li) choose(matches[+li.dataset.i]);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.combo')) closeList(); });
  pbox.addEventListener('change', render);
  render();
})();

/* Storefront Kit - product grid, sort and filter, cart and checkout, all from config.js (made with setup.html).
   The cart lives in this browser. Checkout goes to the shop's own server (config.api), which opens Stripe;
   card details never touch this page. Every product string is rendered with textContent. */
(function () {
  'use strict';
  var C = window.STORE_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var SYM = String(C.currencySymbol || '$').slice(0, 3);
  var API = String(C.api || '').replace(/\/+$/, '');
  var okLink = function (u) { var t = String(u || '').replace(/[\s\u0000-\u001f\u007f]/g, ''); return !!t && /^https?:\/\//i.test(t); };
  var okImg = function (u) { return typeof u === 'string' && /^[\w\-. %/]+\.(png|jpe?g|webp)$/i.test(u) && u.indexOf('..') === -1 && u.charAt(0) !== '/'; };
  var slug = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; };
  var money = function (n) { return SYM + (+n || 0).toFixed(2); };
  function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  /* ---- products ---- */
  var seen = {};
  var PRODUCTS = (Array.isArray(C.products) ? C.products : []).map(function (p, i) {
    var id = slug(p.name); while (seen[id]) id += '-2'; seen[id] = 1;
    return {
      id: id, order: i, name: String(p.name || ''), category: String(p.category || ''), price: Math.max(0, +p.price || 0),
      description: String(p.description || ''), priceId: /^price_[A-Za-z0-9]+$/.test(p.priceId || '') ? p.priceId : '',
      link: okLink(p.link) ? p.link : '', link2: okLink(p.link2) ? p.link2 : '',
      sizes: (p.sizes || []).map(String).filter(Boolean),
      photos: (p.photos || []).filter(function (x) { return x && okImg(x.src); })
    };
  }).filter(function (p) { return p.name; });
  var BY_ID = {}; PRODUCTS.forEach(function (p) { BY_ID[p.id] = p; });
  var cartOn = !!API && PRODUCTS.some(function (p) { return p.priceId; });

  /* ---- page text ---- */
  var shop = String(C.shop || 'Shop');
  document.documentElement.dataset.accent = /^(plum|navy|forest|charcoal|burgundy|teal)$/.test(C.accent || '') ? C.accent : 'plum';
  document.title = shop;
  $('brand').textContent = shop;
  $('heroTitle').textContent = C.heroTitle || 'New in';
  $('tagline').textContent = C.tagline || '';
  if (C.cartNote) $('cartNote').textContent = C.cartNote;
  $('account').hidden = !(window.StoreAuth && StoreAuth.enabled);
  $('cartOpen').hidden = !cartOn;
  var foot = $('foot');
  foot.appendChild(make('span', null, '© ' + new Date().getFullYear() + ' ' + shop));
  if (okLink(C.policiesLink)) { var pl = make('a', null, 'Shipping, returns and privacy'); pl.href = C.policiesLink; pl.rel = 'noopener'; foot.appendChild(pl); }
  if (C.contactEmail) foot.appendChild(make('span', null, 'Contact: ' + String(C.contactEmail).slice(0, 120)));

  /* ---- filter + sort ---- */
  var cat = '', sort = 'featured';
  var cats = []; PRODUCTS.forEach(function (p) { if (p.category && cats.indexOf(p.category) < 0) cats.push(p.category); });
  function chips() {
    var box = $('chips'); box.textContent = '';
    if (cats.length < 2) return;
    [''].concat(cats).forEach(function (c) {
      var b = make('button', 'chip' + (c === cat ? ' on' : ''), c || 'All');
      b.type = 'button'; b.setAttribute('aria-pressed', String(c === cat));
      b.addEventListener('click', function () { cat = c; chips(); grid(); });
      box.appendChild(b);
    });
  }
  $('sort').addEventListener('change', function () { sort = this.value; grid(); });

  /* ---- grid ---- */
  function grid() {
    var list = PRODUCTS.filter(function (p) { return !cat || p.category === cat; }).slice();
    list.sort(function (a, b) {
      return sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price
        : sort === 'name' ? a.name.localeCompare(b.name) : a.order - b.order;
    });
    var box = $('grid'); box.textContent = '';
    if (!list.length) { box.appendChild(make('p', 'empty', PRODUCTS.length ? 'Nothing here yet.' : 'No products yet. Open setup.html to add yours.')); return; }
    list.forEach(function (p) { box.appendChild(card(p)); });
  }
  function card(p) {
    var el = make('article', 'card');
    var ph = make('div', 'ph'), img = make('img');
    img.alt = p.name; img.loading = 'lazy';
    if (p.photos[0]) img.src = p.photos[0].src;
    ph.appendChild(img); el.appendChild(ph);
    el.appendChild(make('h3', null, p.name));
    el.appendChild(make('div', 'price', money(p.price)));
    if (p.description) el.appendChild(make('p', 'desc', p.description));
    var opts = make('div', 'opts'), colour = null, size = null;
    var named = p.photos.filter(function (x) { return x.colour; });
    if (named.length > 1) {
      colour = make('select'); colour.setAttribute('aria-label', 'Colour');
      named.forEach(function (x) { var o = make('option', null, x.colour); o.value = x.colour; colour.appendChild(o); });
      colour.addEventListener('change', function () { var hit = named.find(function (x) { return x.colour === colour.value; }); if (hit) img.src = hit.src; });
      opts.appendChild(colour);
    }
    if (p.sizes.length > 1) {
      size = make('select'); size.setAttribute('aria-label', 'Size');
      var o0 = make('option', null, 'Size'); o0.value = ''; size.appendChild(o0);
      p.sizes.forEach(function (s) { var o = make('option', null, s); o.value = s; size.appendChild(o); });
      size.addEventListener('change', function () { size.classList.remove('need'); });
      opts.appendChild(size);
    }
    if (opts.children.length) el.appendChild(opts);
    var btns = make('div', 'btns');
    if (cartOn && p.priceId) {
      var add = make('button', 'btn main', 'Add to cart'); add.type = 'button';
      add.addEventListener('click', function () {
        if (size && !size.value) { size.classList.add('need'); size.focus(); return; }
        var c = colour ? colour.value : (named[0] ? named[0].colour : '');
        addItem({ id: p.id, size: size ? size.value : (p.sizes[0] || ''), color: c });
        if (size) size.value = '';
      });
      btns.appendChild(add);
    }
    [[p.link, C.buyLabel || 'Buy now'], [p.link2, C.buy2Label || 'Pay another way']].forEach(function (l, i) {
      if (!l[0]) return;
      var a = make('a', 'btn ' + (btns.children.length ? 'alt' : 'main'), String(l[1]).slice(0, 24));
      a.href = l[0]; a.target = '_blank'; a.rel = 'noopener';
      btns.appendChild(a);
    });
    if (!btns.children.length) { var soon = make('button', 'btn', 'Coming soon'); soon.type = 'button'; soon.disabled = true; btns.appendChild(soon); }
    el.appendChild(btns);
    return el;
  }

  /* ---- cart ---- */
  var KEY = 'store_cart_' + slug(shop);
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  /* Re-check every stored line against config.js, so a changed price or a retired product can never be
     carried into checkout from an old cart. */
  function fresh() {
    return load().filter(function (l) { var p = BY_ID[l.id]; return p && p.priceId && Number.isInteger(l.quantity) && l.quantity > 0; })
      .map(function (l) { return { id: l.id, size: String(l.size || ''), color: String(l.color || ''), quantity: Math.min(20, l.quantity) }; });
  }
  var cart = cartOn ? fresh() : [];
  save(cart);
  function addItem(it) {
    var hit = cart.find(function (l) { return l.id === it.id && l.size === it.size && l.color === it.color; });
    if (hit) hit.quantity = Math.min(20, hit.quantity + 1); else cart.push({ id: it.id, size: it.size, color: it.color, quantity: 1 });
    save(cart); render(); open();
  }
  function photoFor(p, colour) { var hit = p.photos.find(function (x) { return x.colour === colour; }); return (hit || p.photos[0] || {}).src || ''; }
  function render() {
    var n = cart.reduce(function (s, l) { return s + l.quantity; }, 0);
    $('cartCount').textContent = n;
    var box = $('items'); box.textContent = '';
    if (!cart.length) box.appendChild(make('p', 'empty', 'Your cart is empty.'));
    cart.forEach(function (l, i) {
      var p = BY_ID[l.id], row = make('div', 'line');
      var img = make('img'); img.alt = ''; img.src = photoFor(p, l.color); row.appendChild(img);
      var mid = make('div');
      mid.appendChild(make('b', null, p.name));
      if (l.color) mid.appendChild(make('small', null, 'Colour: ' + l.color));
      if (l.size) mid.appendChild(make('small', null, 'Size: ' + l.size));
      mid.appendChild(make('small', null, money(p.price)));
      var rm = make('button', 'rm', 'Remove'); rm.type = 'button';
      rm.addEventListener('click', function () { cart.splice(i, 1); save(cart); render(); });
      mid.appendChild(rm); row.appendChild(mid);
      var q = make('div', 'qty');
      var minus = make('button', null, '−'), plus = make('button', null, '+');
      minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'One fewer'); plus.setAttribute('aria-label', 'One more');
      minus.addEventListener('click', function () { l.quantity = Math.max(1, l.quantity - 1); save(cart); render(); });
      plus.addEventListener('click', function () { l.quantity = Math.min(20, l.quantity + 1); save(cart); render(); });
      q.appendChild(minus); q.appendChild(make('span', null, String(l.quantity))); q.appendChild(plus);
      row.appendChild(q); box.appendChild(row);
    });
    $('cartTotal').textContent = money(cart.reduce(function (s, l) { return s + BY_ID[l.id].price * l.quantity; }, 0));
    $('checkout').disabled = !cart.length;
  }
  var warmed = false;
  function open() {
    $('drawer').hidden = false; $('overlay').hidden = false; $('cartErr').hidden = true;
    if (!warmed && API) { warmed = true; fetch(API + '/api/health').catch(function () {}); }   // wake a sleeping server early
  }
  function close() { $('drawer').hidden = true; $('overlay').hidden = true; }
  $('cartOpen').addEventListener('click', open);
  $('cartClose').addEventListener('click', close);
  $('overlay').addEventListener('click', close);
  addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  function post(payload, ms) {
    var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, ms);
    return fetch(API + '/api/cart/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal })
      .then(function (r) {
        clearTimeout(t);
        return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'The server said ' + r.status); return d; });
      }, function (e) { clearTimeout(t); throw e; });
  }
  $('checkout').addEventListener('click', function () {
    if (!cart.length) return;
    var btn = this, err = $('cartErr');
    function fail(m) { err.textContent = m; err.hidden = false; btn.disabled = false; btn.textContent = 'Checkout'; }
    btn.disabled = true; btn.textContent = 'Opening checkout...'; err.hidden = true;
    var here = location.origin + location.pathname;
    var payload = {
      items: cart.map(function (l) { var p = BY_ID[l.id]; return { stripePriceId: p.priceId, quantity: l.quantity, name: p.name, size: l.size, color: l.color }; }),
      successUrl: here + '?order=success', cancelUrl: here
    };
    (window.StoreAuth ? StoreAuth.token(3000) : Promise.resolve(null)).then(function (tok) {
      if (tok) payload.firebaseToken = tok;
      return post(payload, 15000).catch(function (e) {
        if (e && e.name === 'AbortError') { btn.textContent = 'Waking the server...'; return post(payload, 60000); }
        throw e;
      });
    }).then(function (d) {
      if (!d || !/^https:\/\/checkout\.stripe\.com\//.test(d.url || '')) throw new Error('No checkout page came back');
      location.href = d.url;
    }).catch(function (e) {
      fail(e && e.name === 'AbortError' ? 'The checkout server is not answering. Please try again in a minute.' : 'Checkout did not open: ' + ((e && e.message) || 'unknown error'));
    });
  });

  /* ---- back from a paid checkout ---- */
  if (/[?&]order=success\b/.test(location.search)) {
    cart = []; save(cart);
    history.replaceState({}, '', location.pathname);
    var toast = make('div', 'toast', 'Thank you, your order is in. A receipt is on its way to your email.');
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
    setTimeout(function () { toast.remove(); }, 6000);
  }

  chips(); grid(); render();
})();

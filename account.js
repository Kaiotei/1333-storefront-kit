/* Storefront Kit - customer sign-in (Firebase email and password) and order history from the shop's server.
   Orders are fetched with the customer's own ID token; the server only ever returns that customer's orders. */
(function () {
  'use strict';
  var C = window.STORE_CONFIG || {};
  var API = String(C.api || '').replace(/\/+$/, '');
  var $ = function (id) { return document.getElementById(id); };
  function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  document.documentElement.dataset.accent = /^(plum|navy|forest|charcoal|burgundy|teal)$/.test(C.accent || '') ? C.accent : 'plum';
  $('home').textContent = String(C.shop || 'Shop');
  document.title = 'Your account | ' + String(C.shop || 'Shop');

  if (!window.StoreAuth || !StoreAuth.enabled) { $('off').hidden = false; return; }

  var MSG = {
    'auth/invalid-credential': 'That email and password do not match an account.', 'auth/wrong-password': 'That password is not right.',
    'auth/user-not-found': 'No account uses that email yet. Create one below.', 'auth/email-already-in-use': 'An account already uses that email. Sign in instead.',
    'auth/weak-password': 'Use at least 8 characters for the password.', 'auth/invalid-email': 'That email address does not look right.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.'
  };
  function say(e) { var el = $('err'); el.textContent = (e && MSG[e.code]) || (e && e.message) || String(e); el.hidden = false; }

  StoreAuth.ready().then(function (auth) {
    if (!auth) { $('off').hidden = false; $('off').firstElementChild.textContent = 'Sign-in could not load. Check your connection and refresh.'; return; }
    auth.onAuthStateChanged(function (u) { u ? showOrders(u) : showSignIn(); });
    $('form').addEventListener('submit', function (e) {
      e.preventDefault(); $('err').hidden = true;
      auth.signInWithEmailAndPassword($('email').value.trim(), $('pass').value).catch(say);
    });
    $('create').addEventListener('click', function () {
      $('err').hidden = true;
      if (!$('form').reportValidity()) return;
      auth.createUserWithEmailAndPassword($('email').value.trim(), $('pass').value).catch(say);
    });
    $('reset').addEventListener('click', function () {
      var email = $('email').value.trim();
      if (!email) return say({ message: 'Type your email above first.' });
      auth.sendPasswordResetEmail(email).then(function () { say({ message: 'Check your email for a link to set a new password.' }); }, say);
    });
    $('out').addEventListener('click', function () { auth.signOut(); });
  });

  function showSignIn() { $('me').hidden = true; $('signin').hidden = false; }
  function showOrders(u) {
    $('signin').hidden = true; $('me').hidden = false;
    $('who').textContent = 'Signed in as ' + (u.email || 'you');
    var box = $('orders');
    box.textContent = ''; box.appendChild(make('p', 'note', 'Loading your orders... (the first visit of the day can take a minute)'));
    u.getIdToken().then(function (tok) {
      var h = { 'Content-Type': 'application/json' };
      return fetch(API + '/api/auth/verify', { method: 'POST', headers: h, body: JSON.stringify({ token: tok }) })
        .then(function () { return fetch(API + '/api/orders', { headers: { Authorization: 'Bearer ' + tok } }); })
        .then(function (r) { if (!r.ok) throw new Error('The server said ' + r.status); return r.json(); });
    }).then(function (d) {
      box.textContent = '';
      var list = (d && d.orders) || [];
      if (!list.length) { box.appendChild(make('p', 'note', 'No orders yet. Orders placed with ' + (u.email || 'this email') + ' show up here.')); return; }
      list.forEach(function (o) {
        var el = make('article', 'order'), hd = make('header');
        hd.appendChild(make('span', null, o.placedAt ? new Date(o.placedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Order'));
        hd.appendChild(make('span', null, ((o.amountTotal || 0) / 100).toFixed(2) + ' ' + String(o.currency || '').toUpperCase()));
        el.appendChild(hd);
        var ul = make('ul');
        (o.items || []).forEach(function (i) { ul.appendChild(make('li', null, (i.description || 'Item') + (i.quantity > 1 ? ' x' + i.quantity : ''))); });
        if (o.variants) ul.appendChild(make('li', null, o.variants));
        el.appendChild(ul);
        box.appendChild(el);
      });
    }).catch(function (e) {
      box.textContent = ''; box.appendChild(make('p', 'err', 'Your orders could not load: ' + e.message));
    });
  }
})();

/* Storefront Kit - optional customer accounts. Loads the Firebase Auth SDK (fixed version 9.22.0,
   integrity-checked) only when config.js has a Firebase web config and a server address.
   window.StoreAuth.ready() -> Promise<auth or null>; token(ms) -> Promise<ID token or null>, never rejects. */
(function () {
  'use strict';
  var C = window.STORE_CONFIG || {};
  var FB = C.firebase || null;
  var on = !!(FB && FB.apiKey && FB.authDomain && FB.projectId && C.api);
  var BASE = 'https://www.gstatic.com/firebasejs/9.22.0/';
  var SRI = {
    'firebase-app-compat.js': 'sha384-ViccRjS0k/lvYsrtaKXk+ES61/4PAZlFI/mPHmLC1YWzK0AIbXbI5ZXDzcm3F8gH',
    'firebase-auth-compat.js': 'sha384-+/4lqMnmLqwbdHXshvGDmBTeWlNoPRdjXi4ZsiBj10EhQXaTBe3RF5JZktdSjug6'
  };
  function load(name) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = BASE + name; s.integrity = SRI[name]; s.crossOrigin = 'anonymous';
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  var p = null;
  function ready() {
    if (!on) return Promise.resolve(null);
    if (p) return p;
    p = load('firebase-app-compat.js').then(function () { return load('firebase-auth-compat.js'); }).then(function () {
      // a named app, so another Firebase app on the same page can never collide with this one
      var app = firebase.apps.find(function (a) { return a.name === 'store'; }) ||
        firebase.initializeApp({ apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId, appId: FB.appId }, 'store');
      var auth = app.auth();
      return new Promise(function (res) { var off = auth.onAuthStateChanged(function () { off(); res(auth); }); });
    }).catch(function () { return null; });
    return p;
  }
  function token(ms) {
    return new Promise(function (resolve) {
      var done = false;
      function fin(t) { if (!done) { done = true; resolve(t || null); } }
      setTimeout(function () { fin(null); }, ms || 3000);   // a slow sign-in must never hold up checkout
      ready().then(function (a) {
        var u = a && a.currentUser;
        if (!u) return fin(null);
        u.getIdToken().then(fin, function () { fin(null); });
      }, function () { fin(null); });
    });
  }
  window.StoreAuth = { enabled: on, ready: ready, token: token };
})();

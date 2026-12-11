/* Storefront Kit builder: turns this form into config.js. Runs only in the owner's browser.
   Nothing secret goes in config.js: Stripe price ids, Payment Links and the Firebase web config are all public by design. */
(function () {
  var ACCENTS = [['plum', 'Plum'], ['navy', 'Navy'], ['forest', 'Forest green'], ['charcoal', 'Charcoal'], ['burgundy', 'Burgundy'], ['teal', 'Deep teal']];
  function lines(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function parts(l) { return l.split('|').map(function (p) { return p.trim(); }); }
  function okLink(u) { var t = String(u || '').replace(/[\s\u0000-\u001f\u007f]/g, ''); return !!t && /^https?:\/\//i.test(t); }
  function okApi(u) { return /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(u) || /^http:\/\/localhost(:\d+)?\/?$/i.test(u); }
  function okImg(u) { return /^[\w\-. %/]+\.(png|jpe?g|webp)$/i.test(u) && u.indexOf('..') === -1 && u.charAt(0) !== '/'; }
  function photo(l) { var p = parts(l); return p.length > 1 ? { colour: p[0], src: p[1] } : { colour: '', src: p[0] }; }
  /* The Firebase web config, pasted as the object Firebase shows (with or without "const firebaseConfig ="). */
  function fbParse(t) {
    t = String(t || '').trim();
    if (!t) return null;
    var out = {};
    ['apiKey', 'authDomain', 'projectId', 'appId'].forEach(function (k) {
      var m = new RegExp('["\']?' + k + '["\']?\\s*:\\s*["\']([^"\']+)["\']').exec(t);
      if (m) out[k] = m[1];
    });
    return out.apiKey && out.authDomain && out.projectId ? out : false;
  }

  BuildKit.start({
    mount: document.getElementById('builder'),
    file: 'config.js',
    varName: 'STORE_CONFIG',
    current: window.STORE_CONFIG,
    sections: [
      { heading: 'Your shop', fields: [
        { id: 'shop', type: 'text', label: 'Shop name', max: 60 },
        { id: 'heroTitle', type: 'text', label: 'Big heading at the top', max: 60, placeholder: 'New in' },
        { id: 'tagline', type: 'text', label: 'A line under it', max: 200 },
        { id: 'accent', type: 'select', label: 'Accent colour', options: ACCENTS },
        { id: 'currencySymbol', type: 'text', label: 'Currency symbol', max: 3, placeholder: '$' },
        { id: 'buyLabel', type: 'text', label: 'Buy link button', max: 24, placeholder: 'Buy now' },
        { id: 'buy2Label', type: 'text', label: 'Second payment button, if you use one', max: 24, placeholder: 'e.g. Pay with crypto' },
        { id: 'cartNote', type: 'text', label: 'Note in the cart', max: 160, placeholder: 'Shipping and discount codes are added at checkout.' },
        { id: 'policiesLink', type: 'text', label: 'Link to your shipping, returns and privacy page', max: 300, placeholder: 'https://...' },
        { id: 'contactEmail', type: 'text', label: 'Contact email shown at the bottom', max: 120 }
      ] },
      { heading: 'Checkout', hint: 'With a server address, shoppers get a cart and one checkout for everything. Without one, each product uses its own Buy link.', fields: [
        { id: 'api', type: 'text', label: 'Server address (from your Render dashboard)', max: 200, placeholder: 'https://your-shop.onrender.com' },
        { id: 'firebase', type: 'textarea', label: 'Customer accounts (optional): paste your Firebase web config', max: 1200, placeholder: '{ apiKey: "...", authDomain: "...", projectId: "...", appId: "..." }' }
      ] },
      { heading: 'Products', hint: 'Put product photos in this folder\'s products folder first (square photos look best).', fields: [
        { id: 'products', type: 'list', label: 'Products', item: 'Product', max: 200, fields: [
          { id: 'name', type: 'text', label: 'Name', max: 80 },
          { id: 'category', type: 'text', label: 'Category (for the filter)', max: 40, placeholder: 'e.g. Shirts' },
          { id: 'price', type: 'text', label: 'Price', max: 10, placeholder: '30' },
          { id: 'description', type: 'textarea', label: 'Short description', max: 400, rows: 2 },
          { id: 'priceId', type: 'text', label: 'Stripe price id, for the cart (price_...)', max: 60 },
          { id: 'link', type: 'text', label: 'Buy link: a Stripe Payment Link or another checkout page (optional with a cart)', max: 400, placeholder: 'https://buy.stripe.com/...' },
          { id: 'link2', type: 'text', label: 'Second payment link (optional)', max: 400 },
          { id: 'sizes', type: 'text', label: 'Sizes, comma separated (empty for none)', max: 160, placeholder: 'S, M, L, XL' },
          { id: 'photos', type: 'textarea', label: 'Photos, one per colour', max: 3000, placeholder: 'Black | products/tee-black.png\nWhite | products/tee-white.png' }
        ] }
      ] }
    ],
    fromConfig: function (c) {
      var v = Object.assign({}, c);
      v.firebase = c.firebase ? JSON.stringify(c.firebase, null, 1) : '';
      v.products = (c.products || []).map(function (p) {
        return Object.assign({}, p, {
          price: p.price == null ? '' : String(p.price), sizes: (p.sizes || []).join(', '),
          photos: (p.photos || []).map(function (x) { return (x.colour ? x.colour + ' | ' : '') + x.src; }).join('\n')
        });
      });
      return v;
    },
    validate: function (v) {
      if (!v.products.length) return 'Add at least one product.';
      if (v.api && !okApi(v.api)) return 'The server address should look like https://your-shop.onrender.com (nothing after the domain).';
      if (v.firebase && fbParse(v.firebase) === false) return 'The Firebase config needs apiKey, authDomain and projectId. Paste the whole object Firebase shows you.';
      if (v.firebase && !v.api) return 'Customer accounts need the server address too.';
      if (v.policiesLink && !okLink(v.policiesLink)) return 'The policies link must be a full https:// address.';
      var bad = '';
      v.products.forEach(function (p, i) {
        if (bad) return;
        var n = p.name || 'Product ' + (i + 1);
        if (!p.name) bad = 'Product ' + (i + 1) + ' needs a name.';
        else if (!isFinite(+p.price) || p.price === '') bad = n + ': the price should be a number, like 30 or 29.99.';
        else if (p.priceId && !/^price_[A-Za-z0-9]+$/.test(p.priceId)) bad = n + ': a Stripe price id starts with price_ (find it on the product in Stripe).';
        else if (p.link && !okLink(p.link)) bad = n + ': the buy link must be a full https:// address.';
        else if (p.link2 && !okLink(p.link2)) bad = n + ': the second payment link must be a full https:// address.';
        else lines(p.photos).forEach(function (l, j) {
          if (!bad && !okImg(photo(l).src)) bad = n + ', photo line ' + (j + 1) + ': use a file in the products folder, like products/tee.png.';
        });
      });
      return bad;
    },
    toConfig: function (v) {
      return {
        shop: v.shop, heroTitle: v.heroTitle, tagline: v.tagline, accent: v.accent, currencySymbol: v.currencySymbol || '$',
        buyLabel: v.buyLabel || 'Buy now', buy2Label: v.buy2Label || '', cartNote: v.cartNote, policiesLink: v.policiesLink, contactEmail: v.contactEmail,
        api: String(v.api || '').replace(/\/+$/, ''), firebase: fbParse(v.firebase) || null,
        products: v.products.map(function (p) {
          return {
            name: p.name, category: p.category, price: +p.price || 0, description: p.description, priceId: p.priceId,
            link: p.link, link2: p.link2,
            sizes: String(p.sizes || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
            photos: lines(p.photos).map(photo)
          };
        })
      };
    }
  });
})();

/* ==========================================================================
   SODEXAM — STORE DE DÉMONSTRATION DU BACK-OFFICE
   --------------------------------------------------------------------------
   Maquette uniquement : toutes les données sont stockées dans le navigateur
   (localStorage). Aucune donnée n'est envoyée à un serveur.
   En production, ce rôle sera tenu par le back-office Django (hébergé OVH) :
   chaque collection ci-dessous correspond à un modèle Django.
   Ce fichier sert aussi de « pont » : les pages publiques l'utilisent pour
   afficher ce qui a été publié depuis l'espace d'administration.
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'sodexam_demo_v1';
  var FILE_PREFIX = 'sodexam_demo_file_';

  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
    'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  var ARTICLE_CATEGORIES = {
    aeroport: { label: 'Aéroports & Navigation', badge: 'badge-aero' },
    meteo: { label: 'Météorologie & Climat', badge: 'badge-meteo' },
    social: { label: 'Jeunesse & RSE', badge: 'badge-social' },
    publication: { label: 'Publication Officielle', badge: 'badge-pub' },
    cooperation: { label: 'Coopération & Partenariats', badge: 'badge-coop' },
    gouvernance: { label: 'Gouvernance & Institutionnel', badge: 'badge-gov' }
  };

  var DOC_DOMAINS = {
    vigilance: { label: 'Vigilance VIGICLIM', badge: 'badge-vigilance' },
    climat: { label: 'Climatologie', badge: 'badge-climat' },
    feux: { label: 'Feux de Forêt', badge: 'badge-feux' },
    env: { label: 'Politique & Qualité', badge: 'badge-env' }
  };

  var DOC_TYPES = {
    'bulletin-vigilance': 'Bulletin de vigilance',
    '4pages': 'Document 4 pages',
    note: 'Note & communiqué',
    politique: 'Politique & qualité'
  };

  var STATUSES = {
    brouillon: 'Brouillon',
    relecture: 'En relecture',
    publie: 'Publié',
    archive: 'Archivé'
  };

  var ROLES = {
    admin: { label: 'Administrateur', can: ['publish', 'documents', 'alerts', 'codir', 'users', 'settings', 'delete'] },
    validateur: { label: 'Validateur (DCRP)', can: ['publish', 'documents', 'alerts', 'codir', 'delete'] },
    redacteur: { label: 'Rédacteur', can: [] }
  };

  var ALERT_LEVELS = {
    jaune: { label: 'Vigilance jaune', color: '#A16207', bg: '#FEF9C3', border: '#FACC15' },
    orange: { label: 'Vigilance orange', color: '#9A3412', bg: '#FFEDD5', border: '#F97316' },
    rouge: { label: 'Vigilance rouge', color: '#991B1B', bg: '#FEE2E2', border: '#DC2626' }
  };

  /* ---------- Utilitaires ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function frDateToIso(label) {
    var m = String(label || '').toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)\s+(\d{4})/);
    if (!m) return '';
    var mi = MONTHS.indexOf(m[2]);
    if (mi < 0) return '';
    return m[3] + '-' + String(mi + 1).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
  }

  function isoToFr(iso, capitalizeMonth) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    var month = MONTHS[parseInt(m[2], 10) - 1] || '';
    if (capitalizeMonth) month = month.charAt(0).toUpperCase() + month.slice(1);
    return m[3] + ' ' + month + ' ' + m[1];
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ---------- Données initiales ---------- */
  function buildSeed() {
    var src = window.SODEXAM_SEED || { articles: [], documents: [], codir: [], flash: [] };
    var seed = JSON.parse(JSON.stringify(src));
    seed.articles.forEach(function (a) {
      a.date = frDateToIso(a.dateLabel);
      a.lead = a.excerpt;
      a.body = '';
      a.featured = a.href === 'article-3.html';
      a.views = 120 + Math.floor(Math.random() * 900);
      a.updatedAt = a.date;
      a.reviewNote = '';
    });
    seed.documents.forEach(function (d) {
      d.dateIso = frDateToIso(d.date);
      d.downloads = 40 + Math.floor(Math.random() * 600);
    });
    seed.codir.forEach(function (c, i) { c.order = i + 1; });
    seed.alerts = [{
      id: 'al-1',
      level: 'jaune',
      title: 'Orages isolés sur le littoral',
      zones: 'District d\'Abidjan, Grand-Bassam, San Pedro',
      message: 'Risque d\'orages accompagnés de rafales de vent. Évitez les déplacements non indispensables pendant les épisodes pluvieux.',
      from: todayIso(),
      to: todayIso(),
      active: false
    }];
    seed.users = [
      { id: 'u-admin', name: 'Administrateur DASI', email: 'admin@sodexam.demo', role: 'admin', direction: 'DASI', active: true, lastLogin: '' },
      { id: 'u-valid', name: 'Validateur DCRP', email: 'validateur@sodexam.demo', role: 'validateur', direction: 'DCRP', active: true, lastLogin: '' },
      { id: 'u-redac', name: 'Rédacteur DCRP', email: 'redacteur@sodexam.demo', role: 'redacteur', direction: 'DCRP', active: true, lastLogin: '' }
    ];
    seed.log = [{ at: new Date().toISOString(), user: 'Système', action: 'Initialisation de la démo à partir du contenu du site' }];
    seed.stats = {
      monthly: [
        { m: 'Juil.', v: 8420 }, { m: 'Août', v: 9150 }, { m: 'Sept.', v: 11870 },
        { m: 'Oct.', v: 13240 }, { m: 'Nov.', v: 12610 }, { m: 'Déc.', v: 14380 }
      ],
      pageViews: {}
    };
    seed.settings = {
      siteName: 'SODEXAM',
      contactEmail: 'contact@sodexam.demo',
      maintenance: false
    };
    seed.version = 1;
    seed.createdAt = new Date().toISOString();
    return seed;
  }

  /* ---------- Persistance ---------- */
  var cache = null;

  function load() {
    if (cache) return cache;
    try {
      var raw = localStorage.getItem(KEY);
      cache = raw ? JSON.parse(raw) : null;
    } catch (e) {
      cache = null;
    }
    return cache;
  }

  function isActive() { return !!load(); }

  function init() {
    if (!load()) {
      cache = buildSeed();
      save();
    }
    return cache;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    Object.keys(localStorage).forEach(function (k) {
      if (k === KEY || k.indexOf(FILE_PREFIX) === 0) localStorage.removeItem(k);
    });
    sessionStorage.removeItem('sodexam_demo_session');
    cache = null;
    return init();
  }

  function log(user, action) {
    var s = init();
    s.log.unshift({ at: new Date().toISOString(), user: user, action: action });
    if (s.log.length > 300) s.log.length = 300;
  }

  /* ---------- Fichiers téléversés (images, PDF) ---------- */
  function storeFile(dataUrl) {
    var id = uid('f');
    try {
      localStorage.setItem(FILE_PREFIX + id, dataUrl);
    } catch (e) {
      return null;
    }
    return 'demofile:' + id;
  }

  function deleteFile(ref) {
    if (ref && ref.indexOf('demofile:') === 0) localStorage.removeItem(FILE_PREFIX + ref.slice(9));
  }

  var blobCache = {};
  function resolveFile(ref, basePath) {
    if (!ref) return '';
    if (ref.indexOf('demofile:') !== 0) {
      if (/^(https?:|data:|blob:|\/)/.test(ref)) return ref;
      return (basePath || '') + ref;
    }
    if (blobCache[ref]) return blobCache[ref];
    var dataUrl = localStorage.getItem(FILE_PREFIX + ref.slice(9));
    if (!dataUrl) return '';
    if (dataUrl.indexOf('data:application/pdf') === 0) {
      try {
        var bin = atob(dataUrl.split(',')[1]);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        blobCache[ref] = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        return blobCache[ref];
      } catch (e) {
        return '';
      }
    }
    blobCache[ref] = dataUrl;
    return dataUrl;
  }

  function storageUsage() {
    var total = 0;
    Object.keys(localStorage).forEach(function (k) {
      if (k === KEY || k.indexOf(FILE_PREFIX) === 0) total += (localStorage.getItem(k) || '').length * 2;
    });
    return total;
  }

  /* ---------- Rendu du corps d'article (syntaxe simple) ----------
     ## Intertitre        > Citation        - Point clé        ligne vide = paragraphe */
  function renderBody(text) {
    var lines = String(text || '').split(/\r?\n/);
    var out = [];
    var para = [];
    var list = [];
    function flushPara() {
      if (para.length) out.push('<p class="article-paragraph">' + esc(para.join(' ')) + '</p>');
      para = [];
    }
    function flushList() {
      if (list.length) {
        out.push('<div class="article-keypoints-box"><h3><i class="ph-bold ph-list-checks"></i> Points clés à retenir</h3><ul class="article-keypoints-list">' +
          list.map(function (li) { return '<li><i class="ph-bold ph-check-circle"></i> <span>' + esc(li) + '</span></li>'; }).join('') +
          '</ul></div>');
      }
      list = [];
    }
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { flushPara(); flushList(); return; }
      if (line.indexOf('## ') === 0) { flushPara(); flushList(); out.push('<h2 class="article-section-h2">' + esc(line.slice(3)) + '</h2>'); return; }
      if (line.indexOf('> ') === 0) { flushPara(); flushList(); out.push('<blockquote class="article-quote-box">' + esc(line.slice(2)) + '</blockquote>'); return; }
      if (/^[-*] /.test(line)) { flushPara(); list.push(line.slice(2)); return; }
      flushList();
      para.push(line);
    });
    flushPara();
    flushList();
    return out.join('\n');
  }

  /* ---------- Statistiques de consultation (navigateur local) ---------- */
  function trackPageView() {
    var s = load();
    if (!s) return;
    var page = (location.pathname.split('/').pop() || 'index.html');
    s.stats.pageViews[page] = (s.stats.pageViews[page] || 0) + 1;
    save();
  }

  /* ======================================================================
     PONT VERS LES PAGES PUBLIQUES
     ====================================================================== */

  function publishedArticles() {
    var s = load();
    if (!s) return [];
    return s.articles.filter(function (a) { return a.status === 'publie'; })
      .sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
  }

  function articleHref(a) {
    return a.source === 'statique' ? a.href : 'article-demo.html?id=' + encodeURIComponent(a.id);
  }

  function articleCardHtml(a) {
    var cat = ARTICLE_CATEGORIES[a.category] || ARTICLE_CATEGORIES.publication;
    var href = articleHref(a);
    var img = resolveFile(a.image) || 'images/siege-sodexam-batiment.webp';
    return '<article class="actu-card reveal-item visible" data-category="' + esc(a.category) + '" data-demo-id="' + esc(a.id) + '">' +
      '<div class="actu-card-bezel"><div class="actu-card-inner">' +
      '<div class="actu-img-wrap"><img src="' + esc(img) + '" alt="' + esc(a.title) + '" class="actu-img" loading="lazy" decoding="async">' +
      '<span class="actu-badge ' + cat.badge + '">' + esc(cat.label) + '</span></div>' +
      '<div class="actu-content"><div class="actu-date"><i class="ph-bold ph-calendar-dots"></i> ' + esc(isoToFr(a.date)) + '</div>' +
      '<h3 class="actu-title"><a href="' + esc(href) + '">' + esc(a.title) + '</a></h3>' +
      '<p class="actu-excerpt">' + esc(a.lead || a.excerpt || '') + '</p>' +
      '<div class="actu-footer"><a href="' + esc(href) + '" class="actu-read-btn"><span>Lire l\'article</span>' +
      '<div class="btn-circle-arrow"><i class="ph-bold ph-arrow-right"></i></div></a></div></div>' +
      '</div></div></article>';
  }

  /* actualites.html : à appeler AVANT le script de filtres de la page */
  function applyArticles() {
    var s = load();
    var grid = document.getElementById('actuGrid');
    if (!s || !grid) return;
    var byHref = {};
    s.articles.forEach(function (a) { if (a.source === 'statique') byHref[a.href] = a; });

    grid.querySelectorAll('.actu-card').forEach(function (card) {
      var link = card.querySelector('.actu-title a');
      var a = link && byHref[link.getAttribute('href')];
      if (!link) return;
      if (!a || a.status !== 'publie') { card.remove(); return; }
      var cat = ARTICLE_CATEGORIES[a.category] || ARTICLE_CATEGORIES.publication;
      card.setAttribute('data-category', a.category);
      link.textContent = a.title;
      var ex = card.querySelector('.actu-excerpt'); if (ex) ex.textContent = a.lead || a.excerpt || '';
      var img = card.querySelector('.actu-img'); if (img && a.image) img.src = resolveFile(a.image);
      var badge = card.querySelector('.actu-badge'); if (badge) { badge.className = 'actu-badge ' + cat.badge; badge.textContent = cat.label; }
      var date = card.querySelector('.actu-date'); if (date) date.innerHTML = '<i class="ph-bold ph-calendar-dots"></i> ' + esc(isoToFr(a.date));
    });

    var news = publishedArticles().filter(function (a) { return a.source !== 'statique'; });
    news.slice().reverse().forEach(function (a) {
      grid.insertAdjacentHTML('afterbegin', articleCardHtml(a));
    });

    var allBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allBtn) allBtn.textContent = 'Tous les articles (' + grid.querySelectorAll('.actu-card').length + ')';

    var featured = publishedArticles().filter(function (a) { return a.featured; })[0];
    var fs = document.querySelector('.featured-section');
    if (fs && featured) {
      var cat = ARTICLE_CATEGORIES[featured.category] || ARTICLE_CATEGORIES.publication;
      var fImg = fs.querySelector('.featured-img'); if (fImg) { fImg.src = resolveFile(featured.image) || fImg.src; fImg.alt = featured.title; }
      var fB = fs.querySelector('.featured-badge'); if (fB) fB.textContent = cat.label;
      var fD = fs.querySelector('.featured-date'); if (fD) fD.innerHTML = '<i class="ph-bold ph-calendar-dots"></i> ' + esc(isoToFr(featured.date)) + ' • ' + esc(featured.author || 'SODEXAM');
      var fT = fs.querySelector('.featured-title'); if (fT) fT.textContent = featured.title;
      var fE = fs.querySelector('.featured-excerpt'); if (fE) fE.textContent = featured.lead || featured.excerpt || '';
      var fA = fs.querySelector('.featured-btn'); if (fA) fA.setAttribute('href', articleHref(featured));
    }
  }

  /* documentation.html : remplace le contenu du tableau de la page */
  function extendDocuments(arr) {
    var s = load();
    if (!s || !Array.isArray(arr)) return;
    var docs = s.documents.filter(function (d) { return d.status === 'publie'; })
      .sort(function (a, b) { return (b.dateIso || '').localeCompare(a.dateIso || ''); })
      .map(function (d) {
        var copy = JSON.parse(JSON.stringify(d));
        copy.file = resolveFile(d.file);
        return copy;
      });
    arr.length = 0;
    Array.prototype.push.apply(arr, docs);
    document.addEventListener('DOMContentLoaded', function () {
      var stat = document.querySelector('.doc-stat-val');
      if (stat) stat.textContent = docs.length + ' PDF Officiels';
    });
  }

  /* comite-direction.html */
  function codirCardHtml(c) {
    return '<article class="codir-member-card" data-group="' + esc(c.group) + '">' +
      '<div class="codir-photo-box"><img src="' + esc(resolveFile(c.photo)) + '" alt="' + esc(c.name + ' — ' + c.acronym + ' SODEXAM') + '" loading="lazy" decoding="async">' +
      '<span class="codir-acronym-pill">' + esc(c.acronym) + '</span></div>' +
      '<div class="codir-card-body"><span class="codir-dept-badge dept-admin">' + esc(c.dept) + '</span>' +
      '<h3 class="codir-member-name">' + esc(c.name) + '</h3>' +
      '<div class="codir-member-title">' + esc(c.title) + '</div>' +
      '<p class="codir-member-desc">' + esc(c.desc) + '</p>' +
      '<div class="codir-card-footer"><i class="ph-bold ph-buildings"></i> ' + esc(c.pole) + '</div></div></article>';
  }

  function applyCodir() {
    var s = load();
    var grid = document.getElementById('codirGrid');
    if (!s || !grid) return;
    var byAcr = {};
    s.codir.forEach(function (c) { byAcr[c.acronym] = c; });
    var seen = {};
    grid.querySelectorAll('.codir-member-card').forEach(function (card) {
      var pill = card.querySelector('.codir-acronym-pill');
      var acr = pill ? pill.textContent.trim() : '';
      var c = byAcr[acr];
      seen[acr] = true;
      if (!c || !c.active) { card.remove(); return; }
      card.setAttribute('data-group', c.group);
      var set = function (sel, val) { var el = card.querySelector(sel); if (el) el.textContent = val; };
      set('.codir-member-name', c.name);
      set('.codir-member-title', c.title);
      set('.codir-member-desc', c.desc);
      set('.codir-dept-badge', c.dept);
      var img = card.querySelector('.codir-photo-box img');
      if (img) { img.src = resolveFile(c.photo); img.alt = c.name + ' — ' + c.acronym + ' SODEXAM'; }
    });
    s.codir.forEach(function (c) {
      if (!seen[c.acronym] && c.active) grid.insertAdjacentHTML('beforeend', codirCardHtml(c));
    });
  }

  /* Toutes les pages : bandeau flash + alerte de vigilance */
  function applyFlash() {
    var s = load();
    if (!s) return;
    var items = s.flash.filter(function (f) { return f.active; });
    document.querySelectorAll('.flash-track').forEach(function (track) {
      if (!items.length) { var bar = track.closest('.flash-bar'); if (bar) bar.style.display = 'none'; return; }
      track.innerHTML = items.map(function (f) { return '<span>' + esc(f.text) + '</span>'; }).join('');
    });
  }

  function currentAlert() {
    var s = load();
    if (!s) return null;
    var today = todayIso();
    return s.alerts.filter(function (a) {
      return a.active && (!a.from || a.from <= today) && (!a.to || a.to >= today);
    }).sort(function (a, b) {
      var rank = { rouge: 3, orange: 2, jaune: 1 };
      return (rank[b.level] || 0) - (rank[a.level] || 0);
    })[0] || null;
  }

  function applyAlert() {
    var al = currentAlert();
    if (!al || document.getElementById('demoVigilanceBanner')) return;
    var lv = ALERT_LEVELS[al.level] || ALERT_LEVELS.jaune;
    var div = document.createElement('div');
    div.id = 'demoVigilanceBanner';
    div.setAttribute('role', 'alert');
    div.style.cssText = 'background:' + lv.bg + ';color:' + lv.color + ';border-bottom:2px solid ' + lv.border +
      ';padding:10px 20px;font:600 14px/1.45 "Plus Jakarta Sans",system-ui,sans-serif;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center;';
    div.innerHTML = '<i class="ph-bold ph-warning" aria-hidden="true" style="font-size:18px"></i>' +
      '<strong>' + esc(lv.label) + ' — ' + esc(al.title) + '</strong>' +
      '<span style="font-weight:500">' + esc(al.zones) + (al.to ? ' · jusqu\'au ' + esc(isoToFr(al.to)) : '') + '</span>' +
      '<a href="meteo.html" style="color:inherit;text-decoration:underline">Voir la météo</a>';
    var bar = document.querySelector('.flash-bar');
    if (bar && bar.parentNode) bar.parentNode.insertBefore(div, bar.nextSibling);
    else document.body.insertBefore(div, document.body.firstChild);
  }

  /* article-demo.html */
  function renderDemoArticle() {
    var root = document.getElementById('demoArticleRoot');
    if (!root) return;
    var s = load();
    var id = new URLSearchParams(location.search).get('id');
    var a = s && s.articles.filter(function (x) { return x.id === id; })[0];
    var preview = new URLSearchParams(location.search).get('apercu') === '1';
    if (!a || (a.status !== 'publie' && !preview)) {
      document.title = 'Article introuvable — SODEXAM';
      var t = document.getElementById('demoArticleTitle'); if (t) t.textContent = 'Article introuvable';
      root.innerHTML = '<p class="article-paragraph">Cet article n\'existe pas ou n\'est pas encore publié. ' +
        '<a href="actualites.html" style="color:var(--orange-text);font-weight:700">Retour aux actualités</a></p>';
      return;
    }
    var cat = ARTICLE_CATEGORIES[a.category] || ARTICLE_CATEGORIES.publication;
    document.title = a.title + ' — SODEXAM Actualités';
    var set = function (elId, val) { var el = document.getElementById(elId); if (el) el.textContent = val; };
    set('demoArticleTitle', a.title);
    set('demoArticleCrumb', cat.label);
    set('demoArticleTag', cat.label);
    set('demoArticleSub', 'Publié le ' + isoToFr(a.date) + ' • ' + (a.author || 'SODEXAM'));
    set('demoArticleDate', isoToFr(a.date));
    var img = document.getElementById('demoArticleCover');
    if (img) { img.src = resolveFile(a.image) || 'images/siege-sodexam-batiment.webp'; img.alt = a.title; }
    var words = ((a.lead || '') + ' ' + (a.body || '')).split(/\s+/).length;
    set('demoArticleRead', 'Lecture : ' + Math.max(1, Math.round(words / 200)) + ' min');
    root.innerHTML = (a.lead ? '<p class="article-lead-p">' + esc(a.lead) + '</p>' : '') + renderBody(a.body);
    if (preview && a.status !== 'publie') {
      root.insertAdjacentHTML('afterbegin', '<p style="background:#FEF9C3;color:#713F12;padding:10px 14px;border-radius:10px;font-weight:600;margin-bottom:16px">' +
        'Aperçu — cet article est au statut « ' + esc(STATUSES[a.status] || a.status) + ' » et n\'est pas visible du public.</p>');
    }
    a.views = (a.views || 0) + (preview ? 0 : 1);
    save();
  }

  function applyPublicPage() {
    if (!load()) return;
    applyFlash();
    applyAlert();
    applyCodir();
    renderDemoArticle();
    trackPageView();
  }

  window.SodexamDemo = {
    KEY: KEY,
    ARTICLE_CATEGORIES: ARTICLE_CATEGORIES,
    DOC_DOMAINS: DOC_DOMAINS,
    DOC_TYPES: DOC_TYPES,
    STATUSES: STATUSES,
    ROLES: ROLES,
    ALERT_LEVELS: ALERT_LEVELS,
    esc: esc,
    uid: uid,
    isoToFr: isoToFr,
    frDateToIso: frDateToIso,
    todayIso: todayIso,
    load: load,
    init: init,
    save: save,
    reset: reset,
    log: log,
    isActive: isActive,
    storeFile: storeFile,
    deleteFile: deleteFile,
    resolveFile: resolveFile,
    storageUsage: storageUsage,
    renderBody: renderBody,
    articleHref: articleHref,
    applyArticles: applyArticles,
    extendDocuments: extendDocuments,
    currentAlert: currentAlert
  };

  // Les pages d'administration n'appliquent pas le pont public
  if (!/\/admin\//.test(location.pathname)) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyPublicPage);
    else applyPublicPage();
  }
})();

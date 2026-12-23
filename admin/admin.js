/* ==========================================================================
   SODEXAM — ESPACE D'ADMINISTRATION (MAQUETTE DE DÉMONSTRATION)
   Application d'une seule page, routage par ancre (#/articles, #/documents…).
   Données : assets/demo-store.js (localStorage). Aucune donnée n'est envoyée.
   ========================================================================== */
(function () {
  'use strict';

  var D = window.SodexamDemo;
  var esc = D.esc;
  var S = D.init();
  var me = null;
  var SESSION = 'sodexam_demo_session';
  var MAX_PDF = 3 * 1024 * 1024;

  var CODIR_PHOTOS = [
    'dg_abdul_adam_sylla', 'dgaeot_rodrigue_tah', 'dgaos_esther_bene_hoane', 'dmn_daouda_konate', 'dna_firmin_attro',
    'dqal_ebakpole_bitomo', 'dcerma_hermann_ollo', 'dfc_niamke_serge', 'darh_laurence_attoh', 'dajc_yao_henry',
    'dcrp_kone_pekele', 'dsi_diabate_mamadou', 'dmg_amon_albert', 'dai_djikpa_celestin', 'dcmaa_kouakou_diabate',
    'diaa_kinafo_silue', 'dsa_konan_privat', 'dcm_teba_fiacre', 'ssi_bonzo_francis'
  ].map(function (n) { return 'images/codir/' + n + '.webp'; }).concat(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return 'images/codir/nouvelles/codir-' + String(i).padStart(2, '0') + '.webp'; })
  );

  var ARTICLE_IMAGES = [
    'images/siege-sodexam-batiment.webp', 'images/siege-sodexam-batiment-wide.webp', 'images/cerma-departement-des-soins.webp',
    'images/carte-cote-divoire.webp', 'images/aeroports/sanpedro.webp', 'images/aeroports/bouake.webp',
    'images/aeroports/bouake_tower.webp', 'images/aeroports/korhogo.webp', 'images/aeroports/kong.webp',
    'images/aeroports/man.webp', 'images/aeroports/daloa.webp', 'images/aeroports/odienne.webp'
  ];

  var CODIR_GROUPS = { dga: 'Direction générale adjointe', directions: 'Directeurs centraux', departements: 'Départements & cellules' };

  /* ---------- Utilitaires d'interface ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function asset(p) { return D.resolveFile(p, '../'); }
  function can(perm) { return !!me && D.ROLES[me.role].can.indexOf(perm) >= 0; }
  function initials(name) { return String(name || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function fmtDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) + ' à ' +
      d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString('fr-FR'); }
  function statusPill(s) { return '<span class="pill st-' + esc(s) + '">' + esc(D.STATUSES[s] || s) + '</span>'; }

  var toastTimer;
  function toast(msg, isError) {
    var t = $('#toast');
    $('#toastMsg').textContent = msg;
    t.classList.toggle('error', !!isError);
    t.querySelector('i').className = 'ph-bold ' + (isError ? 'ph-warning-circle' : 'ph-check-circle');
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  function commit(action) {
    if (action) D.log(me.name, action);
    if (!D.save()) {
      toast('Stockage du navigateur plein : supprimez des fichiers téléversés ou réinitialisez la démo.', true);
      return false;
    }
    renderNav();
    return true;
  }

  /* ---------- Fichiers ---------- */
  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function resizeImage(file, maxSize) {
    return readAsDataUrl(file).then(function (dataUrl) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () {
          var ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * ratio);
          c.height = Math.round(img.height * ratio);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = reject;
        img.src = dataUrl;
      });
    });
  }

  function fmtSize(bytes) {
    return bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo' : Math.round(bytes / 1024) + ' Ko';
  }

  /* ---------- Panneau d'édition ---------- */
  var lastFocus = null;
  var pendingAction = null;
  function openDrawer(title, bodyHtml, footHtml) {
    lastFocus = document.activeElement;
    $('#drawerRoot').innerHTML =
      '<div class="drawer-backdrop" data-close></div>' +
      '<section class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">' +
      '<div class="drawer-head"><h2 id="drawerTitle">' + esc(title) + '</h2>' +
      '<button class="btn btn-ghost btn-icon" type="button" data-close aria-label="Fermer"><i class="ph-bold ph-x"></i></button></div>' +
      '<div class="drawer-body">' + bodyHtml + '</div>' +
      '<div class="drawer-foot">' + footHtml + '</div></section>';
    $all('[data-close]', $('#drawerRoot')).forEach(function (b) { b.addEventListener('click', closeDrawer); });
    var first = $('.drawer-body input, .drawer-body select, .drawer-body textarea', $('#drawerRoot'));
    if (first) first.focus();
    return $('.drawer', $('#drawerRoot'));
  }
  function closeDrawer() {
    $('#drawerRoot').innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('#drawerRoot').innerHTML) closeDrawer();
  });

  function confirmAction(msg) { return window.confirm(msg); }

  /* ======================================================================
     CONNEXION
     ====================================================================== */
  function renderLogin() {
    $('#app').hidden = true;
    $('#loginScreen').hidden = false;
    var pick = $('#profilePick');
    var users = S.users.filter(function (u) { return u.active; });
    pick.innerHTML = users.map(function (u, i) {
      return '<button type="button" class="profile-btn" data-email="' + esc(u.email) + '" aria-pressed="' + (i === 0) + '">' +
        '<span class="avatar">' + esc(initials(u.name)) + '</span>' +
        '<span><strong>' + esc(D.ROLES[u.role].label) + '</strong><span>' + esc(u.name) + ' · ' + esc(u.email) + '</span></span></button>';
    }).join('');
    $('#loginEmail').value = users[0] ? users[0].email : '';
    $all('.profile-btn', pick).forEach(function (b) {
      b.addEventListener('click', function () {
        $all('.profile-btn', pick).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        $('#loginEmail').value = b.getAttribute('data-email');
      });
    });
  }

  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('#loginEmail').value.trim().toLowerCase();
    var pwd = $('#loginPassword').value;
    var u = S.users.filter(function (x) { return x.email.toLowerCase() === email; })[0];
    var err = $('#loginError');
    if (!u || pwd !== 'demo') { err.textContent = 'Adresse e-mail ou mot de passe incorrect.'; return; }
    if (!u.active) { err.textContent = 'Ce compte est désactivé. Contactez un administrateur.'; return; }
    err.textContent = '';
    u.lastLogin = new Date().toISOString();
    me = u;
    sessionStorage.setItem(SESSION, u.id);
    commit('Connexion (' + D.ROLES[u.role].label + ')');
    startApp();
  });

  $('#logoutBtn').addEventListener('click', function () {
    D.log(me.name, 'Déconnexion');
    D.save();
    sessionStorage.removeItem(SESSION);
    me = null;
    location.hash = '';
    renderLogin();
  });

  $('#menuToggle').addEventListener('click', function () { $('#sidebar').classList.toggle('open'); });

  /* ======================================================================
     NAVIGATION
     ====================================================================== */
  var ROUTES = [
    { id: 'dashboard', label: 'Tableau de bord', icon: 'ph-squares-four', section: 'Pilotage', render: viewDashboard },
    { id: 'articles', label: 'Articles', icon: 'ph-newspaper', section: 'Contenus', render: viewArticles, count: function () { return S.articles.filter(function (a) { return a.status === 'relecture'; }).length; } },
    { id: 'documents', label: 'Documents PDF', icon: 'ph-file-pdf', section: 'Contenus', perm: 'documents', render: viewDocuments },
    { id: 'alertes', label: 'Alertes & bandeau flash', icon: 'ph-warning', section: 'Contenus', perm: 'alerts', render: viewAlerts },
    { id: 'codir', label: 'Comité de direction', icon: 'ph-users-three', section: 'Contenus', perm: 'codir', render: viewCodir },
    { id: 'utilisateurs', label: 'Utilisateurs & rôles', icon: 'ph-user-gear', section: 'Administration', perm: 'users', render: viewUsers },
    { id: 'journal', label: 'Journal d\'activité', icon: 'ph-clock-counter-clockwise', section: 'Administration', render: viewJournal },
    { id: 'parametres', label: 'Paramètres & données', icon: 'ph-gear-six', section: 'Administration', perm: 'settings', render: viewSettings }
  ];

  function allowedRoutes() { return ROUTES.filter(function (r) { return !r.perm || can(r.perm); }); }

  function currentRoute() {
    var id = (location.hash.match(/^#\/([\w-]+)/) || [])[1] || 'dashboard';
    var r = allowedRoutes().filter(function (x) { return x.id === id; })[0];
    return r || allowedRoutes()[0];
  }

  function renderNav() {
    if (!me) return;
    var active = currentRoute().id;
    var section = '';
    $('#sideNav').innerHTML = allowedRoutes().map(function (r) {
      var head = r.section !== section ? '<div class="nav-section">' + esc(r.section) + '</div>' : '';
      section = r.section;
      var n = r.count ? r.count() : 0;
      return head + '<a class="nav-item' + (r.id === active ? ' active' : '') + '" href="#/' + r.id + '"' + (r.id === active ? ' aria-current="page"' : '') + '>' +
        '<i class="ph-bold ' + r.icon + '" aria-hidden="true"></i> ' + esc(r.label) +
        (n ? '<span class="nav-count" aria-label="' + n + ' en attente">' + n + '</span>' : '') + '</a>';
    }).join('');
    $('#userChip').innerHTML = '<div><strong>' + esc(me.name) + '</strong><small>' + esc(D.ROLES[me.role].label) + '</small></div>' +
      '<span class="avatar" aria-hidden="true">' + esc(initials(me.name)) + '</span>';
  }

  function route() {
    if (!me) return;
    closeDrawer();
    $('#sidebar').classList.remove('open');
    var r = currentRoute();
    $('#pageTitle').textContent = r.label;
    document.title = r.label + ' — Administration SODEXAM (démo)';
    renderNav();
    r.render($('#view'));
    $('#view').focus({ preventScroll: true });
    if (pendingAction) { var act = pendingAction; pendingAction = null; act(); }
  }
  window.addEventListener('hashchange', route);

  function startApp() {
    $('#loginScreen').hidden = true;
    $('#app').hidden = false;
    route();
  }

  /* ======================================================================
     TABLEAU DE BORD
     ====================================================================== */
  function viewDashboard(el) {
    var pub = S.articles.filter(function (a) { return a.status === 'publie'; });
    var pending = S.articles.filter(function (a) { return a.status === 'relecture'; });
    var drafts = S.articles.filter(function (a) { return a.status === 'brouillon'; });
    var docs = S.documents.filter(function (d) { return d.status === 'publie'; });
    var alert = D.currentAlert();
    var monthly = S.stats.monthly;
    var max = Math.max.apply(null, monthly.map(function (m) { return m.v; }));
    var top = S.articles.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).slice(0, 5);
    var topMax = top.length ? (top[0].views || 1) : 1;
    var pv = S.stats.pageViews;
    var pvKeys = Object.keys(pv).sort(function (a, b) { return pv[b] - pv[a]; }).slice(0, 6);

    el.innerHTML =
      '<div class="toolbar"><div><strong style="font-size:16px">Bonjour ' + esc(me.name) + '</strong>' +
      '<div class="muted">Voici l\'état du site au ' + esc(D.isoToFr(D.todayIso())) + '.</div></div><div class="spacer"></div>' +
      '<a class="btn btn-primary" href="#/articles" data-new-article><i class="ph-bold ph-plus"></i> Nouvel article</a>' +
      (can('documents') ? '<a class="btn btn-secondary" href="#/documents" data-new-doc><i class="ph-bold ph-upload-simple"></i> Ajouter un document</a>' : '') +
      (can('alerts') ? '<a class="btn btn-secondary" href="#/alertes"><i class="ph-bold ph-warning"></i> Publier une alerte</a>' : '') + '</div>' +

      '<div class="grid grid-4" style="margin-bottom:16px">' +
      kpi('ph-newspaper', 'tint-orange', pub.length, 'Articles publiés') +
      kpi('ph-hourglass-medium', 'tint-blue', pending.length + ' · ' + drafts.length, 'En relecture · brouillons') +
      kpi('ph-file-pdf', 'tint-green', docs.length, 'Documents en ligne') +
      kpi('ph-warning', alert ? 'tint-red' : 'tint-green', alert ? D.ALERT_LEVELS[alert.level].label : 'Aucune', 'Alerte météo en cours') +
      '</div>' +

      '<div class="grid grid-3-1" style="margin-bottom:16px">' +
      '<section class="card"><div class="card-head"><h2>Visites du site (6 derniers mois)</h2><span class="tag">Données fictives</span></div>' +
      '<div class="bars" role="img" aria-label="Visites mensuelles">' + monthly.map(function (m) {
        return '<div class="bar-col"><span class="bar-val">' + fmtNum(m.v) + '</span><div class="bar" style="height:' + Math.round(m.v / max * 100) + '%"></div><span class="bar-lbl">' + esc(m.m) + '</span></div>';
      }).join('') + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>À valider</h2>' + (pending.length ? '<span class="pill st-relecture">' + pending.length + '</span>' : '') + '</div>' +
      (pending.length ? '<ul class="feed">' + pending.map(function (a) {
        return '<li><span class="dot"></span><div style="flex:1;min-width:0"><strong>' + esc(a.title) + '</strong><time>Par ' + esc(a.author) + ' · ' + esc(D.isoToFr(a.updatedAt || a.date)) + '</time></div>' +
          '<button class="btn btn-secondary btn-sm" data-edit-article="' + esc(a.id) + '">' + (can('publish') ? 'Relire' : 'Voir') + '</button></li>';
      }).join('') + '</ul>' : '<div class="empty"><i class="ph-bold ph-check-circle"></i>Aucun article en attente de validation.</div>') +
      '</section></div>' +

      '<div class="grid grid-2">' +
      '<section class="card"><div class="card-head"><h2>Articles les plus lus</h2></div>' + top.map(function (a) {
        return '<div class="hbar"><span class="small" style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(a.title) + '</span>' +
          '<span class="small muted">' + fmtNum(a.views) + ' vues</span><div class="hbar-track"><div class="hbar-fill" style="width:' + Math.round((a.views || 0) / topMax * 100) + '%"></div></div></div>';
      }).join('') + '<p class="small muted" style="padding:0 20px 14px;margin:0">Vues initiales fictives, puis comptées dans ce navigateur pour les articles créés ici.</p></section>' +
      '<section class="card"><div class="card-head"><h2>Activité récente</h2><a class="btn btn-ghost btn-sm" href="#/journal">Tout voir</a></div>' +
      '<ul class="feed">' + S.log.slice(0, 7).map(function (l) {
        return '<li><span class="dot"></span><div><span>' + esc(l.action) + '</span><time>' + esc(l.user) + ' · ' + esc(fmtDateTime(l.at)) + '</time></div></li>';
      }).join('') + '</ul></section>' +
      '</div>' +
      (pvKeys.length ? '<section class="card" style="margin-top:16px"><div class="card-head"><h2>Pages consultées dans ce navigateur depuis le début de la démo</h2></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Page</th><th style="text-align:right">Consultations</th></tr></thead><tbody>' +
        pvKeys.map(function (k) { return '<tr><td>' + esc(k) + '</td><td style="text-align:right">' + fmtNum(pv[k]) + '</td></tr>'; }).join('') +
        '</tbody></table></div></section>' : '');

    $all('[data-edit-article]', el).forEach(function (b) {
      b.addEventListener('click', function () { editArticle(b.getAttribute('data-edit-article')); });
    });
    var na = $('[data-new-article]', el);
    if (na) na.addEventListener('click', function () { pendingAction = function () { editArticle(null); }; });
    var nd = $('[data-new-doc]', el);
    if (nd) nd.addEventListener('click', function () { pendingAction = function () { editDocument(null); }; });
  }

  function kpi(icon, tint, val, lbl) {
    return '<div class="card kpi"><span class="kpi-icon ' + tint + '"><i class="ph-bold ' + icon + '" aria-hidden="true"></i></span>' +
      '<div><div class="kpi-val">' + esc(val) + '</div><div class="kpi-lbl">' + esc(lbl) + '</div></div></div>';
  }

  /* ======================================================================
     ARTICLES
     ====================================================================== */
  var artFilter = { q: '', status: 'all', cat: 'all' };

  function viewArticles(el) {
    var cats = D.ARTICLE_CATEGORIES;
    el.innerHTML =
      '<div class="toolbar">' +
      '<div class="search"><i class="ph-bold ph-magnifying-glass" aria-hidden="true"></i><input class="input" type="search" id="artQ" placeholder="Rechercher un article" aria-label="Rechercher un article" value="' + esc(artFilter.q) + '"></div>' +
      '<select class="select" id="artStatus" aria-label="Filtrer par statut"><option value="all">Tous les statuts</option>' +
      Object.keys(D.STATUSES).map(function (k) { return '<option value="' + k + '"' + (artFilter.status === k ? ' selected' : '') + '>' + D.STATUSES[k] + '</option>'; }).join('') + '</select>' +
      '<select class="select" id="artCat" aria-label="Filtrer par catégorie"><option value="all">Toutes les catégories</option>' +
      Object.keys(cats).map(function (k) { return '<option value="' + k + '"' + (artFilter.cat === k ? ' selected' : '') + '>' + cats[k].label + '</option>'; }).join('') + '</select>' +
      '<div class="spacer"></div><button class="btn btn-primary" id="artNew"><i class="ph-bold ph-plus"></i> Nouvel article</button></div>' +
      '<section class="card"><div class="table-wrap"><table><thead><tr><th></th><th>Titre</th><th>Statut</th><th class="hide-sm">Date</th><th class="hide-sm">Auteur</th><th class="hide-sm" style="text-align:right">Vues</th><th><span class="sr-only">Actions</span></th></tr></thead>' +
      '<tbody id="artRows"></tbody></table></div></section>';

    function rows() {
      var q = artFilter.q.toLowerCase();
      var list = S.articles.filter(function (a) {
        return (artFilter.status === 'all' || a.status === artFilter.status) &&
          (artFilter.cat === 'all' || a.category === artFilter.cat) &&
          (!q || (a.title + ' ' + (a.lead || '')).toLowerCase().indexOf(q) >= 0);
      }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      $('#artRows').innerHTML = list.length ? list.map(function (a) {
        var cat = cats[a.category] || cats.publication;
        return '<tr><td><img class="thumb" src="' + esc(asset(a.image) || '../images/siege-sodexam-batiment.webp') + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'../images/siege-sodexam-batiment.webp\'"></td>' +
          '<td class="cell-title">' + esc(a.title) + (a.featured ? ' <span class="tag" title="Mis en avant sur la page Actualités">À la une</span>' : '') + '<small>' + esc(cat.label) + '</small></td>' +
          '<td>' + statusPill(a.status) + '</td><td class="hide-sm">' + esc(D.isoToFr(a.date)) + '</td><td class="hide-sm">' + esc(a.author) + '</td>' +
          '<td class="hide-sm" style="text-align:right">' + fmtNum(a.views) + '</td>' +
          '<td><div class="actions">' +
          '<a class="btn btn-ghost btn-icon" href="' + esc(previewHref(a)) + '" target="_blank" rel="noopener" title="Aperçu" aria-label="Aperçu de « ' + esc(a.title) + ' »"><i class="ph-bold ph-eye"></i></a>' +
          '<button class="btn btn-ghost btn-icon" data-edit="' + esc(a.id) + '" title="Modifier" aria-label="Modifier « ' + esc(a.title) + ' »"><i class="ph-bold ph-pencil-simple"></i></button>' +
          (can('delete') ? '<button class="btn btn-ghost btn-icon" data-del="' + esc(a.id) + '" title="Supprimer" aria-label="Supprimer « ' + esc(a.title) + ' »"><i class="ph-bold ph-trash"></i></button>' : '') +
          '</div></td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty"><i class="ph-bold ph-newspaper"></i>Aucun article ne correspond à ces filtres.</div></td></tr>';
      $all('[data-edit]', el).forEach(function (b) { b.addEventListener('click', function () { editArticle(b.getAttribute('data-edit')); }); });
      $all('[data-del]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var a = findArticle(b.getAttribute('data-del'));
          if (!a || !confirmAction('Supprimer définitivement l\'article « ' + a.title + ' » ?')) return;
          S.articles.splice(S.articles.indexOf(a), 1);
          D.deleteFile(a.image);
          commit('Suppression de l\'article « ' + a.title + ' »');
          toast('Article supprimé');
          rows();
        });
      });
    }
    $('#artQ').addEventListener('input', function (e) { artFilter.q = e.target.value; rows(); });
    $('#artStatus').addEventListener('change', function (e) { artFilter.status = e.target.value; rows(); });
    $('#artCat').addEventListener('change', function (e) { artFilter.cat = e.target.value; rows(); });
    $('#artNew').addEventListener('click', function () { editArticle(null); });
    rows();
  }

  function findArticle(id) { return S.articles.filter(function (a) { return a.id === id; })[0]; }
  function previewHref(a) {
    return a.source === 'statique' ? '../' + a.href : '../article-demo.html?id=' + encodeURIComponent(a.id) + '&apercu=1';
  }

  function imagePickerHtml(name, value, gallery, portrait) {
    return '<div class="img-picker">' +
      '<img class="img-preview' + (portrait ? ' portrait' : '') + '" id="' + name + 'Preview" src="' + esc(asset(value) || '../images/siege-sodexam-batiment.webp') + '" alt="Aperçu de l\'image">' +
      '<div class="stack" style="gap:10px">' +
      '<input type="hidden" id="' + name + 'Value" value="' + esc(value || '') + '">' +
      '<div class="row"><label class="btn btn-secondary btn-sm" style="cursor:pointer"><i class="ph-bold ph-upload-simple"></i> Téléverser une image' +
      '<input type="file" accept="image/*" id="' + name + 'File" class="sr-only"></label>' +
      '<span class="small muted">JPG, PNG ou WebP. Redimensionnée automatiquement.</span></div>' +
      '<input class="input" type="url" id="' + name + 'Url" placeholder="… ou collez l\'adresse d\'une image (https://…)" aria-label="Adresse de l\'image"' +
      (value && /^https?:/.test(value) ? ' value="' + esc(value) + '"' : '') + '>' +
      '<div><span class="small muted">… ou choisissez une image du site :</span><div class="photo-grid" id="' + name + 'Gallery">' +
      gallery.map(function (p) {
        return '<button type="button" data-path="' + esc(p) + '" aria-pressed="' + (p === value) + '" aria-label="' + esc(p.split('/').pop()) + '"><img src="../' + esc(p) + '" alt="" loading="lazy"></button>';
      }).join('') + '</div></div></div></div>';
  }

  function bindImagePicker(root, name, maxSize) {
    var val = $('#' + name + 'Value', root);
    var prev = $('#' + name + 'Preview', root);
    function set(v) {
      val.value = v;
      prev.src = asset(v) || '../images/siege-sodexam-batiment.webp';
      $all('#' + name + 'Gallery button', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-path') === v)); });
    }
    $all('#' + name + 'Gallery button', root).forEach(function (b) {
      b.addEventListener('click', function () { set(b.getAttribute('data-path')); $('#' + name + 'Url', root).value = ''; });
    });
    $('#' + name + 'Url', root).addEventListener('change', function (e) { if (e.target.value.trim()) set(e.target.value.trim()); });
    $('#' + name + 'File', root).addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      resizeImage(f, maxSize).then(function (dataUrl) {
        var ref = D.storeFile(dataUrl);
        if (!ref) { toast('Image trop lourde pour le stockage du navigateur.', true); return; }
        set(ref);
        toast('Image téléversée');
      }).catch(function () { toast('Impossible de lire cette image.', true); });
    });
  }

  function editArticle(id) {
    var isNew = !id;
    var a = isNew ? {
      id: D.uid('art'), title: '', category: 'meteo', date: D.todayIso(), author: me.direction || 'DCRP', image: '',
      lead: '', body: '', status: 'brouillon', featured: false, views: 0, source: 'admin', reviewNote: ''
    } : findArticle(id);
    if (!a) return;
    var locked = !can('publish') && a.status === 'publie';
    var isStatic = a.source === 'statique';
    var dis = locked ? ' disabled' : '';
    var cats = D.ARTICLE_CATEGORIES;

    var body =
      (locked ? '<p class="review-note" style="margin-top:0"><i class="ph-bold ph-lock-simple"></i> Article publié : seul un validateur ou un administrateur peut le modifier.</p>' : '') +
      (a.reviewNote && a.status === 'brouillon' ? '<p class="review-note" style="margin-top:0"><strong>Retour du validateur :</strong> ' + esc(a.reviewNote) + '</p>' : '') +
      '<div class="form-grid">' +
      '<div class="field full"><label for="fTitle">Titre</label><input class="input" id="fTitle" maxlength="180" value="' + esc(a.title) + '"' + dis + ' required></div>' +
      '<div class="field"><label for="fCat">Catégorie</label><select class="select" id="fCat"' + dis + '>' +
      Object.keys(cats).map(function (k) { return '<option value="' + k + '"' + (a.category === k ? ' selected' : '') + '>' + cats[k].label + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="fDate">Date de publication</label><input class="input" type="date" id="fDate" value="' + esc(a.date) + '"' + dis + '></div>' +
      '<div class="field"><label for="fAuthor">Direction / auteur</label><input class="input" id="fAuthor" value="' + esc(a.author) + '"' + dis + '></div>' +
      '<div class="field"><label>Statut actuel</label><div style="height:38px;display:flex;align-items:center">' + statusPill(a.status) + '</div></div>' +
      '<div class="field full"><label>Image de couverture</label>' + imagePickerHtml('fImg', a.image, ARTICLE_IMAGES, false) + '</div>' +
      '<div class="field full"><label for="fLead">Chapô (résumé affiché sur la carte)</label><textarea class="textarea" id="fLead" style="min-height:80px" maxlength="400"' + dis + '>' + esc(a.lead || a.excerpt || '') + '</textarea></div>' +
      (isStatic
        ? '<div class="field full"><p class="syntax-help" style="margin:0"><i class="ph-bold ph-info"></i> Cet article existe déjà sous forme de page statique (<code>' + esc(a.href) + '</code>). Dans la démo, vous pouvez modifier sa carte (titre, chapô, image, catégorie), son statut et sa mise à la une. Son texte complet reste celui de la page.</p></div>'
        : '<div class="field full"><label for="fBody">Texte de l\'article</label><textarea class="textarea" id="fBody" style="min-height:240px"' + dis + '>' + esc(a.body) + '</textarea>' +
          '<div class="syntax-help">Mise en forme : <code>## Intertitre</code> · <code>&gt; Citation</code> · <code>- Point clé</code> · ligne vide = nouveau paragraphe.</div></div>' +
          '<div class="field full"><div class="row"><label style="font-weight:600;font-size:13px">Aperçu</label><span class="small muted">mis à jour pendant la saisie</span></div><div class="preview-box" id="fPreview"></div></div>') +
      (can('publish') ? '<div class="field full"><label class="check"><input type="checkbox" id="fFeatured"' + (a.featured ? ' checked' : '') + '> Mettre à la une de la page Actualités (remplace l\'article à la une actuel)</label></div>' : '') +
      '</div>';

    var foot = '<button class="btn btn-ghost" type="button" data-close>Annuler</button><div class="spacer"></div>';
    if (!locked) {
      if (can('publish')) {
        if (a.status === 'relecture') foot += '<button class="btn btn-secondary" data-act="return"><i class="ph-bold ph-arrow-u-up-left"></i> Renvoyer au rédacteur</button>';
        if (a.status === 'publie') foot += '<button class="btn btn-secondary" data-act="unpublish"><i class="ph-bold ph-eye-slash"></i> Dépublier</button>';
        if (a.status !== 'archive' && !isNew) foot += '<button class="btn btn-secondary" data-act="archive"><i class="ph-bold ph-archive"></i> Archiver</button>';
        foot += '<button class="btn btn-secondary" data-act="save"><i class="ph-bold ph-floppy-disk"></i> Enregistrer</button>';
        foot += '<button class="btn btn-green" data-act="publish"><i class="ph-bold ph-paper-plane-tilt"></i> ' + (a.status === 'publie' ? 'Mettre à jour' : 'Publier') + '</button>';
      } else {
        foot += '<button class="btn btn-secondary" data-act="save"><i class="ph-bold ph-floppy-disk"></i> Enregistrer le brouillon</button>';
        foot += '<button class="btn btn-primary" data-act="submit"><i class="ph-bold ph-paper-plane-tilt"></i> Soumettre en relecture</button>';
      }
    }

    var dr = openDrawer(isNew ? 'Nouvel article' : 'Modifier l\'article', body, foot);
    bindImagePicker(dr, 'fImg', 1200);
    if (locked) $all('#fImgGallery button, #fImgFile, #fImgUrl', dr).forEach(function (x) { x.disabled = true; });
    var bodyEl = $('#fBody', dr);
    if (bodyEl) {
      var upd = function () { $('#fPreview', dr).innerHTML = D.renderBody(bodyEl.value) || '<p class="muted">Le texte apparaîtra ici.</p>'; };
      bodyEl.addEventListener('input', upd);
      upd();
    }

    $all('[data-act]', dr).forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-act');
        var title = $('#fTitle', dr).value.trim();
        if (!title) { toast('Le titre est obligatoire.', true); $('#fTitle', dr).focus(); return; }
        a.title = title;
        a.category = $('#fCat', dr).value;
        a.date = $('#fDate', dr).value || D.todayIso();
        a.author = $('#fAuthor', dr).value.trim() || 'SODEXAM';
        a.image = $('#fImgValue', dr).value;
        a.lead = $('#fLead', dr).value.trim();
        a.excerpt = a.lead;
        if (bodyEl) a.body = bodyEl.value;
        a.updatedAt = D.todayIso();
        var fe = $('#fFeatured', dr);
        if (fe) {
          if (fe.checked) S.articles.forEach(function (x) { x.featured = false; });
          a.featured = fe.checked;
        }
        var msg;
        if (act === 'submit') { a.status = 'relecture'; a.reviewNote = ''; msg = 'Soumission en relecture'; }
        else if (act === 'publish') { a.status = 'publie'; a.reviewNote = ''; msg = 'Publication'; }
        else if (act === 'unpublish') { a.status = 'brouillon'; msg = 'Dépublication'; }
        else if (act === 'archive') { a.status = 'archive'; a.featured = false; msg = 'Archivage'; }
        else if (act === 'return') {
          var note = window.prompt('Commentaire pour le rédacteur (ce qu\'il faut corriger) :', '');
          if (note === null) return;
          a.status = 'brouillon'; a.reviewNote = note.trim(); msg = 'Renvoi au rédacteur';
        } else msg = isNew ? 'Création' : 'Modification';
        if (isNew && S.articles.indexOf(a) < 0) S.articles.unshift(a);
        if (!commit(msg + ' de l\'article « ' + a.title + ' »')) return;
        toast(act === 'publish' ? 'Article publié sur le site' : act === 'submit' ? 'Article envoyé en relecture' : 'Article enregistré');
        closeDrawer();
        route();
      });
    });
  }

  /* ======================================================================
     DOCUMENTS
     ====================================================================== */
  var docFilter = { q: '', domain: 'all' };

  function viewDocuments(el) {
    var doms = D.DOC_DOMAINS;
    el.innerHTML =
      '<div class="toolbar">' +
      '<div class="search"><i class="ph-bold ph-magnifying-glass" aria-hidden="true"></i><input class="input" type="search" id="docQ" placeholder="Titre ou référence" aria-label="Rechercher un document" value="' + esc(docFilter.q) + '"></div>' +
      '<select class="select" id="docDom" aria-label="Filtrer par domaine"><option value="all">Tous les domaines</option>' +
      Object.keys(doms).map(function (k) { return '<option value="' + k + '"' + (docFilter.domain === k ? ' selected' : '') + '>' + doms[k].label + '</option>'; }).join('') + '</select>' +
      '<div class="spacer"></div><a class="btn btn-secondary" href="../documentation.html" target="_blank" rel="noopener"><i class="ph-bold ph-arrow-square-out"></i> Page publique</a>' +
      '<button class="btn btn-primary" id="docNew"><i class="ph-bold ph-upload-simple"></i> Ajouter un document</button></div>' +
      '<section class="card"><div class="table-wrap"><table><thead><tr><th>Document</th><th class="hide-sm">Domaine</th><th class="hide-sm">Date</th><th class="hide-sm">Taille</th><th>Statut</th><th class="hide-sm" style="text-align:right">Téléch.</th><th><span class="sr-only">Actions</span></th></tr></thead>' +
      '<tbody id="docRows"></tbody></table></div></section>';

    function rows() {
      var q = docFilter.q.toLowerCase();
      var list = S.documents.filter(function (d) {
        return (docFilter.domain === 'all' || d.domain === docFilter.domain) && (!q || (d.title + ' ' + d.ref).toLowerCase().indexOf(q) >= 0);
      }).sort(function (a, b) { return (b.dateIso || '').localeCompare(a.dateIso || ''); });
      $('#docRows').innerHTML = list.length ? list.map(function (d) {
        return '<tr><td class="cell-title"><i class="ph-bold ph-file-pdf" style="color:#DC2626" aria-hidden="true"></i> ' + esc(d.title) + '<small>' + esc(d.ref) + ' · ' + esc(D.DOC_TYPES[d.type] || d.type) + '</small></td>' +
          '<td class="hide-sm"><span class="tag">' + esc((doms[d.domain] || {}).label || d.domain) + '</span></td>' +
          '<td class="hide-sm">' + esc(d.date) + '</td><td class="hide-sm">' + esc(d.size) + '</td><td>' + statusPill(d.status) + '</td>' +
          '<td class="hide-sm" style="text-align:right">' + fmtNum(d.downloads) + '</td>' +
          '<td><div class="actions"><a class="btn btn-ghost btn-icon" href="' + esc(asset(d.file)) + '" target="_blank" rel="noopener" title="Ouvrir le PDF" aria-label="Ouvrir ' + esc(d.ref) + '"><i class="ph-bold ph-eye"></i></a>' +
          '<button class="btn btn-ghost btn-icon" data-edit="' + esc(d.id) + '" title="Modifier" aria-label="Modifier ' + esc(d.ref) + '"><i class="ph-bold ph-pencil-simple"></i></button>' +
          (can('delete') ? '<button class="btn btn-ghost btn-icon" data-del="' + esc(d.id) + '" title="Supprimer" aria-label="Supprimer ' + esc(d.ref) + '"><i class="ph-bold ph-trash"></i></button>' : '') +
          '</div></td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty"><i class="ph-bold ph-file-pdf"></i>Aucun document trouvé.</div></td></tr>';
      $all('[data-edit]', el).forEach(function (b) { b.addEventListener('click', function () { editDocument(b.getAttribute('data-edit')); }); });
      $all('[data-del]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var d = S.documents.filter(function (x) { return x.id === b.getAttribute('data-del'); })[0];
          if (!d || !confirmAction('Supprimer le document « ' + d.title + ' » ?')) return;
          S.documents.splice(S.documents.indexOf(d), 1);
          D.deleteFile(d.file);
          commit('Suppression du document ' + d.ref);
          toast('Document supprimé');
          rows();
        });
      });
    }
    $('#docQ').addEventListener('input', function (e) { docFilter.q = e.target.value; rows(); });
    $('#docDom').addEventListener('change', function (e) { docFilter.domain = e.target.value; rows(); });
    $('#docNew').addEventListener('click', function () { editDocument(null); });
    rows();
  }

  function editDocument(id) {
    var isNew = !id;
    var d = isNew ? {
      id: D.uid('doc'), title: '', domain: 'vigilance', type: 'bulletin-vigilance', dateIso: D.todayIso(), pages: 1,
      ref: '', file: '', size: '', desc: '', status: 'publie', downloads: 0
    } : S.documents.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var doms = D.DOC_DOMAINS;
    var body = '<div class="form-grid">' +
      '<div class="field full"><label for="dTitle">Titre</label><input class="input" id="dTitle" value="' + esc(d.title) + '" required></div>' +
      '<div class="field"><label for="dRef">Référence</label><input class="input" id="dRef" value="' + esc(d.ref) + '" placeholder="DMN/VIG-NAT-20261223"></div>' +
      '<div class="field"><label for="dDate">Date</label><input class="input" type="date" id="dDate" value="' + esc(d.dateIso) + '"></div>' +
      '<div class="field"><label for="dDom">Domaine</label><select class="select" id="dDom">' +
      Object.keys(doms).map(function (k) { return '<option value="' + k + '"' + (d.domain === k ? ' selected' : '') + '>' + doms[k].label + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="dType">Type</label><select class="select" id="dType">' +
      Object.keys(D.DOC_TYPES).map(function (k) { return '<option value="' + k + '"' + (d.type === k ? ' selected' : '') + '>' + D.DOC_TYPES[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="dPages">Nombre de pages</label><input class="input" type="number" min="1" id="dPages" value="' + esc(d.pages) + '"></div>' +
      '<div class="field"><label for="dStatus">Statut</label><select class="select" id="dStatus">' +
      ['publie', 'brouillon', 'archive'].map(function (k) { return '<option value="' + k + '"' + (d.status === k ? ' selected' : '') + '>' + D.STATUSES[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field full"><label for="dDesc">Description</label><textarea class="textarea" id="dDesc" style="min-height:90px">' + esc(d.desc) + '</textarea></div>' +
      '<div class="field full"><label>Fichier PDF</label>' +
      '<div class="row"><label class="btn btn-secondary btn-sm" style="cursor:pointer"><i class="ph-bold ph-upload-simple"></i> Choisir un PDF<input type="file" accept="application/pdf" id="dFile" class="sr-only"></label>' +
      '<span class="small muted" id="dFileInfo">' + (d.file ? esc(d.file.indexOf('demofile:') === 0 ? 'PDF téléversé · ' + d.size : d.file + ' · ' + d.size) : 'Aucun fichier (3 Mo maximum dans la démo)') + '</span></div>' +
      '<input type="hidden" id="dFileValue" value="' + esc(d.file) + '"><input type="hidden" id="dSizeValue" value="' + esc(d.size) + '"></div>' +
      '</div>';
    var foot = '<button class="btn btn-ghost" type="button" data-close>Annuler</button><div class="spacer"></div>' +
      '<button class="btn btn-primary" id="dSave"><i class="ph-bold ph-floppy-disk"></i> Enregistrer</button>';
    var dr = openDrawer(isNew ? 'Ajouter un document' : 'Modifier le document', body, foot);

    $('#dFile', dr).addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      if (f.type !== 'application/pdf') { toast('Le fichier doit être un PDF.', true); return; }
      if (f.size > MAX_PDF) { toast('PDF trop lourd pour la démo (3 Mo maximum). En production, pas de limite pratique.', true); return; }
      readAsDataUrl(f).then(function (dataUrl) {
        var ref = D.storeFile(dataUrl);
        if (!ref) { toast('Stockage du navigateur plein : impossible d\'ajouter ce PDF.', true); return; }
        var old = $('#dFileValue', dr).value;
        if (old && old !== d.file) D.deleteFile(old);
        $('#dFileValue', dr).value = ref;
        $('#dSizeValue', dr).value = fmtSize(f.size);
        $('#dFileInfo', dr).textContent = f.name + ' · ' + fmtSize(f.size);
        if (!$('#dTitle', dr).value) $('#dTitle', dr).value = f.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
      });
    });

    $('#dSave', dr).addEventListener('click', function () {
      var title = $('#dTitle', dr).value.trim();
      var file = $('#dFileValue', dr).value;
      if (!title) { toast('Le titre est obligatoire.', true); return; }
      if (!file) { toast('Ajoutez un fichier PDF.', true); return; }
      var dom = $('#dDom', dr).value;
      var iso = $('#dDate', dr).value || D.todayIso();
      if (d.file && d.file !== file) D.deleteFile(d.file);
      d.title = title;
      d.ref = $('#dRef', dr).value.trim() || ('SODEXAM/' + iso.replace(/-/g, ''));
      d.dateIso = iso;
      d.date = D.isoToFr(iso, true);
      d.year = iso.slice(0, 4);
      d.domain = dom;
      d.badgeLabel = doms[dom].label;
      d.badgeClass = doms[dom].badge;
      d.type = $('#dType', dr).value;
      d.pages = parseInt($('#dPages', dr).value, 10) || 1;
      d.status = $('#dStatus', dr).value;
      d.desc = $('#dDesc', dr).value.trim();
      d.file = file;
      d.size = $('#dSizeValue', dr).value || d.size;
      if (isNew) S.documents.unshift(d);
      if (!commit((isNew ? 'Ajout' : 'Modification') + ' du document ' + d.ref)) return;
      toast(d.status === 'publie' ? 'Document en ligne sur la page Documentation' : 'Document enregistré');
      closeDrawer();
      route();
    });
  }

  /* ======================================================================
     ALERTES & BANDEAU FLASH
     ====================================================================== */
  function viewAlerts(el) {
    var cur = D.currentAlert();
    el.innerHTML =
      '<div class="grid grid-2" style="align-items:start">' +
      '<section class="card"><div class="card-head"><h2>Vigilance météo</h2><button class="btn btn-primary btn-sm" id="alNew"><i class="ph-bold ph-plus"></i> Nouvelle alerte</button></div>' +
      '<div class="card-pad" style="border-bottom:1px solid var(--border)">' + (cur
        ? '<div class="alert-preview" style="' + alertStyle(cur.level) + '"><i class="ph-bold ph-warning"></i>En ligne : ' + esc(D.ALERT_LEVELS[cur.level].label) + ' — ' + esc(cur.title) + '</div>'
        : '<p class="muted" style="margin:0"><i class="ph-bold ph-check-circle" style="color:var(--green)"></i> Aucune alerte affichée sur le site en ce moment.</p>') +
      '<p class="small muted" style="margin:10px 0 0">Une alerte active s\'affiche en haut de toutes les pages du site, sous le bandeau flash, pendant sa période de validité.</p></div>' +
      '<ul class="feed">' + (S.alerts.length ? S.alerts.map(function (a) {
        return '<li><span class="dot" style="background:' + D.ALERT_LEVELS[a.level].border + '"></span><div style="flex:1;min-width:0"><strong>' + esc(a.title) + '</strong>' +
          '<time>' + esc(D.ALERT_LEVELS[a.level].label) + ' · du ' + esc(D.isoToFr(a.from)) + ' au ' + esc(D.isoToFr(a.to)) + '</time></div>' +
          (a.active ? '<span class="pill st-publie">Active</span>' : '<span class="pill st-brouillon">Inactive</span>') +
          '<button class="btn btn-ghost btn-icon" data-al-edit="' + esc(a.id) + '" aria-label="Modifier l\'alerte ' + esc(a.title) + '"><i class="ph-bold ph-pencil-simple"></i></button></li>';
      }).join('') : '<li class="muted">Aucune alerte.</li>') + '</ul></section>' +

      '<section class="card"><div class="card-head"><h2>Bandeau flash</h2><button class="btn btn-primary btn-sm" id="flNew"><i class="ph-bold ph-plus"></i> Ajouter un message</button></div>' +
      '<p class="small muted" style="margin:0;padding:12px 20px 0">Messages qui défilent en haut de chaque page. L\'ordre ci-dessous est l\'ordre d\'affichage.</p>' +
      '<ul class="feed" id="flashList"></ul></section></div>';

    function flashRows() {
      $('#flashList').innerHTML = S.flash.map(function (f, i) {
        return '<li style="align-items:center"><label class="check" title="Afficher ce message"><input type="checkbox" data-fl-toggle="' + i + '"' + (f.active ? ' checked' : '') + '><span class="sr-only">Afficher</span></label>' +
          '<input class="input" data-fl-text="' + i + '" value="' + esc(f.text) + '" aria-label="Message ' + (i + 1) + '">' +
          '<button class="btn btn-ghost btn-icon" data-fl-up="' + i + '" aria-label="Monter"' + (i === 0 ? ' disabled' : '') + '><i class="ph-bold ph-arrow-up"></i></button>' +
          '<button class="btn btn-ghost btn-icon" data-fl-del="' + i + '" aria-label="Supprimer le message"><i class="ph-bold ph-trash"></i></button></li>';
      }).join('') || '<li class="muted">Aucun message : le bandeau est masqué sur le site.</li>';
      $all('[data-fl-toggle]', el).forEach(function (c) {
        c.addEventListener('change', function () { var f = S.flash[+c.getAttribute('data-fl-toggle')]; f.active = c.checked; commit((c.checked ? 'Affichage' : 'Masquage') + ' d\'un message flash'); toast('Bandeau mis à jour'); });
      });
      $all('[data-fl-text]', el).forEach(function (inp) {
        inp.addEventListener('change', function () { S.flash[+inp.getAttribute('data-fl-text')].text = inp.value.trim(); commit('Modification d\'un message flash'); toast('Message enregistré'); });
      });
      $all('[data-fl-up]', el).forEach(function (b) {
        b.addEventListener('click', function () { var i = +b.getAttribute('data-fl-up'); var x = S.flash.splice(i, 1)[0]; S.flash.splice(i - 1, 0, x); commit('Réorganisation du bandeau flash'); flashRows(); });
      });
      $all('[data-fl-del]', el).forEach(function (b) {
        b.addEventListener('click', function () { if (!confirmAction('Supprimer ce message du bandeau ?')) return; S.flash.splice(+b.getAttribute('data-fl-del'), 1); commit('Suppression d\'un message flash'); flashRows(); });
      });
    }
    flashRows();
    $('#flNew').addEventListener('click', function () {
      S.flash.unshift({ id: D.uid('fl'), text: 'Nouveau message', active: false });
      commit('Ajout d\'un message flash (masqué)');
      flashRows();
      var inp = $('[data-fl-text="0"]', el); inp.focus(); inp.select();
    });
    $('#alNew').addEventListener('click', function () { editAlert(null); });
    $all('[data-al-edit]', el).forEach(function (b) { b.addEventListener('click', function () { editAlert(b.getAttribute('data-al-edit')); }); });
  }

  function alertStyle(level) {
    var lv = D.ALERT_LEVELS[level] || D.ALERT_LEVELS.jaune;
    return 'background:' + lv.bg + ';color:' + lv.color + ';border:1px solid ' + lv.border;
  }

  function editAlert(id) {
    var isNew = !id;
    var a = isNew ? { id: D.uid('al'), level: 'jaune', title: '', zones: '', message: '', from: D.todayIso(), to: D.todayIso(), active: true }
      : S.alerts.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var body = '<div class="form-grid">' +
      '<div class="field full"><span style="font-weight:600;font-size:13px">Niveau</span><div class="level-pick" role="radiogroup" aria-label="Niveau de vigilance">' +
      Object.keys(D.ALERT_LEVELS).map(function (k) {
        return '<label style="' + alertStyle(k) + '"><input type="radio" name="aLevel" value="' + k + '"' + (a.level === k ? ' checked' : '') + '> ' + D.ALERT_LEVELS[k].label + '</label>';
      }).join('') + '</div></div>' +
      '<div class="field full"><label for="aTitle">Phénomène</label><input class="input" id="aTitle" value="' + esc(a.title) + '" placeholder="Fortes pluies, orages, vents violents…"></div>' +
      '<div class="field full"><label for="aZones">Zones concernées</label><input class="input" id="aZones" value="' + esc(a.zones) + '"></div>' +
      '<div class="field full"><label for="aMsg">Consignes</label><textarea class="textarea" id="aMsg">' + esc(a.message) + '</textarea></div>' +
      '<div class="field"><label for="aFrom">Début</label><input class="input" type="date" id="aFrom" value="' + esc(a.from) + '"></div>' +
      '<div class="field"><label for="aTo">Fin</label><input class="input" type="date" id="aTo" value="' + esc(a.to) + '"></div>' +
      '<div class="field full"><label class="check"><input type="checkbox" id="aActive"' + (a.active ? ' checked' : '') + '> Afficher sur le site pendant la période</label></div>' +
      '<div class="field full"><span style="font-weight:600;font-size:13px">Aperçu sur le site</span><div class="alert-preview" id="aPrev"></div></div></div>';
    var foot = (isNew ? '' : '<button class="btn btn-danger" id="aDel"><i class="ph-bold ph-trash"></i> Supprimer</button>') +
      '<div class="spacer"></div><button class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-primary" id="aSave"><i class="ph-bold ph-floppy-disk"></i> Enregistrer</button>';
    var dr = openDrawer(isNew ? 'Nouvelle alerte de vigilance' : 'Modifier l\'alerte', body, foot);
    function prev() {
      var lv = ($('input[name="aLevel"]:checked', dr) || {}).value || 'jaune';
      var p = $('#aPrev', dr);
      p.setAttribute('style', alertStyle(lv));
      p.innerHTML = '<i class="ph-bold ph-warning"></i><strong>' + esc(D.ALERT_LEVELS[lv].label) + ' — ' + esc($('#aTitle', dr).value || 'Phénomène') + '</strong>' +
        '<span style="font-weight:500">' + esc($('#aZones', dr).value) + ($('#aTo', dr).value ? ' · jusqu\'au ' + esc(D.isoToFr($('#aTo', dr).value)) : '') + '</span>';
    }
    $all('input, textarea', dr).forEach(function (x) { x.addEventListener('input', prev); x.addEventListener('change', prev); });
    prev();
    $('#aSave', dr).addEventListener('click', function () {
      var t = $('#aTitle', dr).value.trim();
      if (!t) { toast('Indiquez le phénomène.', true); return; }
      if ($('#aFrom', dr).value && $('#aTo', dr).value && $('#aTo', dr).value < $('#aFrom', dr).value) { toast('La date de fin précède la date de début.', true); return; }
      a.level = $('input[name="aLevel"]:checked', dr).value;
      a.title = t;
      a.zones = $('#aZones', dr).value.trim();
      a.message = $('#aMsg', dr).value.trim();
      a.from = $('#aFrom', dr).value;
      a.to = $('#aTo', dr).value;
      a.active = $('#aActive', dr).checked;
      if (isNew) S.alerts.unshift(a);
      if (!commit((isNew ? 'Création' : 'Modification') + ' de l\'alerte « ' + a.title + ' » (' + D.ALERT_LEVELS[a.level].label + ')')) return;
      toast('Alerte enregistrée');
      closeDrawer();
      route();
    });
    var del = $('#aDel', dr);
    if (del) del.addEventListener('click', function () {
      if (!confirmAction('Supprimer cette alerte ?')) return;
      S.alerts.splice(S.alerts.indexOf(a), 1);
      commit('Suppression de l\'alerte « ' + a.title + ' »');
      closeDrawer();
      route();
    });
  }

  /* ======================================================================
     COMITÉ DE DIRECTION
     ====================================================================== */
  function viewCodir(el) {
    var list = S.codir.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    el.innerHTML =
      '<div class="toolbar"><p class="muted" style="margin:0">Fiches affichées sur la page « Comité de direction ». Les nouvelles photos se trouvent dans la galerie de chaque fiche.</p>' +
      '<div class="spacer"></div><a class="btn btn-secondary" href="../comite-direction.html" target="_blank" rel="noopener"><i class="ph-bold ph-arrow-square-out"></i> Page publique</a>' +
      '<button class="btn btn-primary" id="cdNew"><i class="ph-bold ph-user-plus"></i> Ajouter un membre</button></div>' +
      '<section class="card"><div class="table-wrap"><table><thead><tr><th></th><th>Membre</th><th class="hide-sm">Sigle</th><th class="hide-sm">Groupe</th><th>Affiché</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      list.map(function (c) {
        return '<tr><td><img class="thumb-round" src="' + esc(asset(c.photo)) + '" alt="" loading="lazy"></td>' +
          '<td class="cell-title">' + esc(c.name) + '<small>' + esc(c.title) + '</small></td>' +
          '<td class="hide-sm"><span class="tag">' + esc(c.acronym) + '</span></td><td class="hide-sm">' + esc(CODIR_GROUPS[c.group] || c.group) + '</td>' +
          '<td>' + (c.active ? '<span class="pill st-publie">Oui</span>' : '<span class="pill st-off">Masqué</span>') + '</td>' +
          '<td><div class="actions"><button class="btn btn-ghost btn-icon" data-edit="' + esc(c.acronym) + '" aria-label="Modifier la fiche de ' + esc(c.name) + '"><i class="ph-bold ph-pencil-simple"></i></button></div></td></tr>';
      }).join('') + '</tbody></table></div></section>';
    $all('[data-edit]', el).forEach(function (b) { b.addEventListener('click', function () { editCodir(b.getAttribute('data-edit')); }); });
    $('#cdNew').addEventListener('click', function () { editCodir(null); });
  }

  function editCodir(acr) {
    var isNew = !acr;
    var c = isNew ? { acronym: '', group: 'directions', dept: '', name: '', title: '', desc: '', pole: '', photo: CODIR_PHOTOS[CODIR_PHOTOS.length - 10], active: true, order: S.codir.length + 1 }
      : S.codir.filter(function (x) { return x.acronym === acr; })[0];
    if (!c) return;
    var body = '<div class="form-grid">' +
      '<div class="field full"><label>Photo</label>' + imagePickerHtml('cPhoto', c.photo, CODIR_PHOTOS, true) + '</div>' +
      '<div class="field"><label for="cName">Nom complet</label><input class="input" id="cName" value="' + esc(c.name) + '"></div>' +
      '<div class="field"><label for="cAcr">Sigle de la direction</label><input class="input" id="cAcr" value="' + esc(c.acronym) + '"' + (isNew ? '' : ' readonly aria-describedby="cAcrHint"') + '>' +
      (isNew ? '' : '<span class="hint" id="cAcrHint">Identifiant de la fiche, non modifiable.</span>') + '</div>' +
      '<div class="field full"><label for="cTitle">Fonction</label><input class="input" id="cTitle" value="' + esc(c.title) + '"></div>' +
      '<div class="field"><label for="cGroup">Groupe</label><select class="select" id="cGroup">' +
      Object.keys(CODIR_GROUPS).map(function (k) { return '<option value="' + k + '"' + (c.group === k ? ' selected' : '') + '>' + CODIR_GROUPS[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="cDept">Libellé du badge</label><input class="input" id="cDept" value="' + esc(c.dept) + '"></div>' +
      '<div class="field full"><label for="cDesc">Description des missions</label><textarea class="textarea" id="cDesc">' + esc(c.desc) + '</textarea></div>' +
      '<div class="field"><label for="cPole">Pôle</label><input class="input" id="cPole" value="' + esc(c.pole) + '"></div>' +
      '<div class="field"><label for="cOrder">Ordre d\'affichage</label><input class="input" type="number" min="1" id="cOrder" value="' + esc(c.order) + '"></div>' +
      '<div class="field full"><label class="check"><input type="checkbox" id="cActive"' + (c.active ? ' checked' : '') + '> Afficher cette fiche sur le site</label></div></div>';
    var foot = '<div class="spacer"></div><button class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-primary" id="cSave"><i class="ph-bold ph-floppy-disk"></i> Enregistrer</button>';
    var dr = openDrawer(isNew ? 'Ajouter un membre du CODIR' : 'Fiche de ' + c.name, body, foot);
    bindImagePicker(dr, 'cPhoto', 700);
    $('#cSave', dr).addEventListener('click', function () {
      var name = $('#cName', dr).value.trim();
      var acrV = $('#cAcr', dr).value.trim().toUpperCase();
      if (!name || !acrV) { toast('Le nom et le sigle sont obligatoires.', true); return; }
      if (isNew && S.codir.some(function (x) { return x.acronym === acrV; })) { toast('Ce sigle existe déjà.', true); return; }
      c.name = name;
      c.acronym = acrV;
      c.title = $('#cTitle', dr).value.trim();
      c.group = $('#cGroup', dr).value;
      c.dept = $('#cDept', dr).value.trim() || CODIR_GROUPS[c.group];
      c.desc = $('#cDesc', dr).value.trim();
      c.pole = $('#cPole', dr).value.trim();
      c.order = parseInt($('#cOrder', dr).value, 10) || c.order;
      c.photo = $('#cPhotoValue', dr).value;
      c.active = $('#cActive', dr).checked;
      if (isNew) S.codir.push(c);
      if (!commit((isNew ? 'Ajout' : 'Modification') + ' de la fiche CODIR ' + c.acronym)) return;
      toast('Fiche enregistrée');
      closeDrawer();
      route();
    });
  }

  /* ======================================================================
     UTILISATEURS & RÔLES
     ====================================================================== */
  var PERM_LABELS = {
    publish: 'Publier et dépublier les articles',
    documents: 'Gérer les documents PDF',
    alerts: 'Gérer les alertes et le bandeau flash',
    codir: 'Gérer le comité de direction',
    delete: 'Supprimer des contenus',
    users: 'Gérer les comptes',
    settings: 'Exporter, importer, réinitialiser'
  };

  function viewUsers(el) {
    el.innerHTML =
      '<div class="toolbar"><div class="spacer"></div><button class="btn btn-primary" id="uNew"><i class="ph-bold ph-user-plus"></i> Nouveau compte</button></div>' +
      '<section class="card" style="margin-bottom:16px"><div class="table-wrap"><table><thead><tr><th>Utilisateur</th><th>Rôle</th><th class="hide-sm">Direction</th><th class="hide-sm">Dernière connexion</th><th>État</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      S.users.map(function (u) {
        return '<tr><td class="cell-title"><div class="row"><span class="avatar">' + esc(initials(u.name)) + '</span><div>' + esc(u.name) + '<small>' + esc(u.email) + '</small></div></div></td>' +
          '<td>' + esc(D.ROLES[u.role].label) + '</td><td class="hide-sm">' + esc(u.direction) + '</td>' +
          '<td class="hide-sm">' + (u.lastLogin ? esc(fmtDateTime(u.lastLogin)) : '<span class="muted">Jamais</span>') + '</td>' +
          '<td>' + (u.active ? '<span class="pill st-publie">Actif</span>' : '<span class="pill st-off">Désactivé</span>') + '</td>' +
          '<td><div class="actions"><button class="btn btn-ghost btn-icon" data-edit="' + esc(u.id) + '" aria-label="Modifier le compte de ' + esc(u.name) + '"><i class="ph-bold ph-pencil-simple"></i></button></div></td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section class="card"><div class="card-head"><h2>Droits par rôle</h2><span class="small muted">Tous les rôles peuvent rédiger des articles</span></div><div class="table-wrap"><table><thead><tr><th>Droit</th>' +
      Object.keys(D.ROLES).map(function (r) { return '<th style="text-align:center">' + esc(D.ROLES[r].label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(PERM_LABELS).map(function (p) {
        return '<tr><td>' + esc(PERM_LABELS[p]) + '</td>' + Object.keys(D.ROLES).map(function (r) {
          var ok = D.ROLES[r].can.indexOf(p) >= 0;
          return '<td style="text-align:center">' + (ok ? '<i class="ph-bold ph-check" style="color:var(--green)" aria-label="Oui"></i>' : '<i class="ph-bold ph-minus" style="color:var(--text-light)" aria-label="Non"></i>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></section>';
    $all('[data-edit]', el).forEach(function (b) { b.addEventListener('click', function () { editUser(b.getAttribute('data-edit')); }); });
    $('#uNew').addEventListener('click', function () { editUser(null); });
  }

  function editUser(id) {
    var isNew = !id;
    var u = isNew ? { id: D.uid('u'), name: '', email: '', role: 'redacteur', direction: '', active: true, lastLogin: '' }
      : S.users.filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    var self = u.id === me.id;
    var body = '<div class="form-grid">' +
      '<div class="field"><label for="uName">Nom</label><input class="input" id="uName" value="' + esc(u.name) + '"></div>' +
      '<div class="field"><label for="uEmail">E-mail</label><input class="input" type="email" id="uEmail" value="' + esc(u.email) + '"></div>' +
      '<div class="field"><label for="uRole">Rôle</label><select class="select" id="uRole"' + (self ? ' disabled' : '') + '>' +
      Object.keys(D.ROLES).map(function (r) { return '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>' + D.ROLES[r].label + '</option>'; }).join('') + '</select>' +
      (self ? '<span class="hint">Vous ne pouvez pas changer votre propre rôle.</span>' : '') + '</div>' +
      '<div class="field"><label for="uDir">Direction</label><input class="input" id="uDir" value="' + esc(u.direction) + '"></div>' +
      '<div class="field full"><label class="check"><input type="checkbox" id="uActive"' + (u.active ? ' checked' : '') + (self ? ' disabled' : '') + '> Compte actif</label></div>' +
      '<div class="field full"><p class="syntax-help" style="margin:0">Dans la démo, tous les comptes utilisent le mot de passe <code>demo</code>. En production, chaque utilisateur définira son mot de passe par un lien envoyé par e-mail.</p></div></div>';
    var foot = '<div class="spacer"></div><button class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-primary" id="uSave"><i class="ph-bold ph-floppy-disk"></i> Enregistrer</button>';
    var dr = openDrawer(isNew ? 'Nouveau compte' : 'Compte de ' + u.name, body, foot);
    $('#uSave', dr).addEventListener('click', function () {
      var name = $('#uName', dr).value.trim();
      var email = $('#uEmail', dr).value.trim().toLowerCase();
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Nom et e-mail valide obligatoires.', true); return; }
      if (S.users.some(function (x) { return x.email.toLowerCase() === email && x.id !== u.id; })) { toast('Cet e-mail est déjà utilisé.', true); return; }
      u.name = name;
      u.email = email;
      if (!self) { u.role = $('#uRole', dr).value; u.active = $('#uActive', dr).checked; }
      u.direction = $('#uDir', dr).value.trim();
      if (isNew) S.users.push(u);
      if (!commit((isNew ? 'Création' : 'Modification') + ' du compte ' + u.email + ' (' + D.ROLES[u.role].label + ')')) return;
      toast('Compte enregistré');
      closeDrawer();
      route();
    });
  }

  /* ======================================================================
     JOURNAL
     ====================================================================== */
  function viewJournal(el) {
    el.innerHTML = '<div class="toolbar"><div class="search"><i class="ph-bold ph-magnifying-glass" aria-hidden="true"></i><input class="input" type="search" id="jQ" placeholder="Filtrer le journal" aria-label="Filtrer le journal"></div>' +
      '<div class="spacer"></div><button class="btn btn-secondary" id="jCsv"><i class="ph-bold ph-download-simple"></i> Exporter en CSV</button></div>' +
      '<section class="card"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th></tr></thead><tbody id="jRows"></tbody></table></div></section>';
    function rows() {
      var q = $('#jQ').value.toLowerCase();
      var list = S.log.filter(function (l) { return !q || (l.user + ' ' + l.action).toLowerCase().indexOf(q) >= 0; });
      $('#jRows').innerHTML = list.map(function (l) {
        return '<tr><td style="white-space:nowrap">' + esc(fmtDateTime(l.at)) + '</td><td>' + esc(l.user) + '</td><td>' + esc(l.action) + '</td></tr>';
      }).join('') || '<tr><td colspan="3"><div class="empty">Aucune entrée.</div></td></tr>';
    }
    $('#jQ').addEventListener('input', rows);
    $('#jCsv').addEventListener('click', function () {
      var csv = 'date;utilisateur;action\n' + S.log.map(function (l) {
        return [l.at, l.user, l.action].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';');
      }).join('\n');
      download('journal-sodexam-demo.csv', '\ufeff' + csv, 'text/csv');
    });
    rows();
  }

  /* ======================================================================
     PARAMÈTRES & DONNÉES
     ====================================================================== */
  var DJANGO_MODELS = [
    ['contenus.Article', 'titre, slug, categorie (FK), chapo, corps (texte riche), image, date_publication, auteur (FK User), statut, a_la_une, commentaire_relecture, vues', 'articles'],
    ['contenus.Categorie', 'libelle, slug, couleur_badge', 'catégories d\'articles'],
    ['documents.Document', 'titre, reference, domaine, type, fichier (FileField PDF), pages, taille, date, description, statut, telechargements', 'documents'],
    ['alertes.AlerteVigilance', 'niveau (jaune/orange/rouge), phenomene, zones, consignes, debut, fin, active', 'alertes'],
    ['alertes.MessageFlash', 'texte, actif, ordre', 'bandeau flash'],
    ['organisation.MembreCodir', 'nom, sigle, fonction, groupe, badge, description, pole, photo, ordre, actif', 'CODIR'],
    ['auth.User + Group', 'groupes « Administrateur », « Validateur », « Rédacteur » avec permissions Django', 'comptes et rôles'],
    ['journal.Evenement', 'date, utilisateur (FK), action, objet (GenericForeignKey)', 'journal d\'activité']
  ];

  function viewSettings(el) {
    var used = D.storageUsage();
    var pct = Math.min(100, Math.round(used / (5 * 1024 * 1024) * 100));
    el.innerHTML =
      '<div class="grid grid-2" style="align-items:start;margin-bottom:16px">' +
      '<section class="card"><div class="card-head"><h2>Données de la démo</h2></div><div class="card-pad stack">' +
      '<div><div class="row" style="justify-content:space-between"><strong>Stockage du navigateur utilisé</strong><span class="muted">' + fmtSize(used) + ' sur ~5 Mo</span></div>' +
      '<div class="hbar-track" style="margin-top:8px"><div class="hbar-fill" style="width:' + pct + '%;' + (pct > 80 ? 'background:var(--red)' : '') + '"></div></div></div>' +
      '<div class="row"><button class="btn btn-secondary" id="sExport"><i class="ph-bold ph-download-simple"></i> Exporter (JSON)</button>' +
      '<label class="btn btn-secondary" style="cursor:pointer"><i class="ph-bold ph-upload-simple"></i> Importer<input type="file" accept="application/json" id="sImport" class="sr-only"></label></div>' +
      '<p class="small muted" style="margin:0">L\'export permet de rejouer la même démo sur un autre poste avant une présentation. Les fichiers téléversés ne sont pas inclus.</p>' +
      '<hr style="border:0;border-top:1px solid var(--border);margin:4px 0">' +
      '<div><strong>Réinitialiser la démo</strong><p class="small muted" style="margin:4px 0 10px">Efface toutes les modifications et revient au contenu actuel du site.</p>' +
      '<button class="btn btn-danger" id="sReset"><i class="ph-bold ph-arrow-counter-clockwise"></i> Réinitialiser</button></div></div></section>' +

      '<section class="card"><div class="card-head"><h2>Préparer la migration vers Django</h2></div><div class="card-pad stack">' +
      '<p style="margin:0">Exporte les contenus au format <em>fixtures</em> Django (<code>loaddata</code>) pour préremplir le back-office de production.</p>' +
      '<div class="row"><button class="btn btn-primary" id="sFixtures"><i class="ph-bold ph-file-code"></i> Exporter les fixtures Django</button></div>' +
      '<p class="small muted" style="margin:0">Commande côté serveur OVH : <code>python manage.py loaddata sodexam-fixtures.json</code></p></div></section></div>' +

      '<section class="card"><div class="card-head"><h2>Modèles de données prévus pour le back-office Django</h2><span class="small muted">Chaque écran de cette maquette correspond à un modèle</span></div>' +
      '<div class="table-wrap"><table class="spec-table"><thead><tr><th>Modèle</th><th>Champs</th><th class="hide-sm">Écran de la maquette</th></tr></thead><tbody>' +
      DJANGO_MODELS.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td><code>' + esc(m[1]) + '</code></td><td class="hide-sm">' + esc(m[2]) + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>';

    $('#sExport').addEventListener('click', function () {
      download('sodexam-demo-' + D.todayIso() + '.json', JSON.stringify(S, null, 2), 'application/json');
      D.log(me.name, 'Export JSON des données de démo'); D.save();
    });
    $('#sImport').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        var data = JSON.parse(txt);
        if (!data || !Array.isArray(data.articles) || !Array.isArray(data.users)) throw new Error('format');
        if (!confirmAction('Remplacer toutes les données de la démo par celles du fichier ?')) return;
        Object.keys(S).forEach(function (k) { delete S[k]; });
        Object.assign(S, data);
        var still = S.users.filter(function (u) { return u.id === me.id; })[0];
        if (still) me = still; else { sessionStorage.removeItem(SESSION); location.reload(); return; }
        commit('Import de données JSON');
        toast('Données importées');
        route();
      }).catch(function () { toast('Fichier JSON invalide.', true); });
    });
    $('#sReset').addEventListener('click', function () {
      if (!confirmAction('Réinitialiser la démo ? Toutes les modifications seront perdues.')) return;
      S = D.reset();
      sessionStorage.removeItem(SESSION);
      location.hash = '';
      location.reload();
    });
    $('#sFixtures').addEventListener('click', function () {
      download('sodexam-fixtures.json', JSON.stringify(buildFixtures(), null, 2), 'application/json');
      D.log(me.name, 'Export des fixtures Django'); D.save();
    });
  }

  function buildFixtures() {
    var out = [];
    var catPk = {};
    Object.keys(D.ARTICLE_CATEGORIES).forEach(function (k, i) {
      catPk[k] = i + 1;
      out.push({ model: 'contenus.categorie', pk: i + 1, fields: { libelle: D.ARTICLE_CATEGORIES[k].label, slug: k } });
    });
    S.articles.forEach(function (a, i) {
      out.push({ model: 'contenus.article', pk: i + 1, fields: {
        titre: a.title, categorie: catPk[a.category] || null, chapo: a.lead || '', corps: a.body || '',
        image: /^demofile:/.test(a.image || '') ? '' : (a.image || ''), date_publication: a.date, auteur_libelle: a.author,
        statut: a.status, a_la_une: !!a.featured, ancienne_page: a.source === 'statique' ? a.href : ''
      } });
    });
    S.documents.forEach(function (d, i) {
      out.push({ model: 'documents.document', pk: i + 1, fields: {
        titre: d.title, reference: d.ref, domaine: d.domain, type: d.type, fichier: /^demofile:/.test(d.file) ? '' : d.file,
        pages: d.pages, taille: d.size, date: d.dateIso, description: d.desc, statut: d.status
      } });
    });
    S.alerts.forEach(function (a, i) {
      out.push({ model: 'alertes.alertevigilance', pk: i + 1, fields: { niveau: a.level, phenomene: a.title, zones: a.zones, consignes: a.message, debut: a.from, fin: a.to, active: a.active } });
    });
    S.flash.forEach(function (f, i) {
      out.push({ model: 'alertes.messageflash', pk: i + 1, fields: { texte: f.text, actif: f.active, ordre: i + 1 } });
    });
    S.codir.forEach(function (c, i) {
      out.push({ model: 'organisation.membrecodir', pk: i + 1, fields: {
        nom: c.name, sigle: c.acronym, fonction: c.title, groupe: c.group, badge: c.dept, description: c.desc, pole: c.pole,
        photo: /^demofile:/.test(c.photo) ? '' : c.photo, ordre: c.order, actif: c.active
      } });
    });
    return out;
  }

  function download(name, content, type) {
    var url = URL.createObjectURL(new Blob([content], { type: type }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ======================================================================
     DÉMARRAGE
     ====================================================================== */
  var sid = sessionStorage.getItem(SESSION);
  me = sid ? S.users.filter(function (u) { return u.id === sid && u.active; })[0] || null : null;
  if (me) startApp(); else renderLogin();
})();

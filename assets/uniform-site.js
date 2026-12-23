/* ==========================================================================
   SODEXAM — SCRIPT UNIFORME (NAVIGATION, MOBILE DRAWER & ACTIVE STATE)
   ========================================================================== */
(function () {
  function initUniformNav() {
    var burger = document.getElementById('burgerToggle');
    var drawer = document.getElementById('mobileDrawer');
    var closeBtn = document.getElementById('drawerClose');
    var backdrop = document.getElementById('mobileDrawerBackdrop');

    function openDrawer() {
      if (!drawer) return;
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      if (backdrop) backdrop.classList.add('open');
      if (burger) burger.setAttribute('aria-expanded', 'true');
      document.body.classList.add('drawer-open');
    }

    function closeDrawer() {
      if (!drawer) return;
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      if (backdrop) backdrop.classList.remove('open');
      if (burger) burger.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('drawer-open');
    }

    if (burger) {
      burger.setAttribute('aria-expanded', 'false');
      burger.addEventListener('click', function (e) {
        e.preventDefault();
        if (drawer && drawer.classList.contains('open')) {
          closeDrawer();
        } else {
          openDrawer();
        }
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        closeDrawer();
      });
    }
    if (backdrop) {
      backdrop.addEventListener('click', closeDrawer);
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });

    if (drawer) {
      drawer.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', closeDrawer);
      });
    }

    // Highlight active nav item based on current page filename
    var path = (window.location.pathname || '').split('/').pop() || 'index.html';
    if (path === '' || path === 'Maquette_site_internet.html') path = 'index.html';
    if (path === 'cerma.html') path = 'presentation-cerma.html';
    if (path === 'meteorologie.html') path = 'meteo.html';
    if (/^article-\d+\.html$/i.test(path)) path = 'actualites.html';

    var parentMap = {
      'index.html': 'index.html',
      'presentation.html': 'presentation.html',
      'video-presentation.html': 'presentation.html',
      'mot-du-dg.html': 'presentation.html',
      'gouvernance.html': 'presentation.html',
      'comite-direction.html': 'presentation.html',
      'navigation-aeroports.html': 'navigation-aeroports.html',
      'meteo.html': 'meteo.html',
      'nos-stations.html': 'meteo.html',
      'documentation.html': 'meteo.html',
      'presentation-cerma.html': 'presentation-cerma.html',
      'prestations-cerma.html': 'presentation-cerma.html',
      'actualites.html': 'actualites.html',
      'magazine-aerien.html': 'actualites.html',
      'contact.html': 'contact.html'
    };

    var activeParentHref = parentMap[path] || 'index.html';

    document.querySelectorAll('.main-nav .nav-link').forEach(function (el) {
      el.classList.remove('active');
      if (el.getAttribute('href') === activeParentHref) {
        el.classList.add('active');
      }
    });

    document.querySelectorAll('.main-nav .dropdown-panel a').forEach(function (el) {
      el.classList.remove('active-item');
      if (el.getAttribute('href') === path) {
        el.classList.add('active-item');
      }
    });

    document.querySelectorAll('#mobileDrawer .drawer-links a').forEach(function (el) {
      el.classList.remove('active');
      if (el.getAttribute('href') === path) {
        el.classList.add('active');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUniformNav);
  } else {
    initUniformNav();
  }

  // Bandeau flash : bouton pause / lecture (contenu en mouvement > 5 s)
  function initFlashToggle() {
    var bar = document.querySelector('.flash-bar');
    if (!bar || bar.querySelector('.flash-toggle')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'flash-toggle';
    btn.setAttribute('aria-label', 'Mettre en pause le défilement des informations');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<i class="ph-bold ph-pause" aria-hidden="true"></i>';
    btn.addEventListener('click', function () {
      var paused = bar.classList.toggle('is-paused');
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      btn.setAttribute('aria-label', paused ? 'Reprendre le défilement des informations' : 'Mettre en pause le défilement des informations');
      btn.innerHTML = paused ? '<i class="ph-bold ph-play" aria-hidden="true"></i>' : '<i class="ph-bold ph-pause" aria-hidden="true"></i>';
    });
    bar.appendChild(btn);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFlashToggle);
  } else {
    initFlashToggle();
  }
})();

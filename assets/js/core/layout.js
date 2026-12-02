/* Public site chrome (header, mobile menu, footer) and page bootstrap. */
(function () {
  'use strict';
  window.EF = window.EF || {};
  const { escapeHtml: e, qs, qsa } = EF.utils;
  const ui = EF.ui;

  const NAV = [
    { id: 'home', label: 'Home', href: 'index.html', icon: 'house' },
    { id: 'players', label: 'Player List', href: 'players.html', icon: 'users' },
    { id: 'fixtures', label: 'Fixtures', href: 'fixtures.html', icon: 'calendar-days' },
    { id: 'standings', label: 'Point Table', href: 'standings.html', icon: 'trophy' },
    { id: 'news', label: 'News', href: 'news.html', icon: 'newspaper' },
    { id: 'profile', label: 'My Profile', href: 'profile.html', icon: 'circle-user-round' },
    { id: 'rules', label: 'Rules', href: 'rules.html', icon: 'book-open' },
  ];

  const siteName = () => (window.EF_CONFIG && window.EF_CONFIG.SITE_NAME) || 'Game Board';

  function headerHtml(page) {
    const links = NAV.filter((n) => n.id !== 'profile').map((n) => `
      <a href="${n.href}" class="nav-link ${n.id === page ? 'is-active' : ''}" ${n.id === page ? 'aria-current="page"' : ''}>${e(n.label)}</a>`).join('');
    const mobileLinks = NAV.map((n) => `
      <a href="${n.href}" class="mobile-link ${n.id === page ? 'is-active' : ''}" ${n.id === page ? 'aria-current="page"' : ''}>${e(n.label)}</a>`).join('');

    return `
      <header class="site-header" data-site-header>
        <div class="container-ef !max-w-[1400px] flex items-center justify-between gap-3 h-14 lg:h-16">
          <a href="index.html" class="flex items-center gap-2.5 min-w-0 shrink-0" aria-label="${e(siteName())} home">
            ${ui.logo(34)}
            <span class="min-w-0 leading-none">
              <span class="block font-display font-black italic text-[20px] sm:text-[22px] uppercase text-neon truncate max-w-[52vw] sm:max-w-[240px]">${e(siteName())}</span>
              <span class="block text-[9px] font-semibold uppercase tracking-[.28em] text-white mt-0.5 truncate" data-brand-season>Tournament Hub</span>
            </span>
          </a>
          <nav class="site-nav hidden lg:flex items-center gap-0.5" aria-label="Primary">${links}</nav>
          <div class="site-actions flex items-center gap-1.5 shrink-0">
            <button type="button" class="btn btn-primary btn-sm hidden sm:inline-flex" data-action="join" aria-label="Join Tournament">${ui.icon('trophy', '')}<span class="lg:hidden xl:inline">Join Tournament</span><span class="hidden lg:inline xl:hidden">Join</span></button>
            <a href="profile.html" class="btn ${page === 'profile' ? 'btn-primary' : 'btn-outline'} btn-sm hidden sm:inline-flex" aria-label="My Profile" ${page === 'profile' ? 'aria-current="page"' : ''}>${ui.icon('user-round', '')}<span class="lg:hidden xl:inline">My Profile</span></a>
            <a href="controlleradmin/index.html" class="btn btn-outline btn-sm hidden lg:inline-flex" aria-label="Admin Login" title="Admin Login">${ui.icon('lock', '')}<span class="hidden xl:inline">Admin</span></a>
            <button type="button" class="icon-btn lg:hidden" data-menu-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="Open menu">${ui.icon('menu', '')}</button>
          </div>
        </div>
        <div id="mobile-nav" class="mobile-nav lg:hidden" hidden>
          <nav class="container-ef py-4 grid gap-1" aria-label="Mobile">
            ${mobileLinks}
            <div class="grid grid-cols-2 gap-2 mt-3">
              <button type="button" class="btn btn-primary" data-action="join">${ui.icon('trophy', '')}Join</button>
              <a href="controlleradmin/index.html" class="btn btn-outline">${ui.icon('lock', '')}Admin</a>
            </div>
          </nav>
        </div>
      </header>`;
  }

  function footerHtml() {
    const year = new Date().getFullYear();
    return `
      <footer class="mt-24 border-t border-white/5 bg-black/20">
        <div class="container-ef py-12 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div class="flex items-center gap-3">${ui.logo(34)}<span class="font-display font-bold text-lg uppercase tracking-wider text-white">${e(siteName())}</span></div>
            <p class="text-sm text-muted mt-4 max-w-sm leading-relaxed" data-brand-description>Competitive eFootball tournaments with live fixtures, results and an automatic point table.</p>
          </div>
          <div>
            <p class="font-display font-bold uppercase tracking-[.18em] text-xs text-neon">Explore</p>
            <ul class="mt-4 grid gap-2.5 text-sm">
              ${NAV.map((n) => `<li><a class="text-soft hover:text-neon transition-colors" href="${n.href}">${e(n.label)}</a></li>`).join('')}
            </ul>
          </div>
          <div>
            <p class="font-display font-bold uppercase tracking-[.18em] text-xs text-neon">Compete</p>
            <p class="text-sm text-muted mt-4 leading-relaxed">Register your squad and take your place on the leaderboard.</p>
            <div class="flex flex-wrap gap-2.5 mt-4">
              <button type="button" class="btn btn-secondary btn-sm" data-action="join">${ui.icon('user-plus', '')}Join Now</button>
            </div>
          </div>
        </div>
        <div class="border-t border-white/5">
          <div class="container-ef py-5 flex flex-col lg:flex-row gap-2 lg:items-center justify-between text-xs text-subtle">
            <p>Copyright &copy; ${year} ${e(siteName())}. All rights reserved.</p>
            <p class="text-sm text-soft">Development by <a href="https://nipunmitra.netlify.app/" target="_blank" rel="noopener noreferrer" class="font-display font-extrabold italic text-neon text-base hover:underline underline-offset-4" title="Visit ThemeToptal">ThemeToptal</a></p>
            <p>Community tournament. Not affiliated with or endorsed by KONAMI.</p>
          </div>
        </div>
      </footer>`;
  }

  function bindHeader() {
    const header = qs('[data-site-header]');
    if (!header) return;
    const toggle = qs('[data-menu-toggle]', header);
    const menu = qs('#mobile-nav', header);

    const setOpen = (open) => {
      menu.hidden = !open;
      header.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.innerHTML = ui.icon(open ? 'x' : 'menu', '');
      ui.icons();
    };
    toggle.addEventListener('click', () => setOpen(menu.hidden));
    menu.addEventListener('click', (ev) => { if (ev.target.closest('a,button')) setOpen(false); });
    window.addEventListener('resize', () => { if (window.innerWidth >= 1024 && !menu.hidden) setOpen(false); });

    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function configNotice() {
    const setup = EF.backend === 'google_script'
      ? 'deploy google-apps-script/Code.gs as a web app, then add its /exec URL to APPS_SCRIPT_URL in assets/js/config.js.'
      : 'add your Supabase URL and anon key to assets/js/config.js, then run the SQL files in supabase/.';
    return `
      <div class="notice-bar" role="status">
        ${ui.icon('circle-alert', '')}
        <p><strong>Setup required:</strong> ${setup} See README.md.</p>
      </div>`;
  }

  const layout = {
    NAV,

    render() {
      const page = document.body.dataset.page || '';
      const headerSlot = qs('#site-header');
      const footerSlot = qs('#site-footer');
      if (headerSlot) headerSlot.outerHTML = (EF.isConfigured ? '' : configNotice()) + headerHtml(page);
      if (footerSlot) footerSlot.outerHTML = footerHtml();
      if (!qs('[data-msg-fab]')) {
        document.body.insertAdjacentHTML('beforeend', `
          <button type="button" class="msg-fab" data-action="message-admin" data-msg-fab aria-label="Message to admin" title="Message to admin">
            ${ui.icon('mail', '')}<span class="msg-fab__label">Message admin</span>
          </button>`);
      }
      bindHeader();
    },

    /** Update brand text everywhere once tournament data has loaded. */
    setTournament(t) {
      if (!t) return;
      qsa('[data-brand-season]').forEach((el) => { el.textContent = t.season || 'Tournament Hub'; });
      if (t.description) qsa('[data-brand-description]').forEach((el) => { el.textContent = t.description; });

      const label = document.body.dataset.pageTitle;
      document.title = label ? `${label} | ${t.name}` : t.name;

      // Join buttons reflect registration state.
      qsa('[data-action="join"]').forEach((btn) => {
        btn.classList.toggle('opacity-70', !t.registration_open);
        btn.title = t.registration_open ? '' : 'Registration is closed';
      });
    },
  };

  /** Floating "Message to admin" button: email, name, title + message, saved for the admin panel. */
  function openMessageAdmin() {
    const modal = ui.modal({
      title: 'Message to admin',
      size: 'md',
      body: `
        <form novalidate class="grid gap-4" data-msg-form>
          <p class="text-sm text-muted -mt-1">Questions, result problems or suggestions. Only the tournament admin can read this.</p>
          <div data-form-alert hidden></div>
          ${ui.field({ name: 'email', label: 'Your email', type: 'email', icon: 'mail', required: true, maxlength: 254, placeholder: 'you@example.com', hint: 'The admin replies to this address.' })}
          ${ui.field({ name: 'contact', label: 'Your name / eFootball username', icon: 'user-round', required: true, maxlength: 120, placeholder: 'So the admin knows who sent it' })}
          ${ui.field({ name: 'title', label: 'Title', icon: 'type', required: true, maxlength: 120, placeholder: 'e.g. Wrong score in Round 2' })}
          ${ui.field({ name: 'message', label: 'Message', as: 'textarea', rows: 5, required: true, maxlength: 2000, placeholder: 'Write your message…' })}
          <input type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">
          <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button type="button" class="btn btn-ghost" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary" data-submit>${ui.icon('send', '')}Send message</button>
          </div>
        </form>`,
    });
    const form = modal.body.querySelector('[data-msg-form]');
    ui.liveClear(form);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const values = ui.readForm(form);
      const r = EF.utils.rules;
      const errors = EF.utils.validate(values, {
        email: [r.required('Email address'), r.email(), r.maxLength('Email address', 254)],
        title: [r.required('Title'), r.length('Title', 2, 120)],
        message: [r.required('Message'), r.length('Message', 2, 2000)],
        contact: [r.required('Your name / eFootball username'), r.length('Your name / eFootball username', 2, 120)],
      });
      if (Object.keys(errors).length) { ui.showErrors(form, errors); return; }
      if (values.website) { modal.close(); return; } // bot trap
      const btn = form.querySelector('[data-submit]');
      ui.setLoading(btn, true, 'Sending');
      try {
        await EF.api.sendAdminMessage(values);
        modal.setBody(`
          <div class="text-center py-4">
            <div class="state__icon mx-auto !text-[#4ade80]">${ui.icon('mail-check')}</div>
            <h3 class="font-display text-2xl font-bold uppercase text-white mt-4">Message sent</h3>
            <p class="text-sm text-muted mt-2">Thanks! The admin will see it in the control panel.</p>
            <button type="button" class="btn btn-primary mt-6" data-close>Done</button>
          </div>`);
      } catch (err) {
        console.error(err);
        ui.setLoading(btn, false);
        ui.formAlert(form, EF.api.friendlyError(err));
      }
    });
  }

  document.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-action="message-admin"]')) openMessageAdmin();
  });

  /** Page bootstrap: render chrome, bind global actions, run the page module. */
  EF.boot = function (pageFn) {
    const start = async () => {
      layout.render();
      if (EF.registration) EF.registration.bind();
      ui.icons();
      try {
        await pageFn();
      } catch (err) {
        console.error(err);
        ui.toast(EF.api.friendlyError(err), 'error');
      }
      ui.icons();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  };

  EF.layout = layout;
})();

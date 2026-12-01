/* Home page: hero and registration, matches, results, top 4, players, championship, rules. */
EF.boot(async function homePage() {
  'use strict';
  const { qs, escapeHtml: e, formatDate, formatTime, relativeDay } = EF.utils;
  const ui = EF.ui;

  const el = {
    season: qs('#hero-season'),
    regChip: qs('#hero-reg-chip'),
    title: qs('#hero-title'),
    desc: qs('#hero-desc'),
    countdown: qs('#hero-countdown'),
    join: qs('#hero-join'),
    meta: qs('#hero-meta'),
    joinPanel: qs('#home-join-panel'),
    slots: qs('#home-slots'),
    announcements: qs('#home-announcements'),
    upcoming: qs('#home-upcoming'),
    results: qs('#home-results'),
    table: qs('#home-table'),
    players: qs('#home-players'),
    playersTotal: qs('#players-total'),
    champ: qs('#champ-name'),
    ticker: qs('#home-ticker'),
    tickerWrap: qs('[data-ticker]'),
    banners: qs('#home-banners'),
    bannersWrap: qs('#home-banners-wrap'),
  };
  let shownBanners = [];

  const rowsSkeleton = (n) => Array.from({ length: n }, () => '<div class="skeleton h-[132px] rounded-2xl"></div>').join('');
  const panelEmpty = (icon, title, message) => `<div class="py-2">${ui.state.empty({ icon, title, message })}</div>`;
  let countdownInterval = null;
  let playersInterval = null;
  let playersResetTimeout = null;
  let playersAdvance = null;
  let playersBack = null;
  let playersNext = null;
  let playersCanRotate = false;
  let playersHovered = false;
  let playersFocused = false;
  let playersVisibleCount = 0;
  let latestPlayers = [];

  function renderCountdown(startDate) {
    if (countdownInterval) window.clearInterval(countdownInterval);
    countdownInterval = null;

    const target = EF.utils.parseEventDate(startDate);
    if (!target || Number.isNaN(target.getTime())) {
      el.countdown.hidden = true;
      el.countdown.innerHTML = '';
      return;
    }

    el.countdown.hidden = false;
    const update = () => {
      const remaining = target.getTime() - Date.now();
      if (remaining <= 0) {
        el.countdown.innerHTML = '<p role="status" class="font-display text-xl sm:text-2xl font-extrabold italic text-neon">Tournament has started</p>';
        if (countdownInterval) window.clearInterval(countdownInterval);
        countdownInterval = null;
        return;
      }

      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      const units = [['Days', days], ['Hours', hours], ['Minutes', minutes], ['Seconds', seconds]];
      el.countdown.innerHTML = `
        <p class="text-xs font-bold uppercase tracking-[.22em] text-neon mb-2">Tournament starts in</p>
        <div class="flex flex-wrap gap-2 sm:gap-3" role="timer" aria-label="Time until tournament starts">
          ${units.map(([label, value]) => `
            <div class="min-w-[66px] rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-center">
              <span class="block font-display text-2xl sm:text-3xl font-black tabular-nums text-white">${String(value).padStart(2, '0')}</span>
              <span class="block text-[10px] font-bold uppercase tracking-wider text-soft">${label}</span>
            </div>`).join('')}
        </div>`;
    };

    update();
    if (target.getTime() > Date.now()) countdownInterval = window.setInterval(update, 1000);
  }

  function initHeroVideo() {
    const hero = qs('[data-hero]');
    const video = qs('[data-hero-video]', hero);
    const toggle = qs('[data-hero-video-toggle]', hero);
    const source = window.EF_CONFIG && window.EF_CONFIG.HERO_VIDEO;
    if (!hero || !video || !toggle || !source) return;

    // Skip the heavy video for data-saver / slow connections and reduced motion: the poster stays.
    const conn = navigator.connection;
    if ((conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')))
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Start downloading only after the page has finished loading, so the video never
    // competes with the CSS, scripts and data the page needs first.
    const start = () => {
      const run = () => startVideo(hero, video, toggle, source);
      if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2000 });
      else window.setTimeout(run, 200);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  }

  function startVideo(hero, video, toggle, source) {
    video.preload = 'auto';
    video.src = source;

    const updateToggle = () => {
      const paused = video.paused;
      toggle.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
      toggle.innerHTML = ui.icon(paused ? 'play' : 'pause', '');
      ui.icons();
    };

    video.play().then(() => {
      hero.classList.add('has-video');
      toggle.hidden = false;
      updateToggle();
    }).catch((err) => {
      console.warn('Hero background video could not autoplay; showing the static fallback.', err);
    });

    toggle.addEventListener('click', () => {
      if (video.paused) {
        video.play().then(() => {
          hero.classList.add('has-video');
          updateToggle();
        }).catch((err) => {
          console.error('Hero background video could not start.', err);
        });
      } else {
        video.pause();
        updateToggle();
      }
    });
  }

  function showLoading() {
    el.upcoming.innerHTML = rowsSkeleton(3);
    el.results.innerHTML = rowsSkeleton(3);
    el.table.innerHTML = `<div class="grid gap-2.5">${Array.from({ length: 4 }, () => '<div class="skeleton h-[66px] rounded-2xl"></div>').join('')}</div>`;
    el.players.innerHTML = Array.from({ length: 4 }, () => '<div class="skeleton h-[300px] rounded-2xl"></div>').join('');
    el.announcements.innerHTML = rowsSkeleton(3);
  }

  async function loadAnnouncements() {
    try {
      const allPosts = await EF.api.getPublicNews();
      const posts = allPosts.slice(0, 3);
      el.announcements.innerHTML = posts.length ? posts.map((post) => `
        <article class="glass p-4 sm:p-5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="badge ${post.post_type === 'notice' ? 'badge--upcoming' : 'badge--neutral'}">${post.post_type === 'notice' ? 'Notice' : 'News'}</span>
            ${post.is_pinned ? `<span class="badge badge--approved">${ui.icon('pin', '')}Pinned</span>` : ''}
            <time class="text-xs text-muted">${e(EF.utils.formatDateTime(post.created_at))}</time>
          </div>
          <h3 class="font-display text-xl font-bold text-white mt-3">${e(post.title)}</h3>
          <p class="text-sm text-soft leading-relaxed whitespace-pre-line mt-2">${e(String(post.content).slice(0, 220))}${post.content.length > 220 ? '…' : ''}</p>
        </article>`).join('')
        : `<div class="col-span-full glass">${ui.state.empty({ icon: 'newspaper', title: 'No updates yet', message: 'Tournament news and notices will appear here.' })}</div>`;
      ui.icons();
      return allPosts;
    } catch (err) {
      console.error(err);
      el.announcements.innerHTML = `<div class="col-span-full">${ui.state.error({ message: EF.api.friendlyError(err), retry: false })}</div>`;
      ui.icons();
      return [];
    }
  }

  /** Image announcements under the marquee. The whole section stays hidden when there are none (or on error). */
  async function loadBanners() {
    let rows = [];
    try { rows = await EF.api.getAnnouncements(); } catch (err) { console.warn('Announcements unavailable:', err); }
    shownBanners = rows;
    if (!rows.length) { el.bannersWrap.hidden = true; el.banners.innerHTML = ''; return; }
    el.banners.className = `banner-list${rows.length === 1 ? ' banner-list--one' : ''}`;
    el.banners.innerHTML = rows.map((a) => `
      <button type="button" class="banner" data-banner="${e(a.id)}" aria-label="Open announcement: ${e(a.title)}">
        <img class="banner__bg" src="${a.image_url}" alt="" aria-hidden="true">
        <img class="banner__img" src="${a.image_url}" alt="${e(a.title)}" loading="lazy">
        <span class="banner__cap">
          <span class="banner__tag">${ui.icon('megaphone', '')}Announcement</span>
          <span class="banner__title">${e(a.title)}</span>
        </span>
      </button>`).join('');
    el.bannersWrap.hidden = false;
    ui.icons();
  }

  el.banners.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-banner]');
    const a = btn && shownBanners.find((x) => x.id === btn.dataset.banner);
    if (!a) return;
    const modal = ui.modal({
      title: 'Announcement',
      size: 'lg',
      body: `
        <figure class="proof-view">
          <button type="button" class="proof-view__img" title="Click to zoom" data-zoom><img src="${a.image_url}" alt="${e(a.title)}"></button>
          <figcaption class="proof-view__cap">
            <span>${ui.icon('megaphone', '')}<b>${e(a.title)}</b></span>
            <span class="text-xs text-muted">${e(EF.utils.formatDateTime(a.created_at))}</span>
          </figcaption>
        </figure>`,
    });
    const zoom = modal.body.querySelector('[data-zoom]');
    zoom.addEventListener('click', () => zoom.classList.toggle('is-zoomed'));
    ui.icons();
  });

  function showError(message) {
    clearPlayersCarousel();
    el.title.textContent = 'Tournament';
    el.joinPanel.innerHTML = ui.state.error({ message, retry: false });
    [el.upcoming, el.results].forEach((c) => { c.innerHTML = ui.state.error({ message }); });
    el.table.innerHTML = ui.state.error({ message, retry: false });
    el.players.innerHTML = ui.state.error({ message, retry: false });
    ui.icons();
  }

  function renderNoTournament() {
    clearPlayersCarousel();
    renderCountdown(null);
    el.title.innerHTML = 'Season<br><span class="text-white">Loading</span>';
    el.season.textContent = 'Coming soon';
    el.desc.textContent = 'The next tournament has not been published yet. Check back soon for registration, fixtures and live results.';
    el.regChip.innerHTML = '';
    el.meta.innerHTML = '';
    el.slots.textContent = '';
    el.playersTotal.innerHTML = '<span class="hidden sm:inline">Total: </span>0 Players';
    EF.registration.mountInline(el.joinPanel, null);
    el.upcoming.innerHTML = panelEmpty('calendar-clock', 'No fixtures yet', 'Fixtures appear once the tournament is published.');
    el.results.innerHTML = panelEmpty('flag', 'No results yet', 'Completed matches will show up here.');
    el.table.innerHTML = panelEmpty('list-ordered', 'Table not available', 'The point table goes live with the tournament.');
    el.players.innerHTML = ui.state.empty({ icon: 'users', title: 'No players yet', message: 'Registrations open when the tournament is published.' });
    ui.icons();
  }

  function renderHero(d) {
    const t = d.tournament;
    const words = String(t.name).trim().split(/\s+/);
    // Split the name over two lines like a game title card.
    const cut = Math.ceil(words.length / 2);
    el.title.innerHTML = words.length > 1
      ? `<span class="block">${e(words.slice(0, cut).join(' '))}</span><span class="block text-white">${e(words.slice(cut).join(' '))}</span>`
      : e(t.name);
    el.season.textContent = t.season || 'Tournament Season';
    el.desc.textContent = t.description || 'Register your squad.';
    el.champ.textContent = t.name;
    renderCountdown(t.start_date);

    el.regChip.innerHTML = t.registration_open
      ? '<span class="badge badge--approved"><span class="live-dot !bg-[#ffff01] !shadow-none"></span>Registration open</span>'
      : `<span class="badge badge--neutral">${ui.icon('lock', '')}Registration closed</span>`;
    el.join.innerHTML = t.registration_open
      ? `Join Now${ui.icon('chevron-right', '')}`
      : `${ui.icon('lock', '')}Registration Closed`;

    const next = d.matches.find((m) => m.status === 'live')
      || d.matches.find((m) => m.status === 'upcoming' && new Date(m.scheduled_at) >= Date.now() - 3 * 3600 * 1000);
    const startDate = EF.utils.parseEventDate(t.start_date) || (next ? new Date(next.scheduled_at) : null);
    const endDate = EF.utils.parseEventDate(t.end_date);
    const showTime = (d) => (d.getHours() || d.getMinutes() ? `, ${formatTime(d)}` : '');

    const items = [];
    if (startDate) items.push(['calendar-days', 'Start Date', `${formatDate(startDate, { day: '2-digit', month: 'short', year: 'numeric' })}${t.start_date ? showTime(startDate) : ''}`]);
    if (endDate && (!startDate || endDate > startDate)) items.push(['flag', 'End Date', `${formatDate(endDate, { day: '2-digit', month: 'short', year: 'numeric' })}${showTime(endDate)}`]);
    if (next) items.push(['clock', next.status === 'live' ? 'Live Now' : 'Next Kickoff', formatTime(next.scheduled_at)]);
    if (t.prize) items.push(['trophy', 'Total Prize', t.prize]);
    else items.push(['users', 'Players', `${d.players.length}${t.max_players ? ` / ${t.max_players}` : ''}`]);
    el.meta.innerHTML = items.map(([icon, label, value], i) => `
      ${i ? '<span class="info-divider hidden sm:block"></span>' : ''}
      <div class="info-item">${ui.icon(icon, '')}<div class="min-w-0"><p class="info-item__label">${e(label)}</p><p class="info-item__value">${e(value)}</p></div></div>`).join('');

    if (t.max_players) {
      const taken = Math.min(d.players.length, t.max_players);
      const left = t.max_players - taken;
      const pct = Math.round((taken / t.max_players) * 100);
      el.slots.innerHTML = `
        <div class="slots-meter${left <= Math.ceil(t.max_players * 0.2) ? ' is-low' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${t.max_players}" aria-valuenow="${taken}" aria-label="Registered players">
          <div class="slots-meter__row">
            <span>${ui.icon('users', '')}<b>${taken}</b> / ${t.max_players} registered</span>
            <strong>${left ? `${left} ${left === 1 ? 'slot' : 'slots'} left` : 'Full'}</strong>
          </div>
          <div class="slots-meter__bar"><i style="width:${pct}%"></i></div>
        </div>`;
    } else {
      el.slots.innerHTML = '';
    }
    EF.registration.mountInline(el.joinPanel, t);
  }

  let shownMatches = [];
  // Overview button on Recent Results opens the result proof.
  el.results.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-view-proof]');
    if (!btn) return;
    const match = shownMatches.find((m) => m.id === btn.dataset.viewProof);
    if (match) ui.openProof(match);
  });

  function renderMatches(d) {
    shownMatches = d.matches;
    const upcoming = d.matches
      .filter((m) => m.status === 'live' || m.status === 'upcoming')
      .sort((a, b) => (a.status === 'live' ? -1 : 0) - (b.status === 'live' ? -1 : 0) || new Date(a.scheduled_at) - new Date(b.scheduled_at))
      .slice(0, 3);
    const results = d.matches
      .filter((m) => m.status === 'completed')
      .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at))
      .slice(0, 3);

    el.upcoming.innerHTML = upcoming.length
      ? upcoming.map(ui.miniMatchRow).join('')
      : panelEmpty('calendar-clock', 'No upcoming matches', 'New fixtures appear here as soon as they are scheduled.');
    el.results.innerHTML = results.length
      ? results.map(ui.miniMatchRow).join('')
      : panelEmpty('flag', 'No results yet', 'Final scores appear here after each match.');
  }

  function renderTable(d) {
    el.table.innerHTML = d.standings.length
      ? ui.miniStandingsTable(d.standings, { limit: 4 })
      : panelEmpty('list-ordered', 'No approved players yet', 'The table fills up as registrations are approved.');
  }

  function renderPlayers(d) {
    el.playersTotal.innerHTML = `<span class="hidden sm:inline">Total: </span>${EF.utils.escapeHtml(EF.utils.plural(d.players.length, 'Player'))}`;
    clearPlayersCarousel();
    latestPlayers = [...d.players].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    if (!latestPlayers.length) {
      el.players.innerHTML = ui.state.empty({ icon: 'user-plus', title: 'Be the first to join', message: 'Registered players will appear here.' });
      return;
    }
    playersVisibleCount = window.matchMedia('(min-width: 640px)').matches ? 4 : 2;

    const slide = (p, index, clone = false) => `
      <div class="player-carousel__slide" role="group" aria-label="Player ${index + 1} of ${latestPlayers.length}"${clone ? ' aria-hidden="true" inert' : ''}>
        <a href="players.html" class="player-card ${p.status === 'approved' ? 'is-active' : 'is-pending'}"${clone ? ' tabindex="-1"' : ''}>
          <div class="player-card__media">
            ${ui.avatar(p, 'xl')}
            <span class="player-card__status">${p.status === 'approved' ? 'Active' : 'Pending'}</span>
          </div>
          <div class="player-card__body">
            <p class="player-card__name">${e(p.player_name)}</p>
            <p class="player-card__team">${ui.icon('shield', '')}<span>${e(p.team_name)}</span></p>
            ${p.efootball_username ? `<p class="player-card__user">@${e(p.efootball_username)}</p>` : ''}
          </div>
        </a>
      </div>`;
    const slides = latestPlayers.map((p, index) => slide(p, index));
    if (latestPlayers.length > playersVisibleCount) {
      slides.push(...latestPlayers.slice(0, playersVisibleCount).map((p, index) => slide(p, index, true)));
    }

    const canSlide = latestPlayers.length > playersVisibleCount;
    el.players.innerHTML = `
      <div class="player-carousel__viewport">
        <div class="player-carousel__track">${slides.join('')}</div>
      </div>
      ${canSlide ? `
      <button type="button" class="player-carousel__nav player-carousel__nav--prev" data-carousel="prev" aria-label="Previous players">${ui.icon('chevron-left', '')}</button>
      <button type="button" class="player-carousel__nav player-carousel__nav--next" data-carousel="next" aria-label="Next players">${ui.icon('chevron-right', '')}</button>` : ''}`;
    ui.icons();

    if (!canSlide) return;

    const track = el.players.querySelector('.player-carousel__track');
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
    const step = track.firstElementChild.getBoundingClientRect().width + gap;
    let index = 0;

    const updateSlides = () => {
      Array.from(track.children).forEach((item, itemIndex) => {
        const visible = itemIndex >= index && itemIndex < index + playersVisibleCount && itemIndex < latestPlayers.length;
        item.setAttribute('aria-hidden', String(!visible));
        item.inert = !visible;
      });
    };
    const moveTo = (animate) => {
      track.style.transition = animate ? '' : 'none';
      // Whole pixels only: a fractional offset resamples the photos and makes them look blurry.
      track.style.transform = `translate3d(-${Math.round(step * index)}px, 0, 0)`;
      if (!animate) {
        track.offsetWidth;
        track.style.transition = '';
      }
      updateSlides();
    };

    playersAdvance = () => {
      index += 1;
      moveTo(true);
      if (index === latestPlayers.length) {
        playersResetTimeout = window.setTimeout(() => {
          index = 0;
          moveTo(false);
          playersResetTimeout = null;
        }, 550);
      }
    };
    playersBack = () => {
      if (playersResetTimeout) { window.clearTimeout(playersResetTimeout); playersResetTimeout = null; }
      if (index === 0) {
        // Jump (unseen) to the cloned copy at the end, then slide back one.
        index = latestPlayers.length;
        moveTo(false);
      }
      index -= 1;
      moveTo(true);
    };
    playersNext = () => {
      if (playersResetTimeout) { window.clearTimeout(playersResetTimeout); playersResetTimeout = null; index = 0; moveTo(false); }
      playersAdvance();
    };
    playersCanRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    updateSlides();
    startPlayersCarousel();
  }

  el.players.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-carousel]');
    if (!btn) return;
    ev.preventDefault();
    if (btn.dataset.carousel === 'prev') { if (playersBack) playersBack(); } else if (playersNext) playersNext();
    // Restart the auto-slide timer so it doesn't jump right after a manual move.
    stopPlayersCarousel();
    syncPlayersCarousel();
  });

  function stopPlayersCarousel() {
    if (playersInterval) window.clearInterval(playersInterval);
    playersInterval = null;
  }

  function clearPlayersCarousel() {
    stopPlayersCarousel();
    if (playersResetTimeout) window.clearTimeout(playersResetTimeout);
    playersResetTimeout = null;
    playersAdvance = null;
    playersBack = null;
    playersNext = null;
    playersCanRotate = false;
    playersVisibleCount = 0;
    latestPlayers = [];
  }

  function startPlayersCarousel() {
    if (!playersCanRotate || !playersAdvance || playersInterval || playersHovered || playersFocused || document.hidden) return;
    playersInterval = window.setInterval(playersAdvance, 3500);
  }

  function syncPlayersCarousel() {
    if (playersHovered || playersFocused || document.hidden) stopPlayersCarousel();
    else startPlayersCarousel();
  }

  el.players.addEventListener('mouseenter', () => {
    playersHovered = true;
    syncPlayersCarousel();
  });
  el.players.addEventListener('mouseleave', () => {
    playersHovered = false;
    syncPlayersCarousel();
  });
  el.players.addEventListener('focusin', () => {
    playersFocused = true;
    syncPlayersCarousel();
  });
  el.players.addEventListener('focusout', (event) => {
    if (!el.players.contains(event.relatedTarget)) {
      playersFocused = false;
      syncPlayersCarousel();
    }
  });
  document.addEventListener('visibilitychange', syncPlayersCarousel);
  let playersResizeTimeout = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(playersResizeTimeout);
    playersResizeTimeout = window.setTimeout(() => {
      if (latestPlayers.length) renderPlayers({ players: latestPlayers });
    }, 150);
  });

  /** Scrolling updates bar under the hero: notices, news, live/next matches, results, registration. */
  function renderTicker(d, posts) {
    const items = [];
    const name = (p) => e((p && p.player_name) || 'TBD');
    const when = (iso) => `${relativeDay(iso) || formatDate(iso, { day: 'numeric', month: 'short' })}, ${formatTime(iso)}`;
    const t = d && d.tournament;
    const matches = (d && d.matches) || [];

    (posts || []).filter((p) => p.post_type === 'notice').slice(0, 3)
      .forEach((p) => items.push(['megaphone', 'Notice', e(p.title), 'notice']));
    matches.filter((m) => m.status === 'live').slice(0, 2)
      .forEach((m) => items.push(['radio', 'Live', `${name(m.home)} <b>${Number.isInteger(m.home_score) ? `${m.home_score} - ${m.away_score}` : 'vs'}</b> ${name(m.away)}`, 'live']));
    matches.filter((m) => m.status === 'upcoming' && new Date(m.scheduled_at) >= Date.now() - 3 * 3600 * 1000)
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)).slice(0, 3)
      .forEach((m) => items.push(['calendar-clock', 'Next match', `${name(m.home)} <b>vs</b> ${name(m.away)} · ${e(when(m.scheduled_at))}`, 'match']));
    matches.filter((m) => m.status === 'completed' && Number.isInteger(m.home_score))
      .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at)).slice(0, 3)
      .forEach((m) => items.push(['flag', 'Result', `${name(m.home)} <b>${m.home_score} - ${m.away_score}</b> ${name(m.away)}`, 'result']));
    if (d && d.standings && d.standings[0] && d.standings[0].played > 0) {
      const top = d.standings[0];
      items.push(['crown', 'Leader', `${name(top.player)} · <b>${top.points} pts</b>`, 'leader']);
    }
    if (t && t.registration_open) {
      const left = t.max_players ? Math.max(0, t.max_players - d.players.length) : null;
      items.push(['user-plus', 'Registration', left === null ? 'Open now. Join the tournament!' : left ? `Open · <b>${left}</b> ${left === 1 ? 'slot' : 'slots'} left` : 'Full', 'reg']);
    }
    (posts || []).filter((p) => p.post_type === 'news').slice(0, 3)
      .forEach((p) => items.push(['newspaper', 'News', e(p.title), 'news']));

    if (!items.length) { el.tickerWrap.hidden = true; el.ticker.innerHTML = ''; return; }
    const html = items.map(([icon, label, text, tone]) => `
      <span class="ticker__item ticker__item--${tone}">
        <span class="ticker__tag">${ui.icon(icon, '')}${label}</span>
        <span class="ticker__text">${text}</span>
      </span><span class="ticker__sep" aria-hidden="true"></span>`).join('');
    // Two copies make the loop seamless; the second is hidden from screen readers.
    el.ticker.innerHTML = `<div class="ticker__group">${html}</div><div class="ticker__group" aria-hidden="true">${html}</div>`;
    el.ticker.style.setProperty('--ticker-duration', `${Math.max(25, items.length * 7)}s`);
    el.tickerWrap.hidden = false;
    ui.icons();
  }

  async function load({ silent = false } = {}) {
    if (!silent) showLoading();
    const announcements = loadAnnouncements();
    loadBanners();
    try {
      const d = await EF.api.loadPublicData();
      if (!d.tournament) { renderNoTournament(); renderTicker(null, await announcements); return d; }
      renderHero(d);
      renderMatches(d);
      renderTable(d);
      renderPlayers(d);
      ui.icons();
      renderTicker(d, await announcements);
      return d;
    } catch (err) {
      console.error(err);
      showError(EF.api.friendlyError(err));
      await announcements;
      return null;
    }
  }

  document.addEventListener('ef:retry', () => load());
  window.addEventListener('ef:player-registered', () => load({ silent: true }));

  initHeroVideo();
  const data = await load();
  if (data) EF.api.watch({ key: 'home', tables: ['matches', 'tournaments', 'news_posts', 'announcements'], onChange: () => load({ silent: true }) });
});

/* Fixtures & results: status tabs, player filter, grouped by match day, live updates. */
EF.boot(async function fixturesPage() {
  'use strict';
  const { qs, escapeHtml: e, dayKey, formatDate, formatTime, relativeDay } = EF.utils;
  const ui = EF.ui;

  const STATUSES = [
    { id: 'all', label: 'All' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'live', label: 'Live' },
    { id: 'completed', label: 'Completed' },
    { id: 'postponed', label: 'Postponed' },
  ];

  const el = {
    tabs: qs('#status-tabs'),
    player: qs('#fixture-player'),
    list: qs('#fixture-list'),
    updated: qs('#fixtures-updated'),
    bracketPanel: qs('#custom-bracket-panel'),
    bracket: qs('#custom-bracket-view'),
  };

  const fromHash = location.hash.replace('#', '');
  const view = {
    matches: [],
    // Upcoming is the default tab; #all, #completed etc. in the URL still work.
    status: STATUSES.some((s) => s.id === fromHash) ? fromHash : 'upcoming',
    player: '',
    loaded: false,
  };

  function renderTabs() {
    const mine = view.matches.filter(byPlayer);
    const count = (id) => (id === 'all' ? mine.length : mine.filter((m) => m.status === id).length);
    el.tabs.innerHTML = STATUSES.map((s) => `
      <button type="button" role="tab" class="chip ${view.status === s.id ? 'is-active' : ''}" aria-selected="${view.status === s.id}" data-status="${s.id}">
        ${s.id === 'live' && count('live') ? '<span class="live-dot"></span>' : ''}${s.label}<span class="chip__count">${view.loaded ? count(s.id) : '·'}</span>
      </button>`).join('');
  }

  function byPlayer(m) {
    return !view.player || m.home_player_id === view.player || m.away_player_id === view.player;
  }

  /** Dropdown of every player who appears in a fixture, A–Z. */
  function renderPlayerOptions() {
    const players = new Map();
    view.matches.forEach((m) => {
      [[m.home_player_id, m.home], [m.away_player_id, m.away]].forEach(([id, p]) => {
        if (id && p && !players.has(id)) players.set(id, p);
      });
    });
    const list = [...players.entries()].sort((a, b) => String(a[1].player_name).localeCompare(String(b[1].player_name)));
    if (view.player && !players.has(view.player)) view.player = '';
    el.player.innerHTML = `<option value="">All players (${list.length})</option>${list.map(([id, p]) => `
      <option value="${e(id)}"${id === view.player ? ' selected' : ''}>${e(p.player_name)}${p.team_name ? ` · ${e(p.team_name)}` : ''}</option>`).join('')}`;
  }

  function filtered() {
    const list = view.matches.filter((m) => (view.status === 'all' || m.status === view.status) && byPlayer(m));
    // Results read newest-first; everything else chronologically.
    const desc = view.status === 'completed';
    return list.sort((a, b) => (desc ? -1 : 1) * (new Date(a.scheduled_at) - new Date(b.scheduled_at)));
  }

  function render() {
    renderTabs();
    if (!view.loaded) return;

    if (!view.matches.length) {
      el.list.innerHTML = `<div class="glass">${ui.state.empty({ icon: 'calendar-clock', title: 'No fixtures scheduled', message: 'The admin has not published any matches yet. Check back soon.' })}</div>`;
      ui.icons();
      return;
    }
    const list = filtered();
    if (!list.length) {
      const label = (STATUSES.find((s) => s.id === view.status) || {}).label || '';
      el.list.innerHTML = `<div class="glass">${ui.state.empty({
        icon: 'search-x',
        title: `No ${label.toLowerCase() === 'all' ? '' : `${label.toLowerCase()} `}matches${view.player ? ' for this player' : ''}`,
        message: view.player ? 'Try another tab or choose “All players”.' : 'Matches with this status will appear here.',
      })}</div>`;
      ui.icons();
      return;
    }

    const groups = [];
    const index = new Map();
    list.forEach((m) => {
      const key = dayKey(m.scheduled_at);
      if (!index.has(key)) { index.set(key, groups.length); groups.push({ key, date: m.scheduled_at, items: [] }); }
      groups[index.get(key)].items.push(m);
    });

    el.list.innerHTML = groups.map((g) => {
      const rel = relativeDay(g.date);
      return `
        <div>
          <h2 class="day-head">
            ${rel ? `<span class="text-neon">${e(rel)}</span><span class="text-subtle">·</span>` : ''}
            <span>${e(formatDate(g.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span>
            <span class="badge badge--neutral !h-6">${EF.utils.plural(g.items.length, 'match', 'matches')}</span>
          </h2>
          <div class="grid lg:grid-cols-2 gap-4 mt-4">${g.items.map(ui.matchCard).join('')}</div>
        </div>`;
    }).join('');
    ui.icons();
  }

  function renderCustomBracket(tournament, players) {
    const bracket = tournament && tournament.custom_bracket;
    const active = Boolean(bracket && bracket.active);
    el.bracketPanel.hidden = !active;
    el.bracketPanel.classList.toggle('hidden', !active);
    el.bracket.innerHTML = active
      ? EF.customBracket.render(bracket, (id) => players.find((player) => player.id === id))
      : '';
  }

  async function load({ silent = false } = {}) {
    if (!silent) el.list.innerHTML = `<div class="grid lg:grid-cols-2 gap-4">${Array.from({ length: 4 }, () => '<div class="skeleton h-[150px]"></div>').join('')}</div>`;
    try {
      const d = await EF.api.loadPublicData();
      if (!d.tournament) {
        view.loaded = false;
        renderCustomBracket(null, []);
        renderTabs();
        el.list.innerHTML = `<div class="glass">${ui.state.empty({ icon: 'calendar-x', title: 'No active tournament', message: 'Fixtures are published together with the tournament.' })}</div>`;
        ui.icons();
        return d;
      }
      view.matches = d.matches;
      view.loaded = true;
      renderCustomBracket(d.tournament, d.players);
      renderPlayerOptions();
      el.updated.innerHTML = `${ui.icon('refresh-cw', 'w-3.5 h-3.5')}Updated ${e(formatTime(d.loadedAt))}`;
      render();
      return d;
    } catch (err) {
      console.error(err);
      renderCustomBracket(null, []);
      el.list.innerHTML = `<div class="glass">${ui.state.error({ message: EF.api.friendlyError(err) })}</div>`;
      ui.icons();
      return null;
    }
  }

  el.list.addEventListener('click', (ev) => {
    const squad = ev.target.closest('[data-view-squad]');
    if (squad) {
      const m = view.matches.find((x) => (x.home && x.home.id === squad.dataset.viewSquad) || (x.away && x.away.id === squad.dataset.viewSquad));
      const p = m && (m.home && m.home.id === squad.dataset.viewSquad ? m.home : m.away);
      if (p) ui.openSquad(p);
      return;
    }
    const btn = ev.target.closest('[data-view-proof]');
    if (!btn) return;
    const match = view.matches.find((m) => m.id === btn.dataset.viewProof);
    if (match) ui.openProof(match);
  });

  el.tabs.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-status]');
    if (!btn) return;
    view.status = btn.dataset.status;
    history.replaceState(null, '', view.status === 'upcoming' ? location.pathname + location.search : `#${view.status}`);
    render();
  });
  el.player.addEventListener('change', () => { view.player = el.player.value; render(); });
  document.addEventListener('ef:retry', () => load());

  renderTabs();
  const data = await load();
  if (data) EF.api.watch({ key: 'fixtures', onChange: () => load({ silent: true }) });
});

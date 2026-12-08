/* Public player profile: player.html?id=<player id>.
 * Header (DP, name, team, username), tournament stats, form, matches and squad screenshot. */
EF.boot(async function playerPage() {
  'use strict';
  const { qs, escapeHtml: e } = EF.utils;
  const ui = EF.ui;
  const root = qs('#player-root');
  const id = new URLSearchParams(window.location.search).get('id') || '';

  const stat = (label, value, tone = '') => `
    <div class="pp-stat ${tone}">
      <span class="pp-stat__v">${e(value)}</span>
      <span class="pp-stat__l">${e(label)}</span>
    </div>`;

  function renderMissing(message) {
    root.innerHTML = `<div class="glass">${ui.state.empty({
      icon: 'user-x',
      title: 'Player not found',
      message,
      action: '<a href="players.html" class="btn btn-primary btn-sm">Open Player List</a>',
    })}</div>`;
    ui.icons();
  }

  async function loadSquad(player) {
    const box = qs('[data-pp-squad]', root);
    if (!box) return;
    if (player.has_squad === false) {
      box.innerHTML = `<div class="squad-box__empty">${ui.icon('users')}<p>${e(player.player_name)} has not uploaded a squad yet.</p></div>`;
      ui.icons();
      return;
    }
    try {
      const src = await EF.api.getPlayerSquad(player.id);
      if (!EF.utils.isProofData(src)) {
        box.innerHTML = `<div class="squad-box__empty">${ui.icon('users')}<p>${e(player.player_name)} has not uploaded a squad yet.</p></div>`;
      } else {
        box.innerHTML = `
          <button type="button" class="proof-view__img pp-squad__img" title="Click to zoom" data-proof-zoom><img src="${src}" alt="Squad of ${e(player.player_name)}"></button>
          <div class="pp-squad__bar">
            <span class="text-xs text-muted">Tap the image to zoom</span>
            <a href="${src}" download="squad-${e(String(player.player_name).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30))}.jpg" class="btn btn-ghost btn-xs">${ui.icon('download', '')}Download</a>
          </div>`;
        const zoom = qs('[data-proof-zoom]', box);
        zoom.addEventListener('click', () => zoom.classList.toggle('is-zoomed'));
      }
    } catch (err) {
      console.error(err);
      box.innerHTML = `<div class="squad-box__empty">${ui.icon('image-off')}<p>${e(EF.api.friendlyError(err))}</p></div>`;
    }
    ui.icons();
  }

  function render(d) {
    const player = d.players.find((p) => p.id === id);
    if (!player) { renderMissing('This player is not in the current tournament.'); return; }

    document.title = `${player.player_name} | Player Profile`;
    const row = d.standings.find((r) => r.id === id) || null;
    const mine = d.matches
      .filter((m) => m.home_player_id === id || m.away_player_id === id)
      .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));
    const played = mine.filter((m) => m.status === 'completed' || m.status === 'live');
    const upcoming = mine.filter((m) => m.status === 'upcoming' || m.status === 'postponed')
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    const number = EF.gamerCard ? EF.gamerCard.idNo(player, d.players) : '';

    root.innerHTML = `
      <section class="glass pp-head">
        <div class="pp-head__dp">${ui.avatar(player, 'xl')}</div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            ${row ? `<span class="pos-chip">#${row.position}</span>` : ''}
            ${ui.playerStatusBadge(player.status)}
            ${ui.tableTag(player.table_tag)}
            ${number ? `<span class="text-xs text-muted">Reg. No. ${e(number)}</span>` : ''}
          </div>
          <h1 class="page-title pp-head__name mt-2">${e(player.player_name)}</h1>
          <p class="text-soft mt-1">${ui.icon('shield', 'w-4 h-4 inline -mt-0.5')} ${e(player.team_name)}
            <span class="text-subtle mx-1">·</span>${ui.icon('gamepad-2', 'w-4 h-4 inline -mt-0.5')} ${e(player.efootball_username)}</p>
          ${row && row.form && row.form.length ? `<div class="mt-3 flex items-center gap-2"><span class="text-xs text-muted uppercase tracking-wider">Form</span>${ui.formPills(row.form.slice(0, 5), (row.formMatches || []).slice(0, 5))}</div>` : ''}
        </div>
        <div class="pp-head__actions">
          ${player.has_squad !== false ? `<a href="#squad" class="btn btn-primary btn-sm">${ui.icon('users', '')}See Squad</a>` : ''}
          ${EF.gamerCard ? `<button type="button" class="btn btn-outline btn-sm" data-pp-card>${ui.icon('id-card', '')}Gamer Card</button>` : ''}
        </div>
      </section>

      <section class="pp-stats mt-5" aria-label="Statistics">
        ${stat('Points', row ? row.points : 0, 'is-main')}
        ${stat('Played', row ? row.played : 0)}
        ${stat('Won', row ? row.wins : 0, 'is-w')}
        ${stat('Drawn', row ? row.draws : 0)}
        ${stat('Lost', row ? row.losses : 0, 'is-l')}
        ${stat('Goals', row ? `${row.gf}:${row.ga}` : '0:0')}
        ${stat('Goal diff', row ? `${row.gd > 0 ? '+' : ''}${row.gd}` : '0')}
      </section>

      <section id="squad" class="glass mt-5 p-4 sm:p-6 scroll-mt-24" aria-labelledby="pp-squad-title">
        <h2 class="panel-title" id="pp-squad-title">${ui.icon('users', '')}Squad</h2>
        <div class="pp-squad mt-4" data-pp-squad>${ui.state.loading('Loading squad')}</div>
      </section>

      <div class="grid lg:grid-cols-2 gap-5 mt-5">
        <section class="glass p-4 sm:p-5" aria-labelledby="pp-up-title">
          <h2 class="panel-title" id="pp-up-title">${ui.icon('calendar-days', '')}Upcoming matches</h2>
          <div class="grid gap-2.5 mt-4" data-pp-list>${upcoming.length ? upcoming.slice(0, 5).map(ui.miniMatchRow).join('') : `<div class="state"><p class="text-sm text-muted">No upcoming matches.</p></div>`}</div>
        </section>
        <section class="glass p-4 sm:p-5" aria-labelledby="pp-res-title">
          <h2 class="panel-title" id="pp-res-title">${ui.icon('trophy', '')}Results</h2>
          <div class="grid gap-2.5 mt-4" data-pp-list>${played.length ? played.slice(0, 8).map(ui.miniMatchRow).join('') : `<div class="state"><p class="text-sm text-muted">No results yet.</p></div>`}</div>
        </section>
      </div>`;

    const cardBtn = qs('[data-pp-card]', root);
    if (cardBtn) cardBtn.addEventListener('click', () => EF.gamerCard.open(player, { tournament: d.tournament || {}, number }));
    root.querySelectorAll('[data-pp-list]').forEach((list) => list.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-view-proof]');
      if (!btn) return;
      ev.preventDefault();
      const m = mine.find((x) => x.id === btn.dataset.viewProof);
      if (m) ui.openProof(m);
    }));
    ui.icons();
    loadSquad(player);
  }

  async function load() {
    if (!id) { renderMissing('No player was selected.'); return null; }
    try {
      const d = await EF.api.loadPublicData();
      if (!d.tournament) { renderMissing('There is no published tournament right now.'); return null; }
      render(d);
      return d;
    } catch (err) {
      console.error(err);
      root.innerHTML = ui.state.error({ message: EF.api.friendlyError(err) });
      ui.icons();
      return null;
    }
  }

  document.addEventListener('ef:retry', load);
  if (await load()) {
    EF.api.watch({ key: 'player', tables: ['matches', 'players', 'tournaments'], onChange: () => load() });
  }
});

/* Shared custom knockout bracket renderer. */
(function () {
  'use strict';
  const e = EF.utils.escapeHtml;

  function slot(id, getPlayer, winner = false) {
    const player = id ? getPlayer(id) : null;
    return `
      <div class="bracket-slot${winner ? ' is-winner' : ''}">
        <div class="bracket-slot__person">
          ${EF.ui.avatar(player || 'To be decided', 'sm')}
          <div class="bracket-slot__identity">
            <span class="bracket-slot__name">${e(player ? player.player_name : 'To be decided')}</span>
            ${player && player.team_name ? `<span class="bracket-slot__team">${e(player.team_name)}</span>` : ''}
          </div>
        </div>
      </div>`;
  }

  EF.customBracket = {
    render(bracket, getPlayer) {
      const semifinals = (bracket && Array.isArray(bracket.semifinals)) ? bracket.semifinals : [];
      const first = semifinals[0] || {};
      const second = semifinals[1] || {};
      const finalPlayers = [first.winner_id, second.winner_id];
      const champion = bracket && bracket.champion_id;

      return `
        <div class="bracket-scroll">
          <div class="custom-bracket" aria-label="Custom knockout bracket">
            <section class="bracket-stage bracket-semis">
              <h2 class="bracket-stage__title">Semi-finals</h2>
              <div class="bracket-semis__matches">
                ${[first, second].map((match, index) => `
                  <article class="bracket-match">
                    <p class="bracket-match__title">Semi-final ${index + 1}</p>
                    ${slot(match.player_a_id, getPlayer, match.winner_id === match.player_a_id)}
                    ${slot(match.player_b_id, getPlayer, match.winner_id === match.player_b_id)}
                  </article>`).join('')}
              </div>
            </section>
            <section class="bracket-stage bracket-final">
              <h2 class="bracket-stage__title">Final</h2>
              <article class="bracket-match bracket-match--final">
                <p class="bracket-match__title">Championship match</p>
                ${finalPlayers.map((id) => slot(id, getPlayer, champion === id && Boolean(id))).join('')}
              </article>
            </section>
            <section class="bracket-stage bracket-champion">
              <h2 class="bracket-stage__title">Champion</h2>
              <div class="bracket-champion__card${champion ? ' is-decided' : ''}">
                ${EF.ui.icon('trophy', 'w-5 h-5')}
                <div>${slot(champion, getPlayer, Boolean(champion))}</div>
              </div>
            </section>
          </div>
        </div>`;
    },
  };
})();

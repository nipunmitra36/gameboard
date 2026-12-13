/* Admin controls for the custom semi-final and final fixture bracket. */
(function () {
  'use strict';
  const { escapeHtml: e } = EF.utils;
  const ui = EF.ui;
  const admin = EF.admin;
  const api = EF.api;

  function setupForm(players, bracket) {
    const semifinals = (bracket && bracket.semifinals) || [];
    const valueAt = (matchIndex, key) => (semifinals[matchIndex] && semifinals[matchIndex][key]) || '';
    const options = [
      { value: '', label: 'Select a player' },
      ...players.map((player) => ({ value: player.id, label: `${player.player_name} (${player.team_name})` })),
    ];
    const select = (name, label, value) => ui.field({ name, label, as: 'select', value, options, required: true });

    return `
      <form class="grid gap-4 mt-4" data-bracket-form novalidate>
        <div data-form-alert hidden></div>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="glass p-4">
            <p class="font-display font-bold uppercase tracking-wide text-white mb-3">Semi-final 1</p>
            ${select('semi1_player_a', 'Player 1', valueAt(0, 'player_a_id'))}
            <div class="mt-3">${select('semi1_player_b', 'Player 2', valueAt(0, 'player_b_id'))}</div>
          </div>
          <div class="glass p-4">
            <p class="font-display font-bold uppercase tracking-wide text-white mb-3">Semi-final 2</p>
            ${select('semi2_player_a', 'Player 1', valueAt(1, 'player_a_id'))}
            <div class="mt-3">${select('semi2_player_b', 'Player 2', valueAt(1, 'player_b_id'))}</div>
          </div>
        </div>
        <p class="text-xs text-muted">Choose four different approved players. Set each fixture winner as results are decided.</p>
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" data-bracket-submit>${ui.icon('save', '')}${bracket ? 'Save fixtures' : 'Create custom fixtures'}</button>
          <button type="button" class="btn btn-ghost" data-cancel-bracket>Cancel</button>
        </div>
      </form>`;
  }

  function winnerSelect(label, key, selected, candidates) {
    const options = [{ value: '', label: 'Not decided' }, ...candidates.map((player) => ({ value: player.id, label: player.player_name }))];
    return `<label class="field"><span class="label">${e(label)}</span><select class="input" data-bracket-winner="${e(key)}" aria-label="${e(label)}">
      ${options.map((option) => `<option value="${e(option.value)}"${option.value === selected ? ' selected' : ''}>${e(option.label)}</option>`).join('')}
    </select></label>`;
  }

  function activeBracket(tournament) {
    return tournament.custom_bracket && tournament.custom_bracket.active ? tournament.custom_bracket : null;
  }

  EF.customFixtures = {
    render(tournament, players) {
      const bracket = activeBracket(tournament);
      const finalists = bracket ? (bracket.semifinals || []).map((match) => admin.playerById(match.winner_id)).filter(Boolean) : [];
      return `
        <section class="glass p-5 mb-6" data-custom-fixtures>
          ${admin.panelHead(
            'Custom knockout fixtures',
            bracket ? 'The semifinal-to-final bracket is shown on the public Fixtures page.' : 'Create a separate semifinal and final bracket. The regular Point Table remains unchanged.',
            bracket
              ? `<button type="button" class="btn btn-secondary btn-xs" data-edit-bracket>${ui.icon('pencil', '')}Edit fixtures</button><button type="button" class="btn btn-ghost btn-xs" data-disable-bracket>${ui.icon('trash-2', '')}Remove bracket</button>`
              : `<button type="button" class="btn btn-primary btn-xs" data-create-bracket${players.length < 4 ? ' disabled title="Approve at least four players first"' : ''}>${ui.icon('plus', '')}Create custom fixtures</button>`,
          )}
          ${players.length < 4 ? '<p class="text-sm text-muted">Approve at least four players to create custom knockout fixtures.</p>' : ''}
          ${bracket ? `
            ${EF.customBracket.render(bracket, admin.playerById)}
            <div class="grid md:grid-cols-3 gap-3 mt-5">
              ${winnerSelect('Semi-final 1 winner', 'semi-0', bracket.semifinals[0].winner_id, [admin.playerById(bracket.semifinals[0].player_a_id), admin.playerById(bracket.semifinals[0].player_b_id)].filter(Boolean))}
              ${winnerSelect('Semi-final 2 winner', 'semi-1', bracket.semifinals[1].winner_id, [admin.playerById(bracket.semifinals[1].player_a_id), admin.playerById(bracket.semifinals[1].player_b_id)].filter(Boolean))}
              ${winnerSelect('Final winner / champion', 'champion_id', bracket.champion_id, finalists)}
            </div>` : ''}
          <div data-bracket-setup hidden>${setupForm(players, bracket)}</div>
        </section>`;
    },

    bind(root, tournament, players) {
      const bracket = activeBracket(tournament);

      root.addEventListener('click', async (ev) => {
        const create = ev.target.closest('[data-create-bracket]');
        if (create) {
          root.querySelector('[data-bracket-setup]').hidden = false;
          create.hidden = true;
          create.classList.add('hidden');
          ui.icons();
          return;
        }
        const edit = ev.target.closest('[data-edit-bracket]');
        if (edit) {
          root.querySelector('[data-bracket-setup]').hidden = false;
          edit.hidden = true;
          edit.classList.add('hidden');
          return;
        }
        const cancel = ev.target.closest('[data-cancel-bracket]');
        if (cancel) {
          root.querySelector('[data-bracket-setup]').hidden = true;
          ['[data-create-bracket]', '[data-edit-bracket]'].forEach((selector) => {
            const button = root.querySelector(selector);
            if (button) { button.hidden = false; button.classList.remove('hidden'); }
          });
          return;
        }
        const disable = ev.target.closest('[data-disable-bracket]');
        if (!disable) return;
        const ok = await ui.confirm({
          title: 'Remove custom bracket?',
          message: 'The bracket will be removed from the public Fixtures page. The regular Point Table will not change.',
          confirmText: 'Remove bracket',
          tone: 'primary',
        });
        if (ok) await admin.mutate(
          () => api.admin.saveTournament(tournament.id, { custom_bracket: null }),
          { success: 'Custom bracket removed.' },
        );
      });

      root.addEventListener('submit', async (ev) => {
        const form = ev.target.closest('[data-bracket-form]');
        if (!form) return;
        ev.preventDefault();
        const values = ui.readForm(form);
        const entrants = [values.semi1_player_a, values.semi1_player_b, values.semi2_player_a, values.semi2_player_b];
        const uniqueEntrants = (_, all) => new Set([all.semi1_player_a, all.semi1_player_b, all.semi2_player_a, all.semi2_player_b]).size === 4;
        const r = EF.utils.rules;
        const errors = EF.utils.validate(values, {
          semi1_player_a: [r.required('Semi-final 1 player 1'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi1_player_b: [r.required('Semi-final 1 player 2'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi2_player_a: [r.required('Semi-final 2 player 1'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi2_player_b: [r.required('Semi-final 2 player 2'), r.custom(uniqueEntrants, 'Choose four different players.')],
        });
        if (Object.keys(errors).length) { ui.showErrors(form, errors); return; }
        if (entrants.some((id) => !players.some((player) => player.id === id))) {
          ui.formAlert(form, 'All bracket players must be approved players in this tournament.');
          return;
        }
        const oldSemis = (bracket && bracket.semifinals) || [];
        const semifinals = [
          { player_a_id: values.semi1_player_a, player_b_id: values.semi1_player_b },
          { player_a_id: values.semi2_player_a, player_b_id: values.semi2_player_b },
        ].map((match, index) => {
          const previous = oldSemis[index] || {};
          return {
            ...match,
            winner_id: [match.player_a_id, match.player_b_id].includes(previous.winner_id) ? previous.winner_id : null,
          };
        });
        const keepChampion = oldSemis.every((match, index) => match.winner_id === semifinals[index].winner_id);
        const oldChampion = bracket && bracket.champion_id;
        const nextBracket = {
          active: true,
          semifinals,
          champion_id: keepChampion && semifinals.some((match) => match.winner_id === oldChampion) ? oldChampion : null,
        };
        await admin.mutate(
          () => api.admin.saveTournament(tournament.id, { custom_bracket: nextBracket }),
          {
            success: bracket ? 'Custom fixtures updated.' : 'Custom fixtures created.',
            button: form.querySelector('[data-bracket-submit]'),
            label: 'Saving fixtures',
          },
        );
      });

      root.addEventListener('change', async (ev) => {
        const select = ev.target.closest('[data-bracket-winner]');
        if (!select || !bracket) return;
        const nextBracket = { ...bracket, semifinals: bracket.semifinals.map((match) => ({ ...match })) };
        if (select.dataset.bracketWinner === 'semi-0') nextBracket.semifinals[0].winner_id = select.value || null;
        else if (select.dataset.bracketWinner === 'semi-1') nextBracket.semifinals[1].winner_id = select.value || null;
        else nextBracket.champion_id = select.value || null;
        if (!nextBracket.semifinals.some((match) => match.winner_id === nextBracket.champion_id)) nextBracket.champion_id = null;
        select.disabled = true;
        const ok = await admin.mutate(
          () => api.admin.saveTournament(tournament.id, { custom_bracket: nextBracket }),
          { success: 'Custom fixture result saved.' },
        );
        if (!ok) {
          const key = select.dataset.bracketWinner;
          select.value = key === 'champion_id'
            ? bracket.champion_id || ''
            : bracket.semifinals[Number(key.slice(-1))].winner_id || '';
          select.disabled = false;
        }
      });
    },
  };
})();

/* Admin module 6: Point table management (live standings, manual adjustments, audit log). */
(function () {
  'use strict';
  const { escapeHtml: e, formatDateTime, toInt } = EF.utils;
  const ui = EF.ui;
  const admin = EF.admin;
  const api = EF.api;

  const signed = (n) => (n > 0 ? `+${n}` : String(n));
  const bracketPlayerOptions = (players) => [
    { value: '', label: 'Select a player' },
    ...players.map((p) => ({ value: p.id, label: `${p.player_name} (${p.team_name})` })),
  ];

  function bracketSetupForm(players, bracket) {
    const semifinals = (bracket && bracket.semifinals) || [];
    const playerAt = (matchIndex, key) => (semifinals[matchIndex] && semifinals[matchIndex][key]) || '';
    const options = bracketPlayerOptions(players);
    return `
      <form class="grid gap-4 mt-4" data-bracket-form novalidate>
        <div data-form-alert hidden></div>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="glass p-4">
            <p class="font-display font-bold uppercase tracking-wide text-white mb-3">Semi-final 1</p>
            ${ui.field({ name: 'semi1_player_a', label: 'Player 1', as: 'select', value: playerAt(0, 'player_a_id'), options, required: true })}
            <div class="mt-3">${ui.field({ name: 'semi1_player_b', label: 'Player 2', as: 'select', value: playerAt(0, 'player_b_id'), options, required: true })}</div>
          </div>
          <div class="glass p-4">
            <p class="font-display font-bold uppercase tracking-wide text-white mb-3">Semi-final 2</p>
            ${ui.field({ name: 'semi2_player_a', label: 'Player 1', as: 'select', value: playerAt(1, 'player_a_id'), options, required: true })}
            <div class="mt-3">${ui.field({ name: 'semi2_player_b', label: 'Player 2', as: 'select', value: playerAt(1, 'player_b_id'), options, required: true })}</div>
          </div>
        </div>
        <p class="text-xs text-muted">Choose four different approved players. The public point table will show this knockout bracket while it is active.</p>
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" data-bracket-submit>${ui.icon('save', '')}${bracket ? 'Save bracket' : 'Create custom point table'}</button>
          <button type="button" class="btn btn-ghost" data-cancel-bracket>Cancel</button>
        </div>
      </form>`;
  }

  function winnerSelect(label, key, selected, candidates) {
    const options = [{ value: '', label: 'Not decided' }, ...candidates.map((p) => ({ value: p.id, label: p.player_name }))];
    return `<label class="field"><span class="label">${e(label)}</span><select class="input" data-bracket-winner="${e(key)}" aria-label="${e(label)}">
      ${options.map((option) => `<option value="${e(option.value)}"${option.value === selected ? ' selected' : ''}>${e(option.label)}</option>`).join('')}
    </select></label>`;
  }

  admin.register('points', {
    title: 'Point Table Management',

    render(el, s) {
      const t = s.tournament;
      const players = admin.approvedPlayers();
      const nameOf = (id) => { const p = admin.playerById(id); return p ? p.player_name : 'Removed player'; };
      const bracket = t.custom_bracket && t.custom_bracket.active ? t.custom_bracket : null;
      const finalists = bracket ? (bracket.semifinals || []).map((match) => admin.playerById(match.winner_id)).filter(Boolean) : [];
      const bracketSetup = bracketSetupForm(players, bracket);

      el.innerHTML = `
        <section class="glass p-5 mb-6" data-custom-bracket>
          ${admin.panelHead(
            'Custom point table',
            bracket ? 'Active on the public website. The regular standings are hidden until you turn this off.' : 'Build a four-player semi-final and final bracket for the public website.',
            bracket
              ? `<button type="button" class="btn btn-secondary btn-xs" data-edit-bracket>${ui.icon('pencil', '')}Edit bracket</button><button type="button" class="btn btn-ghost btn-xs" data-disable-bracket>${ui.icon('eye-off', '')}Turn off</button>`
              : `<button type="button" class="btn btn-primary btn-xs" data-create-bracket${players.length < 4 ? ' disabled title="Approve at least four players first"' : ''}>${ui.icon('plus', '')}Create custom point table</button>`,
          )}
          ${players.length < 4 ? '<p class="text-sm text-muted">Approve at least four players to create a custom bracket.</p>' : ''}
          ${bracket ? `
            ${EF.customBracket.render(bracket, admin.playerById)}
            <div class="grid md:grid-cols-3 gap-3 mt-5">
              ${winnerSelect('Semi-final 1 winner', 'semi-0', bracket.semifinals[0].winner_id, [admin.playerById(bracket.semifinals[0].player_a_id), admin.playerById(bracket.semifinals[0].player_b_id)].filter(Boolean))}
              ${winnerSelect('Semi-final 2 winner', 'semi-1', bracket.semifinals[1].winner_id, [admin.playerById(bracket.semifinals[1].player_a_id), admin.playerById(bracket.semifinals[1].player_b_id)].filter(Boolean))}
              ${winnerSelect('Final winner / champion', 'champion_id', bracket.champion_id, finalists)}
            </div>` : ''}
          <div data-bracket-setup hidden>${bracketSetup}</div>
        </section>

        <div class="grid 2xl:grid-cols-[1fr_360px] gap-6 items-start">
          <section class="glass overflow-hidden">
            <div class="p-5 pb-0">
              ${admin.panelHead('Live standings', `Win ${t.points_win} · Draw ${t.points_draw} · Loss ${t.points_loss}. Recalculated automatically from completed matches plus adjustments.`,
                `<button type="button" class="btn btn-ghost btn-xs" data-recalc>${ui.icon('refresh-cw', '')}Recalculate</button>`)}
            </div>
            ${s.standings.length
              ? ui.standingsTable(s.standings, { showForm: true, showAdjustment: true })
              : ui.state.empty({ icon: 'users', title: 'No approved players', message: 'Approve registrations to build the table.' })}
          </section>

          <aside class="glass p-5">
            ${admin.panelHead('Manual adjustment', 'Every change is recorded in the audit log')}
            ${players.length ? `
              <form class="grid gap-4" data-adjust novalidate>
                <div data-form-alert hidden></div>
                ${ui.field({ name: 'player_id', label: 'Player', as: 'select', options: admin.playerOptions(), required: true })}
                ${ui.field({ name: 'points', label: 'Points (+/-)', type: 'number', min: -100, max: 100, step: 1, placeholder: 'e.g. -3 or 2', required: true, hint: 'Use a negative number to deduct points.' })}
                ${ui.field({ name: 'reason', label: 'Reason', as: 'textarea', rows: 3, maxlength: 500, required: true, placeholder: 'e.g. Deduction for no-show in Round 2' })}
                <button type="submit" class="btn btn-primary" data-submit>${ui.icon('scale', '')}Apply adjustment</button>
              </form>`
            : ui.state.empty({ icon: 'user-x', title: 'No approved players', message: 'Adjustments can be applied to approved players only.' })}

            ${players.length ? `
              <div class="mt-6 pt-5 border-t border-white/5">
                ${admin.panelHead('Point table status', 'Shown as a badge next to the player on the public point table')}
                <div class="tag-picker">
                  ${players.map((p) => `
                    <label class="tag-picker__row">
                      <span class="admin-player min-w-0">${ui.avatar(p, 'sm')}<span class="admin-player__name truncate">${e(p.player_name)}</span></span>
                      <select data-table-tag="${e(p.id)}" aria-label="Point table status for ${e(p.player_name)}">
                        <option value="">— None —</option>
                        ${Object.entries(ui.TABLE_TAGS).map(([id, tag]) => `<option value="${id}"${p.table_tag === id ? ' selected' : ''}>${tag.label}</option>`).join('')}
                      </select>
                    </label>`).join('')}
                </div>
              </div>` : ''}
          </aside>
        </div>

        <section class="glass mt-6">
          <div class="p-5 pb-0">${admin.panelHead('Audit log', `${EF.utils.plural(s.adjustments.length, 'adjustment')} · append-only. Reverse an entry to undo it.`)}</div>
          ${s.adjustments.length ? `
            <div class="table-wrap">
              <table class="ef-table">
                <thead><tr><th>Date</th><th>Player</th><th class="num">Change</th><th>Reason</th><th>By</th><th class="actions">Actions</th></tr></thead>
                <tbody>
                  ${s.adjustments.map((a) => `
                    <tr>
                      <td class="text-muted text-[13px]">${e(formatDateTime(a.created_at))}</td>
                      <td><div class="admin-player">${ui.avatar(admin.playerById(a.player_id) || nameOf(a.player_id), 'sm')}<span class="admin-player__name">${e(nameOf(a.player_id))}</span></div></td>
                      <td class="num"><span class="font-display text-lg font-bold ${a.points > 0 ? 'text-neon' : 'text-danger'}">${signed(a.points)}</span></td>
                      <td class="!whitespace-normal min-w-[240px] max-w-[420px]">${e(a.reason)}</td>
                      <td class="text-muted text-[13px]">${e(a.created_by_email || 'System')}</td>
                      <td class="actions"><button type="button" class="btn btn-ghost btn-xs" data-reverse="${e(a.id)}">${ui.icon('undo-2', '')}Reverse</button></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>`
          : ui.state.empty({ icon: 'scroll-text', title: 'No adjustments recorded', message: 'Manual point changes and their reasons will be listed here.' })}
        </section>`;

      el.addEventListener('click', async (ev) => {
        const createBracket = ev.target.closest('[data-create-bracket]');
        if (createBracket) {
          el.querySelector('[data-bracket-setup]').hidden = false;
          createBracket.hidden = true;
          createBracket.classList.add('hidden');
          ui.icons();
          return;
        }
        const editBracket = ev.target.closest('[data-edit-bracket]');
        if (editBracket) {
          el.querySelector('[data-bracket-setup]').hidden = false;
          editBracket.hidden = true;
          editBracket.classList.add('hidden');
          return;
        }
        const cancelBracket = ev.target.closest('[data-cancel-bracket]');
        if (cancelBracket) {
          const setup = el.querySelector('[data-bracket-setup]');
          setup.hidden = true;
          const create = el.querySelector('[data-create-bracket]');
          const edit = el.querySelector('[data-edit-bracket]');
          if (create) { create.hidden = false; create.classList.remove('hidden'); }
          if (edit) { edit.hidden = false; edit.classList.remove('hidden'); }
          return;
        }
        const disableBracket = ev.target.closest('[data-disable-bracket]');
        if (disableBracket) {
          const ok = await ui.confirm({
            title: 'Turn off custom point table?',
            message: 'The regular point table will be shown on the public website again, and the saved bracket will be removed.',
            confirmText: 'Turn off',
            tone: 'primary',
          });
          if (ok) await admin.mutate(
            () => api.admin.saveTournament(t.id, { custom_bracket: null }),
            { success: 'Custom point table turned off.' },
          );
          return;
        }
        const recalc = ev.target.closest('[data-recalc]');
        if (recalc) {
          ui.setLoading(recalc, true, 'Recalculating');
          await admin.refresh();
          ui.toast('Point table recalculated from the latest results.', 'success');
          return;
        }
        const rev = ev.target.closest('[data-reverse]');
        if (rev) {
          const entry = s.adjustments.find((a) => a.id === rev.dataset.reverse);
          if (!entry) return;
          const ok = await ui.confirm({
            title: 'Reverse adjustment?',
            message: `A new entry of ${signed(-entry.points)} points will be recorded for ${nameOf(entry.player_id)} to cancel this adjustment.`,
            confirmText: 'Record reversal',
            tone: 'primary',
          });
          if (!ok) return;
          const reason = `Reversal of ${signed(entry.points)} from ${formatDateTime(entry.created_at)}: ${entry.reason}`.slice(0, 500);
          await admin.mutate(
            () => api.admin.createAdjustment(t.id, { player_id: entry.player_id, points: -entry.points, reason }),
            { success: 'Reversal recorded.' },
          );
        }

      });

      el.addEventListener('submit', async (ev) => {
        const bracketForm = ev.target.closest('[data-bracket-form]');
        if (!bracketForm) return;
        ev.preventDefault();
        const values = ui.readForm(bracketForm);
        const entrants = [values.semi1_player_a, values.semi1_player_b, values.semi2_player_a, values.semi2_player_b];
        const r = EF.utils.rules;
        const uniqueEntrants = (_, all) => new Set([all.semi1_player_a, all.semi1_player_b, all.semi2_player_a, all.semi2_player_b]).size === 4;
        const errors = EF.utils.validate(values, {
          semi1_player_a: [r.required('Semi-final 1 player 1'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi1_player_b: [r.required('Semi-final 1 player 2'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi2_player_a: [r.required('Semi-final 2 player 1'), r.custom(uniqueEntrants, 'Choose four different players.')],
          semi2_player_b: [r.required('Semi-final 2 player 2'), r.custom(uniqueEntrants, 'Choose four different players.')],
        });
        if (Object.keys(errors).length) { ui.showErrors(bracketForm, errors); return; }
        if (entrants.some((id) => !players.some((player) => player.id === id))) {
          ui.formAlert(bracketForm, 'All bracket players must be approved players in this tournament.');
          return;
        }
        const oldSemis = (bracket && bracket.semifinals) || [];
        const nextSemis = [
          { player_a_id: values.semi1_player_a, player_b_id: values.semi1_player_b },
          { player_a_id: values.semi2_player_a, player_b_id: values.semi2_player_b },
        ].map((match, index) => {
          const previous = oldSemis[index] || {};
          const winnerId = [match.player_a_id, match.player_b_id].includes(previous.winner_id) ? previous.winner_id : null;
          return { ...match, winner_id: winnerId };
        });
        const unchangedWinners = oldSemis.every((match, index) => match.winner_id === nextSemis[index].winner_id);
        const oldChampion = bracket && bracket.champion_id;
        const nextBracket = {
          active: true,
          semifinals: nextSemis,
          champion_id: unchangedWinners && nextSemis.some((match) => match.winner_id === oldChampion) ? oldChampion : null,
        };
        await admin.mutate(
          () => api.admin.saveTournament(t.id, { custom_bracket: nextBracket }),
          {
            success: bracket ? 'Custom bracket updated.' : 'Custom point table created.',
            button: bracketForm.querySelector('[data-bracket-submit]'),
            label: 'Saving bracket',
          },
        );
      });

      el.addEventListener('change', async (ev) => {
        const winnerSelectEl = ev.target.closest('[data-bracket-winner]');
        if (winnerSelectEl && bracket) {
          const nextBracket = {
            ...bracket,
            semifinals: bracket.semifinals.map((match) => ({ ...match })),
          };
          if (winnerSelectEl.dataset.bracketWinner === 'semi-0') nextBracket.semifinals[0].winner_id = winnerSelectEl.value || null;
          else if (winnerSelectEl.dataset.bracketWinner === 'semi-1') nextBracket.semifinals[1].winner_id = winnerSelectEl.value || null;
          else nextBracket.champion_id = winnerSelectEl.value || null;
          const semiWinners = nextBracket.semifinals.map((match) => match.winner_id);
          if (!semiWinners.includes(nextBracket.champion_id)) nextBracket.champion_id = null;
          winnerSelectEl.disabled = true;
          const ok = await admin.mutate(
            () => api.admin.saveTournament(t.id, { custom_bracket: nextBracket }),
            { success: 'Bracket result saved.' },
          );
          if (!ok) {
            const key = winnerSelectEl.dataset.bracketWinner;
            winnerSelectEl.value = key === 'champion_id'
              ? bracket.champion_id || ''
              : bracket.semifinals[Number(key.slice(-1))].winner_id || '';
            winnerSelectEl.disabled = false;
          }
          return;
        }
        const select = ev.target.closest('[data-table-tag]');
        if (!select) return;
        const player = admin.playerById(select.dataset.tableTag);
        const tag = select.value || null;
        const label = tag ? ui.TABLE_TAGS[tag].label : 'no status';
        select.disabled = true;
        const ok = await admin.mutate(
          () => api.admin.updatePlayer(select.dataset.tableTag, { table_tag: tag }),
          { success: `${player ? player.player_name : 'Player'}: ${label}.` },
        );
        if (!ok && player) select.value = player.table_tag || '';
        select.disabled = false;
      });

      const form = el.querySelector('[data-adjust]');
      if (!form) return;
      const submit = form.querySelector('[data-submit]');
      ui.liveClear(form);

      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const values = ui.readForm(form);
        const r = EF.utils.rules;
        const errors = EF.utils.validate(values, {
          player_id: [r.required('Player')],
          points: [r.required('Points'), r.intRange('Points', -100, 100, { optional: false }), r.custom((v) => Number(v) !== 0, 'Points cannot be zero.')],
          reason: [r.required('Reason'), r.length('Reason', 3, 500)],
        });
        if (Object.keys(errors).length) { ui.showErrors(form, errors); return; }

        const points = toInt(values.points);
        const player = admin.playerById(values.player_id);
        const ok = await ui.confirm({
          title: 'Apply adjustment?',
          message: `${signed(points)} points for ${player ? player.player_name : 'this player'}. This will be permanently recorded in the audit log.`,
          confirmText: 'Apply',
          tone: 'primary',
        });
        if (!ok) return;

        await admin.mutate(
          () => api.admin.createAdjustment(t.id, { player_id: values.player_id, points, reason: values.reason.trim() }),
          { success: `Adjustment applied (${signed(points)} pts).`, button: submit, label: 'Applying' },
        );
      });
    },
  });
})();

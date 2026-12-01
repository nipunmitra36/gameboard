/* Auto-generated News & Notices.
 * Builds story cards from the tournament data that is already loaded (matches,
 * standings, players, tournament settings), so the feed stays fresh without an
 * admin writing every post. Pure function: no network, no storage.
 * Output has the same shape as news_posts rows, plus { auto: true, tag, icon }. */
(function () {
  'use strict';
  window.EF = window.EF || {};

  const HOUR = 3600 * 1000;
  const DAY = 24 * HOUR;
  const MAX_MATCH_REPORTS = 6;

  const name = (p) => (p && p.player_name) || 'TBD';
  const team = (p) => (p && p.team_name ? ` (${p.team_name})` : '');
  const time = (v) => new Date(v).getTime() || 0;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
  const ordinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const scored = (m) => m.status === 'completed' && Number.isInteger(m.home_score) && Number.isInteger(m.away_score);
  // When a result was posted: the last edit if it came after kickoff, otherwise kickoff.
  const resultTime = (m) => Math.max(time(m.scheduled_at), time(m.updated_at));
  const iso = (ms) => new Date(ms).toISOString();

  function post(id, { type = 'news', tag, icon, title, content, at, pinned = false }) {
    return {
      id: `auto-${id}`,
      auto: true,
      post_type: type,
      tag,
      icon,
      title,
      content,
      is_pinned: pinned,
      created_at: iso(at),
    };
  }

  /** @param {object} d  Result of EF.api.loadPublicData() */
  function generate(d) {
    const out = [];
    const t = d && d.tournament;
    if (!t) return out;

    const now = Date.now();
    const matches = d.matches || [];
    const standings = d.standings || [];
    const approved = (d.players || []).filter((p) => p.status === 'approved');
    const results = matches.filter(scored).sort((a, b) => resultTime(b) - resultTime(a));
    const lastResultAt = results.length ? resultTime(results[0]) : 0;
    const posById = new Map(standings.map((r) => [r.id, r.position]));

    // ---- Live now -------------------------------------------------------
    matches.filter((m) => m.status === 'live').forEach((m) => {
      const score = Number.isInteger(m.home_score) ? `${m.home_score} - ${m.away_score}` : 'vs';
      out.push(post(`live-${m.id}`, {
        type: 'notice', tag: 'Live', icon: 'radio', pinned: true, at: now,
        title: `LIVE: ${name(m.home)} ${score} ${name(m.away)}`,
        content: `${m.round ? `Round ${m.round} · ` : ''}${name(m.home)}${team(m.home)} vs ${name(m.away)}${team(m.away)} is being played right now.`,
      }));
    });

    // ---- Today's fixtures ----------------------------------------------
    const todayKey = EF.utils.dayKey(new Date());
    const today = matches
      .filter((m) => m.status === 'upcoming' && EF.utils.dayKey(m.scheduled_at) === todayKey && time(m.scheduled_at) > now - 3 * HOUR)
      .sort((a, b) => time(a.scheduled_at) - time(b.scheduled_at));
    if (today.length) {
      out.push(post(`today-${todayKey}`, {
        type: 'notice', tag: 'Matchday', icon: 'calendar-clock', at: now - 1,
        title: `Matchday: ${plural(today.length, 'match', 'matches')} today`,
        content: today.map((m) => `${EF.utils.formatTime(m.scheduled_at)} · ${name(m.home)} vs ${name(m.away)}`).join('\n'),
      }));
    }

    // ---- Match reports --------------------------------------------------
    // Table position is only true "now" for each player's most recent result.
    const seen = new Set();
    const isLatest = (p) => p && !seen.has(p.id);
    results.slice(0, MAX_MATCH_REPORTS).forEach((m) => {
      const homeLatest = isLatest(m.home); const awayLatest = isLatest(m.away);
      if (m.home) seen.add(m.home.id);
      if (m.away) seen.add(m.away.id);
      const h = m.home_score; const a = m.away_score;
      const draw = h === a;
      const winner = h > a ? m.home : m.away;
      const loser = h > a ? m.away : m.home;
      const margin = Math.abs(h - a);
      const total = h + a;
      let title;
      if (draw) title = total === 0 ? `${name(m.home)} and ${name(m.away)} share a goalless draw` : `${name(m.home)} ${h}-${a} ${name(m.away)}: points shared`;
      else if (margin >= 4) title = `${name(winner)} thrashes ${name(loser)} ${Math.max(h, a)}-${Math.min(h, a)}`;
      else if (margin === 1) title = `${name(winner)} edges ${name(loser)} ${Math.max(h, a)}-${Math.min(h, a)}`;
      else title = `${name(winner)} beats ${name(loser)} ${Math.max(h, a)}-${Math.min(h, a)}`;

      const lines = [`${m.round ? `Round ${m.round} · ` : ''}Full time: ${name(m.home)} ${h} - ${a} ${name(m.away)}.`];
      if (total >= 6) lines.push(`A ${total}-goal thriller.`);
      const winnerLatest = h > a ? homeLatest : awayLatest;
      if (!draw && winnerLatest && posById.has(winner && winner.id)) lines.push(`${name(winner)} now sits ${ordinal(posById.get(winner.id))} in the table.`);
      if (draw && homeLatest && awayLatest && posById.has(m.home && m.home.id) && posById.has(m.away && m.away.id)) {
        lines.push(`${name(m.home)} is ${ordinal(posById.get(m.home.id))}, ${name(m.away)} ${ordinal(posById.get(m.away.id))}.`);
      }
      out.push(post(`result-${m.id}`, {
        tag: 'Match report', icon: 'flag', at: resultTime(m), title, content: lines.join(' '),
      }));
    });

    // ---- Round wrap-ups (every match in the round finished) -------------
    const rounds = new Map();
    matches.filter((m) => m.round).forEach((m) => {
      if (!rounds.has(m.round)) rounds.set(m.round, []);
      rounds.get(m.round).push(m);
    });
    Array.from(rounds.entries())
      .filter(([, list]) => list.length > 1 && list.every(scored))
      .sort((a, b) => b[0] - a[0])
      .slice(0, 2)
      .forEach(([round, list]) => {
        const goals = list.reduce((s, m) => s + m.home_score + m.away_score, 0);
        const draws = list.filter((m) => m.home_score === m.away_score).length;
        const big = list.slice().sort((x, y) => Math.abs(y.home_score - y.away_score) - Math.abs(x.home_score - x.away_score))[0];
        const lines = [`All ${list.length} matches of Round ${round} are done: ${plural(goals, 'goal')} scored${draws ? `, ${plural(draws, 'draw')}` : ''}.`];
        if (big && big.home_score !== big.away_score) lines.push(`Biggest win: ${name(big.home)} ${big.home_score}-${big.away_score} ${name(big.away)}.`);
        out.push(post(`round-${round}`, {
          tag: 'Round recap', icon: 'list-checks', at: Math.max(...list.map(resultTime)) + 1,
          title: `Round ${round} wrapped up`, content: lines.join(' '),
        }));
      });

    // ---- Table leader ---------------------------------------------------
    const leader = standings[0];
    if (leader && leader.played > 0) {
      const second = standings[1];
      const gap = second ? leader.points - second.points : null;
      const lines = [`${name(leader.player)}${team(leader.player)} leads with ${plural(leader.points, 'point')} from ${plural(leader.played, 'match', 'matches')} (${leader.wins}W ${leader.draws}D ${leader.losses}L, GD ${leader.gd > 0 ? '+' : ''}${leader.gd}).`];
      if (second) lines.push(gap === 0 ? `${name(second.player)} is level on points, separated only by tie-breakers.` : `${name(second.player)} is ${plural(gap, 'point')} behind in 2nd.`);
      out.push(post('leader', {
        tag: 'Table', icon: 'crown', at: lastResultAt + 2,
        title: gap === 0 ? `Tight at the top: ${name(leader.player)} and ${name(second.player)} level` : `${name(leader.player)} tops the table`,
        content: lines.join(' '),
      }));
    }

    // ---- Streaks (from standings form, most recent first) ---------------
    standings.forEach((row) => {
      const form = row.form || [];
      let wins = 0; while (wins < form.length && form[wins] === 'W') wins += 1;
      let unbeaten = 0; while (unbeaten < form.length && form[unbeaten] !== 'L') unbeaten += 1;
      if (wins >= 3) {
        out.push(post(`streak-${row.id}`, {
          tag: 'In form', icon: 'flame', at: lastResultAt + 1,
          title: `${name(row.player)} on a ${wins}-match winning streak`,
          content: `${name(row.player)} has won their last ${wins} matches and sits ${ordinal(row.position)} with ${plural(row.points, 'point')}.`,
        }));
      } else if (unbeaten >= 4) {
        out.push(post(`unbeaten-${row.id}`, {
          tag: 'In form', icon: 'shield', at: lastResultAt + 1,
          title: `${name(row.player)} unbeaten in ${unbeaten}`,
          content: `${name(row.player)} has not lost in their last ${unbeaten} matches.`,
        }));
      }
    });

    // ---- Attack & defence leaders --------------------------------------
    const playedRows = standings.filter((r) => r.played > 0);
    if (results.length >= 3 && playedRows.length >= 2) {
      const attack = playedRows.slice().sort((a, b) => b.gf - a.gf || a.played - b.played)[0];
      const defence = playedRows.slice().sort((a, b) => a.ga / a.played - b.ga / b.played)[0];
      out.push(post('stats', {
        tag: 'Stats', icon: 'bar-chart-3', at: lastResultAt,
        title: `Best attack: ${name(attack.player)} · Best defence: ${name(defence.player)}`,
        content: `${name(attack.player)} has scored ${plural(attack.gf, 'goal')} in ${plural(attack.played, 'match', 'matches')}. ${name(defence.player)} concedes just ${(defence.ga / defence.played).toFixed(1)} per match. ${plural(results.reduce((s, m) => s + m.home_score + m.away_score, 0), 'goal')} scored in total so far.`,
      }));
    }

    // ---- Registration ---------------------------------------------------
    const active = (d.players || []).filter((p) => p.status !== 'rejected').length;
    if (t.registration_open) {
      const left = t.max_players ? Math.max(0, t.max_players - active) : null;
      const newest = approved.reduce((m, p) => Math.max(m, time(p.created_at)), 0);
      out.push(post('registration', {
        type: 'notice', tag: 'Registration', icon: 'user-plus', at: newest || time(t.updated_at) || now,
        title: left === 0 ? 'Registration is full' : left !== null && left <= 3 ? `Only ${plural(left, 'slot')} left: register now` : 'Registration is open',
        content: left === null
          ? `${plural(approved.length, 'player')} confirmed so far. Use Join Now to register your squad.`
          : `${active} / ${t.max_players} places taken.${left ? ' Use Join Now to register your squad.' : ''}`,
      }));
    }

    // ---- New players this week -----------------------------------------
    const fresh = approved.filter((p) => time(p.created_at) > now - 7 * DAY)
      .sort((a, b) => time(b.created_at) - time(a.created_at));
    if (fresh.length) {
      out.push(post(`joined-${fresh[0].id}`, {
        tag: 'Players', icon: 'users', at: time(fresh[0].created_at),
        title: fresh.length === 1 ? `${name(fresh[0])} joins the tournament` : `${fresh.length} new players joined this week`,
        content: fresh.slice(0, 8).map((p) => `${name(p)}${team(p)}`).join(', ') + (fresh.length > 8 ? ` and ${fresh.length - 8} more.` : '.'),
      }));
    }

    // ---- Kick-off / finish ---------------------------------------------
    const startAt = time(t.start_date);
    if (startAt && startAt > now && startAt - now < 7 * DAY) {
      out.push(post('kickoff-soon', {
        type: 'notice', tag: 'Kick-off', icon: 'timer', at: now,
        title: `${t.name} kicks off ${EF.utils.relativeDay(t.start_date) || EF.utils.formatDate(t.start_date, { day: 'numeric', month: 'short' })}`,
        content: `The tournament starts on ${EF.utils.formatDateTime(t.start_date)}. Check the fixtures so you do not miss your first match.`,
      }));
    } else if (startAt && startAt <= now && now - startAt < 2 * DAY && !results.length) {
      out.push(post('kicked-off', {
        tag: 'Kick-off', icon: 'play', at: startAt,
        title: `${t.name} is under way`, content: 'The first matches are on. Follow every result live on the fixtures page.',
      }));
    }

    const allDone = matches.length > 0 && matches.every((m) => scored(m) || m.status === 'postponed') && results.length > 0;
    const ended = t.end_date && time(t.end_date) <= now;
    if (leader && leader.played > 0 && allDone && (ended || matches.every(scored))) {
      const champ = leader.player;
      out.push(post('champion', {
        tag: 'Champion', icon: 'trophy', pinned: true, at: lastResultAt + 3,
        title: `${name(champ)} is the champion!`,
        content: `${name(champ)}${team(champ)} wins ${t.name} with ${plural(leader.points, 'point')} (${leader.wins}W ${leader.draws}D ${leader.losses}L).${standings[1] ? ` ${name(standings[1].player)} finish 2nd${standings[2] ? `, ${name(standings[2].player)} 3rd` : ''}.` : ''}`,
      }));
    }

    return out;
  }

  /** Admin posts + auto posts: pinned first, then newest first. */
  function merge(adminPosts, autoPosts) {
    return [...(adminPosts || []), ...(autoPosts || [])].sort((a, b) => (
      (b.is_pinned === true) - (a.is_pinned === true) || time(b.created_at) - time(a.created_at)
    ));
  }

  EF.autoNews = { generate, merge };
})();

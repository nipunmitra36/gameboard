/* Admin module: inbox for "Message to admin" (footer form on the public site). */
(function () {
  'use strict';
  const { escapeHtml: e, formatDateTime } = EF.utils;
  const ui = EF.ui;
  const admin = EF.admin;
  const api = EF.api;

  const view = { filter: 'all' };

  function card(m) {
    return `
      <article class="msg-card${m.is_read ? '' : ' is-unread'}">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              ${m.is_read ? '' : '<span class="msg-card__dot" aria-label="Unread"></span><span class="font-bold text-neon uppercase tracking-wider">New</span>'}
              <span>${ui.icon('clock', 'w-3.5 h-3.5 inline')} ${e(formatDateTime(m.created_at))}</span>
              ${m.contact ? `<span class="inline-flex items-center gap-1 text-soft">${ui.icon('user-round', 'w-3.5 h-3.5')}${e(m.contact)}</span>` : '<span class="text-subtle">Anonymous</span>'}
              ${m.email ? `<a href="mailto:${e(m.email)}?subject=${encodeURIComponent('Re: ' + (m.title || ''))}" class="inline-flex items-center gap-1 text-neon hover:underline break-all">${ui.icon('mail', 'w-3.5 h-3.5')}${e(m.email)}</a>` : ''}
              ${m.page ? `<span class="text-subtle">· from ${e(m.page)}</span>` : ''}
            </div>
            <h3 class="font-display text-xl font-bold text-white mt-2 break-words">${e(m.title)}</h3>
            <p class="msg-card__body text-sm text-soft leading-relaxed mt-1.5">${e(m.message)}</p>
          </div>
          <div class="flex shrink-0 gap-2">
            <button type="button" class="btn btn-ghost btn-xs" data-toggle-read="${e(m.id)}">${ui.icon(m.is_read ? 'mail' : 'mail-open', '')}${m.is_read ? 'Mark unread' : 'Mark read'}</button>
            <button type="button" class="btn btn-ghost btn-xs !text-[#ff83c3]" data-delete="${e(m.id)}">${ui.icon('trash-2', '')}Delete</button>
          </div>
        </div>
      </article>`;
  }

  admin.register('messages', {
    title: 'Messages',

    render(el) {
      el.innerHTML = `
        <section class="glass p-5 sm:p-6">
          ${admin.panelHead('Messages', 'Sent by visitors from the floating “Message to admin” button',
            `<button type="button" class="btn btn-ghost btn-sm" data-read-all>${ui.icon('check-check', '')}Mark all read</button>`)}
          <div class="flex flex-wrap gap-2 mb-4" data-filters>
            <button type="button" class="chip is-active" data-filter="all">All<span class="chip__count" data-count="all">·</span></button>
            <button type="button" class="chip" data-filter="unread">Unread<span class="chip__count" data-count="unread">·</span></button>
          </div>
          <div class="grid gap-3" data-msg-list>${ui.state.skeleton(3, 'h-24')}</div>
        </section>`;

      const host = el.querySelector('[data-msg-list]');
      let items = [];

      const draw = () => {
        const unread = items.filter((m) => !m.is_read);
        el.querySelector('[data-count="all"]').textContent = items.length;
        el.querySelector('[data-count="unread"]').textContent = unread.length;
        el.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('is-active', b.dataset.filter === view.filter));
        const list = view.filter === 'unread' ? unread : items;
        host.innerHTML = list.length
          ? list.map(card).join('')
          : ui.state.empty({
            icon: 'inbox',
            title: view.filter === 'unread' ? 'No unread messages' : 'No messages yet',
            message: 'Visitors can write to you with the round mail button at the bottom-right of the site.',
          });
        ui.icons();
      };

      api.admin.listMessages().then((rows) => {
        if (!host.isConnected) return;
        items = rows;
        draw();
      }).catch((err) => {
        console.error(err);
        if (!host.isConnected) return;
        const raw = String((err && (err.message || err)) || '');
        const missing = /admin_messages/i.test(raw) && /(find|exist|relation|schema)/i.test(raw);
        host.innerHTML = ui.state.error({
          message: missing ? 'The messages table is missing. Run supabase/setup_all.sql in the Supabase SQL Editor, then reload.' : api.friendlyError(err),
          retry: false,
        });
        ui.icons();
      });

      el.addEventListener('click', async (ev) => {
        const filter = ev.target.closest('[data-filter]');
        if (filter) { view.filter = filter.dataset.filter; draw(); return; }

        if (ev.target.closest('[data-read-all]')) {
          const ids = items.filter((m) => !m.is_read).map((m) => m.id);
          if (!ids.length) { ui.toast('No unread messages.', 'info'); return; }
          await admin.mutate(() => api.admin.setMessagesRead(ids, true), { success: `${EF.utils.plural(ids.length, 'message')} marked read.`, button: ev.target.closest('[data-read-all]'), label: '' });
          return;
        }

        const toggle = ev.target.closest('[data-toggle-read]');
        if (toggle) {
          const m = items.find((x) => x.id === toggle.dataset.toggleRead);
          if (m) await admin.mutate(() => api.admin.setMessagesRead([m.id], !m.is_read), { success: m.is_read ? 'Marked unread.' : 'Marked read.', button: toggle, label: '' });
          return;
        }

        const del = ev.target.closest('[data-delete]');
        if (!del) return;
        const m = items.find((x) => x.id === del.dataset.delete);
        if (!m) return;
        const ok = await ui.confirm({ title: 'Delete message?', message: `"${m.title}" will be removed permanently.`, confirmText: 'Delete' });
        if (ok) await admin.mutate(() => api.admin.deleteMessages([m.id]), { success: 'Message deleted.' });
      });
    },
  });
})();

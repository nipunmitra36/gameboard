/* Public News & Notices page. */
EF.boot(async function newsPage() {
  'use strict';
  const { qs, escapeHtml: e, formatDateTime } = EF.utils;
  const ui = EF.ui;
  const list = qs('#news-list');

  function render(posts) {
    if (!posts.length) {
      list.innerHTML = `<div class="glass">${ui.state.empty({ icon: 'newspaper', title: 'No updates yet', message: 'Tournament news and notices will appear here.' })}</div>`;
      ui.icons();
      return;
    }

    list.innerHTML = posts.map((post) => `
      <article class="glass p-5 sm:p-7">
        <div class="flex flex-wrap items-center gap-2">
          ${ui.newsBadges(post)}
          <time class="text-xs text-muted">${e(formatDateTime(post.created_at))}</time>
        </div>
        <h2 class="font-display text-2xl sm:text-3xl font-bold text-white mt-4">${e(post.title)}</h2>
        <p class="text-soft leading-relaxed whitespace-pre-line mt-3">${e(post.content)}</p>
      </article>`).join('');
    ui.icons();
  }

  async function load({ silent = false } = {}) {
    if (!silent) list.innerHTML = ui.state.skeleton(3, 'h-36');
    try {
      // Admin posts plus stories generated from the tournament data. If the data
      // cannot load, the admin posts still show.
      const [posts, data] = await Promise.all([
        EF.api.getPublicNews(),
        EF.api.loadPublicData().catch((err) => { console.warn('Auto news skipped:', err); return null; }),
      ]);
      const auto = EF.autoNews && (window.EF_CONFIG || {}).AUTO_NEWS !== false ? EF.autoNews.generate(data) : [];
      render(EF.autoNews ? EF.autoNews.merge(posts, auto) : posts);
      return true;
    } catch (err) {
      console.error(err);
      list.innerHTML = `<div class="glass">${ui.state.error({ message: EF.api.friendlyError(err) })}</div>`;
      ui.icons();
      return false;
    }
  }

  document.addEventListener('ef:retry', () => load());
  if (await load()) {
    EF.api.watch({ key: 'news', tables: ['news_posts', 'matches', 'tournaments', 'players'], onChange: () => load({ silent: true }) });
  }
});

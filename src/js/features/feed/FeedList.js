import {
  apiFetch,
  avatarUrl,
  escapeHtml,
  formatRelativeDate,
  formatShortDate,
  plural,
  requireAuthOrPrompt,
  stripBBCode,
} from '../../api.js';

const ICONS = {
  like: '<svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.46 21.08C3.86 21.08 3.56 21.08 3.3 21.01C2.96 20.92 2.64 20.74 2.39 20.49C2.14 20.24 1.96 19.92 1.87 19.58C1.81 19.34 1.81 19.03 1.81 18.43V12.88C1.81 12.28 1.81 11.97 1.87 11.72C1.96 11.38 2.14 11.06 2.39 10.81C2.64 10.56 2.96 10.38 3.3 10.29C3.55 10.23 3.85 10.23 4.46 10.23L4.75 10.24C4.83 10.26 4.91 10.31 4.97 10.37C5.03 10.44 5.08 10.51 5.1 10.6C5.11 10.65 5.12 10.75 5.12 10.89V20.42C5.12 20.55 5.11 20.65 5.1 20.71C5.08 20.79 5.03 20.87 4.97 20.93C4.91 20.99 4.83 21.04 4.75 21.06C4.68 21.08 4.61 21.08 4.45 21.08M13.45 21.07H9.92C8.97 21.07 8.5 21.07 8.21 20.79C7.91 20.49 7.91 20.02 7.91 19.08V10.93C7.91 10.4 7.91 10.13 7.97 9.89C8.03 9.65 8.17 9.39 8.45 8.86C8.8 8.19 9.23 7.3 9.43 6.57C9.59 6.04 9.66 5.46 9.69 4.92C9.74 3.9 9.77 3.39 10.1 3.12C10.43 2.83 10.81 2.88 11.57 2.97C12.45 3.07 13.4 3.38 13.87 4.17C14.4 5.07 14.42 6.37 14.27 7.54C14.1 8.92 14.02 9.61 14.32 9.94C14.62 10.27 15.23 10.28 16.47 10.28H17.27C20.06 10.28 21.45 10.28 22.04 11.19C22.63 12.11 22.06 13.38 20.92 15.92L20.73 16.34C19.71 18.64 19.19 19.78 18.2 20.42C17.21 21.06 15.96 21.07 13.45 21.07Z" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  comment: '<svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 19C17.771 19 19.657 19 20.828 17.828C21.999 16.656 22 14.771 22 11C22 7.229 22 5.343 20.828 4.172C19.656 3.001 17.771 3 14 3H10C6.229 3 4.343 3 3.172 4.172C2.001 5.344 2 7.229 2 11C2 14.771 2 16.657 3.172 17.828C3.825 18.482 4.7 18.771 6 18.898" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 19C12.764 19 11.402 19.5 10.159 20.145C8.161 21.182 7.162 21.701 6.67 21.37C6.178 21.039 6.271 20.015 6.458 17.966L6.5 17.5" stroke-width="2" stroke="currentColor" stroke-linecap="round"/></svg>',
  repost: '<svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 18.5H12.5C15.787 18.5 17.431 18.5 18.538 17.592C18.741 17.425 18.925 17.241 19.092 17.038C20 15.93 20 14.288 20 11M16 5.5H11.5C8.213 5.5 6.569 5.5 5.462 6.408C5.26 6.574 5.074 6.76 4.908 6.962C4 8.07 4 9.712 4 13" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 2C13.5 2 17 4.578 17 5.5C17 6.422 13.5 9 13.5 9M10.5 15C10.5 15 7 17.578 7 18.5C7 19.422 10.5 22 10.5 22" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bookmark: '<svg class="post-card__action-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.5h12v16l-6-4.2-6 4.2v-16Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

class FeedList {
  static instance = null;

  constructor() {
    if (FeedList.instance) return FeedList.instance;
    FeedList.instance = this;

    this.listElement = document.querySelector('[data-feed-list]');
    if (!this.listElement) return;

    this.emptyElement = document.querySelector('[data-feed-empty]');
    this.sentinel = document.querySelector('[data-scroll-sentinel]');
    this.loaderText = document.querySelector('[data-loader-text]');

    const params = new URLSearchParams(window.location.search);
    this.state = {
      sort: this.getSavedSort(),
      category: params.get('category') || this.getSavedTopic(),
      query: params.get('q') || '',
      filter: params.get('filter') || '',
      tag: params.get('tag') || '',
      author: params.get('author') || '',
      page: 1,
      limit: 10,
      hasMore: false,
      loading: false,
    };

    this.bindEvents();
    this.setupInfiniteScroll();
    this.fetchThreads({ reset: true });
  }

  getSavedSort() {
    try {
      const s = localStorage.getItem('feed-sort-mode');
      return ['new', 'old', 'popular'].includes(s) ? s : 'new';
    } catch {
      return 'new';
    }
  }

  getSavedTopic() {
    try {
      return localStorage.getItem('feed-topic') || 'all';
    } catch {
      return 'all';
    }
  }

  async fetchThreads({ reset = false } = {}) {
    if (this.state.loading) return;
    if (!reset && !this.state.hasMore) return;

    if (reset) {
      this.state.page = 1;
    }

    this.state.loading = true;
    this.updateLoaderUI(true);

    const qs = new URLSearchParams({
      sort: this.state.sort,
      page: String(this.state.page),
      limit: String(this.state.limit),
    });
    if (this.state.category && this.state.category !== 'all') qs.set('category', this.state.category);
    if (this.state.query) qs.set('q', this.state.query);
    if (this.state.filter) qs.set('filter', this.state.filter);
    if (this.state.tag) qs.set('tag', this.state.tag);
    if (this.state.author) qs.set('author', this.state.author);

    try {
      const data = await apiFetch(`/api/threads?${qs.toString()}`);
      const threads = data?.threads || [];
      const meta = data?.meta || {};

      this.state.hasMore = Boolean(meta.has_more);
      if (reset) {
        this.listElement.innerHTML = '';
      }

      if (threads.length > 0) {
        const frag = document.createDocumentFragment();
        threads.forEach((th) => frag.appendChild(this.buildCard(th)));
        this.listElement.appendChild(frag);
        this.state.page += 1;
      }

      this.updateEmptyState(this.listElement.children.length === 0);
      document.dispatchEvent(new CustomEvent('feed:loaded', { detail: { meta, threads } }));
    } catch (err) {
      if (reset) {
        this.listElement.innerHTML = '';
        this.updateEmptyState(true, err.message || 'Не удалось загрузить ленту.');
      }
    } finally {
      this.state.loading = false;
      this.updateLoaderUI(false);
    }
  }

  updateLoaderUI(loading) {
    if (!this.sentinel) return;
    if (loading) {
      this.sentinel.hidden = false;
      if (this.loaderText) this.loaderText.textContent = 'Подгрузка статей...';
      return;
    }
    this.sentinel.hidden = !this.state.hasMore;
  }

  updateEmptyState(isEmpty, customText = '') {
    if (!this.emptyElement) return;
    this.emptyElement.hidden = !isEmpty;
    if (!isEmpty) return;
    if (customText) {
      this.emptyElement.textContent = customText;
      return;
    }
    if (this.state.query) {
      this.emptyElement.textContent = `По запросу «${this.state.query}» ничего не найдено.`;
    } else if (this.state.filter === 'my') {
      this.emptyElement.textContent = 'Вы ещё не создали ни одной темы. Нажмите «Создать тему», чтобы добавить первую.';
    } else if (this.state.filter === 'bookmarks') {
      this.emptyElement.textContent = 'В закладках пусто. Добавьте тему в закладки, и она появится здесь.';
    } else {
      this.emptyElement.textContent = 'В этом разделе пока нет опубликованных тем.';
    }
  }

  buildCard(th) {
    const article = document.createElement('article');
    article.className = 'post-card';
    if (th.is_pinned) article.classList.add('is-pinned');
    if (th.likes_count >= 50 || th.views_count >= 2000) article.classList.add('is-hot');
    article.dataset.postId = String(th.id);
    article.dataset.authorId = String(th.author_id);
    article.dataset.following = String(Boolean(th.is_following_author));
    article.dataset.topic = th.category?.name || '';

    const author = th.author || {};
    const authorName = author.display_name || author.username || 'Пользователь';
    const ava = avatarUrl(author);
    const createdStr = formatShortDate(th.created_at);
    const bumpedStr = formatShortDate(th.bumped_at);
    const showBump = bumpedStr && bumpedStr !== createdStr;
    const statusBadge = th.status === 'scheduled'
      ? `<span class="post-card__topic" style="color:var(--pc-amber);border-color:rgba(245,166,35,.4);background:rgba(245,166,35,.1);">Отложена</span>`
      : '';

    const plainBody = stripBBCode(th.content || '');
    const spoilerMatch = String(th.content || '').match(/\[spoiler(?:=([^\]]+))?\]([\s\S]*?)\[\/spoiler\]/i);
    const spoilerHTML = spoilerMatch
      ? `<details class="post-card__spoiler">
           <summary class="post-card__spoiler-summary">${escapeHtml(spoilerMatch[1] || 'Спойлер / детали')}</summary>
           <div class="post-card__spoiler-content">${escapeHtml(stripBBCode(spoilerMatch[2]).slice(0, 220))}</div>
         </details>`
      : '';

    const isLong = plainBody.length > 180;
    const expandBtn = isLong
      ? `<button class="post-card__expand" type="button" data-post-expand>Нажмите, чтобы раскрыть...</button>`
      : '';

    const lastCommentHTML = th.last_comment
      ? `<div class="post-card__comment-preview">
           <img class="post-card__comment-preview-avatar" src="${escapeHtml(avatarUrl(th.last_comment.author))}" alt="" width="24" height="24" />
           <div class="post-card__comment-preview-content">
             <div class="post-card__comment-preview-head">
               <span class="post-card__comment-preview-author">${escapeHtml(th.last_comment.author?.display_name || th.last_comment.author?.username || '')}</span>
               <span class="post-card__comment-preview-time">${escapeHtml(formatRelativeDate(th.last_comment.created_at))}</span>
             </div>
             <p class="post-card__comment-preview-text">${escapeHtml(stripBBCode(th.last_comment.content))}</p>
           </div>
         </div>`
      : '';

    const viewsText = `${Number(th.views_count || 0).toLocaleString('ru-RU')} ${plural(th.views_count, 'просмотр', 'просмотра', 'просмотров')}`;

    article.innerHTML = `
      <div class="post-card__header">
        <div class="post-card__author">
          <a class="post-card__author-link" href="profile.html?user=${encodeURIComponent(author.username || '')}">
            <img class="post-card__avatar" src="${escapeHtml(ava)}" alt="Аватар ${escapeHtml(authorName)}" width="22" height="22" />
            <span class="post-card__username">${escapeHtml(authorName)}</span>
          </a>
          <span class="post-card__topic">${escapeHtml(th.category?.name || '')}</span>
          ${statusBadge}
        </div>
        <div class="post-card__meta">
          <time class="post-card__date" datetime="${escapeHtml(th.created_at)}">${escapeHtml(createdStr)}${showBump ? ` <small>(поднята ${escapeHtml(bumpedStr)})</small>` : ''}</time>
        </div>
      </div>
      <div class="post-card__body">
        <h2 class="post-card__title">
          <a class="post-card__title-link" href="post.html?id=${th.id}">${escapeHtml(th.title)}</a>
        </h2>
        <p class="post-card__excerpt">${escapeHtml(plainBody)}</p>
        ${spoilerHTML}
        ${expandBtn}
      </div>
      <div class="post-card__footer">
        <div class="post-card__actions">
          <button class="post-card__action ${th.is_liked ? 'is-active' : ''}" type="button" data-action="like" aria-pressed="${Boolean(th.is_liked)}" aria-label="Нравится">
            ${ICONS.like}
            <span class="post-card__action-count" data-likes-count>${th.likes_count || 0}</span>
          </button>
          <button class="post-card__action" type="button" data-action="comment" aria-label="Открыть комментарии">
            ${ICONS.comment}
            <span class="post-card__action-count" data-comments-count>${th.comments_count || 0}</span>
          </button>
          <button class="post-card__action ${th.is_reposted ? 'is-active' : ''}" type="button" data-action="repost" aria-pressed="${Boolean(th.is_reposted)}" aria-label="Поделиться">
            ${ICONS.repost}
            <span class="post-card__action-count" data-reposts-count>${th.reposts_count || 0}</span>
          </button>
          <button class="post-card__action ${th.is_bookmarked ? 'is-active' : ''}" type="button" data-action="bookmark" aria-pressed="${Boolean(th.is_bookmarked)}" aria-label="В закладки" title="В закладки">
            ${ICONS.bookmark}
          </button>
        </div>
        <div class="post-card__stats">
          <span class="post-card__views" data-views-count>${viewsText}</span>
        </div>
      </div>
      ${lastCommentHTML}`;

    return article;
  }

  setupInfiniteScroll() {
    if (!this.sentinel || !('IntersectionObserver' in window)) return;
    this.io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && this.state.hasMore && !this.state.loading) {
        this.fetchThreads({ reset: false });
      }
    }, { rootMargin: '160px' });
    this.io.observe(this.sentinel);
  }

  async handleCardAction(btn, card) {
    const action = btn.dataset.action;
    const threadId = card.dataset.postId;

    if (action === 'comment') {
      window.location.href = `post.html?id=${encodeURIComponent(threadId)}#comments`;
      return;
    }

    if (!requireAuthOrPrompt(action)) return;

    if (action === 'like' || action === 'repost' || action === 'bookmark') {
      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}/${action}`, {
          method: 'POST',
        });
        btn.classList.toggle('is-active', Boolean(res.active));
        btn.setAttribute('aria-pressed', String(Boolean(res.active)));
        if (action === 'like') {
          const el = btn.querySelector('[data-likes-count]');
          if (el) el.textContent = String(res.count);
        } else if (action === 'repost') {
          const el = btn.querySelector('[data-reposts-count]');
          if (el) el.textContent = String(res.count);
        } else if (action === 'bookmark') {
          if (this.state.filter === 'bookmarks' && !res.active) {
            card.remove();
            this.updateEmptyState(this.listElement.children.length === 0);
          }
          document.dispatchEvent(new CustomEvent('feed:refresh-meta'));
        }
      } catch (err) {
        if (err.status === 401) requireAuthOrPrompt(action);
      }
    }
  }

  bindEvents() {
    this.listElement.addEventListener('click', (event) => {
      const expandBtn = event.target.closest('[data-post-expand]');
      if (expandBtn) {
        const card = expandBtn.closest('.post-card');
        if (!card) return;
        const expanded = card.classList.toggle('is-expanded');
        expandBtn.textContent = expanded ? 'Свернуть' : 'Нажмите, чтобы раскрыть...';
        return;
      }

      const actionBtn = event.target.closest('[data-action]');
      if (actionBtn) {
        const card = actionBtn.closest('.post-card');
        if (card) this.handleCardAction(actionBtn, card);
      }
    });

    document.addEventListener('feed:sort-change', (e) => {
      this.state.sort = e.detail?.sort || 'new';
      this.fetchThreads({ reset: true });
    });

    document.addEventListener('feed:topic-change', (e) => {
      this.state.category = e.detail?.topic || 'all';
      this.state.filter = '';
      this.state.tag = '';
      this.fetchThreads({ reset: true });
    });

    document.addEventListener('feed:view-change', (e) => {
      this.state.filter = e.detail?.view || '';
      if (this.state.filter) this.state.category = 'all';
      this.fetchThreads({ reset: true });
    });

    document.addEventListener('feed:search', (e) => {
      this.state.query = e.detail?.query ?? '';
      this.fetchThreads({ reset: true });
    });

    document.addEventListener('feed:post-created', () => {
      this.fetchThreads({ reset: true });
    });

    document.addEventListener('auth:changed', () => {
      this.fetchThreads({ reset: true });
    });
  }
}

export default FeedList;

class FeedCollections {
  static instance = null;

  selectors = {
    sidebar: '[data-sidebar]',
    sidebarFallback: '.sidebar',
    viewLink: '[data-feed-filter]',
    topicLink: '[data-topic]',
    list: '[data-feed-list]',
    listFallback: '.feed__list',
    card: '.post-card',
    likeButton: '[data-action="like"]',
    likesCount: '[data-likes-count]',
    username: '.post-card__username',
    search: '[data-feed-search]',
    empty: '[data-feed-empty]',
    feedTitle: '.feed-controls__title',
    count: '.sidebar__link-count',
  };

  stateClasses = {
    isActive: 'is-active',
    isViewHidden: 'is-view-hidden',
  };

  viewLabels = {
    my: 'Мои темы',
    bookmarks: 'Закладки',
  };

  constructor() {
    if (FeedCollections.instance) return FeedCollections.instance;
    FeedCollections.instance = this;

    this.sidebarElement = document.querySelector(this.selectors.sidebar)
      || document.querySelector(this.selectors.sidebarFallback);
    this.listElement = document.querySelector(this.selectors.list)
      || document.querySelector(this.selectors.listFallback);

    if (!this.sidebarElement || !this.listElement) {
      console.warn('[FeedCollections] Не найден sidebar или feed__list — коллекции не запущены.');
      return;
    }

    this.searchInput = document.querySelector(this.selectors.search);
    this.emptyElement = document.querySelector(this.selectors.empty);
    this.titleElement = document.querySelector(this.selectors.feedTitle);
    this.defaultTitle = this.titleElement?.textContent.trim() || 'Лента статей';
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.view = 'all';
    this.pendingTimer = null;
    this.pendingFrame = null;

    this.injectStyles();
    this.normalizeViewLinks();
    this.ensureCountBadges();
    this.syncCards({ animate: false });
    this.observeList();
    this.bindEvents();
  }

  /* ---------- Скрытие карточек в режиме коллекции ---------- */

  injectStyles() {
    if (document.getElementById('feed-collections-style')) return;
    const style = document.createElement('style');
    style.id = 'feed-collections-style';
    style.textContent = '.post-card.is-view-hidden { display: none !important; }';
    document.head.appendChild(style);
  }

  normalizeViewLinks() {
    this.viewLinks = new Map();

    this.sidebarElement.querySelectorAll('.sidebar__link').forEach((link) => {
      const label = link.querySelector('.sidebar__link-text')?.textContent.trim().toLowerCase()
        || link.textContent.trim().toLowerCase();

      let view = link.dataset.feedFilter;
      if (!view && /^мои темы/.test(label)) view = 'my';
      if (!view && /^закладки/.test(label)) view = 'bookmarks';
      if (view !== 'my' && view !== 'bookmarks') return;

      link.removeAttribute('data-topic');
      link.dataset.feedFilter = view;
      link.setAttribute('aria-pressed', 'false');
      this.viewLinks.set(view, link);
    });
  }

  ensureCountBadges() {
    this.viewLinks.forEach((link) => {
      if (link.querySelector(this.selectors.count)) return;
      const badge = document.createElement('span');
      badge.className = 'sidebar__link-count';
      badge.textContent = '0';
      link.appendChild(badge);
    });
  }

  /* ---------- Лайки: состояние приходит с сервера (data-liked) ---------- */

  getCards() {
    return [...this.listElement.querySelectorAll(this.selectors.card)];
  }

  readNumber(element) {
    if (!element) return 0;
    const value = parseInt(element.textContent.replace(/\D/g, ''), 10);
    return Number.isFinite(value) ? value : 0;
  }

  isLiked(card) {
    return card.dataset.liked === 'true';
  }

  prepareCard(card) {
    const likeButton = card.querySelector(this.selectors.likeButton);
    const countElement = card.querySelector(this.selectors.likesCount);

    // Базу лайков и факт лайка берём из разметки, которую отдал сервер
    if (card.dataset.baseLikes === undefined) {
      const serverLiked = card.dataset.liked === 'true'
        || likeButton?.getAttribute('aria-pressed') === 'true';
      const rendered = this.readNumber(countElement);
      card.dataset.baseLikes = String(Math.max(0, rendered - (serverLiked ? 1 : 0)));
      card.dataset.liked = String(serverLiked);
    }

    this.paintLike(card);
  }

  paintLike(card) {
    const liked = this.isLiked(card);
    const likeButton = card.querySelector(this.selectors.likeButton);
    const countElement = card.querySelector(this.selectors.likesCount);

    likeButton?.setAttribute('aria-pressed', String(liked));
    likeButton?.classList.toggle(this.stateClasses.isActive, liked);
    if (countElement) {
      countElement.textContent = String(Number(card.dataset.baseLikes) + (liked ? 1 : 0));
    }
  }

  onLikeClick = (event) => {
    const button = event.target.closest(this.selectors.likeButton);
    if (!button || !this.listElement.contains(button)) return;

    const card = button.closest(this.selectors.card);
    const id = String(card?.dataset.postId || '');
    if (!card || !id) return;

    this.prepareCard(card);
    const liked = !this.isLiked(card);
    card.dataset.liked = String(liked);
    this.paintLike(card);

    // Событие-контракт для серверного слоя: API слушает его и пишет в базу.
    // При отказе сервера достаточно диспатчнуть feed:like-rejected — состояние откатится.
    document.dispatchEvent(new CustomEvent('feed:like-changed', {
      detail: { id, liked },
    }));

    this.updateCounts();
    if (this.view === 'bookmarks') {
      this.applyView({ animate: true });
      this.updateEmpty();
    }
  };

  onLikeRejected = (event) => {
    const id = String(event.detail?.id ?? '');
    const rejected = Boolean(event.detail?.liked);
    const card = this.listElement.querySelector(`[data-post-id="${id}"]`);
    if (!card) return;

    card.dataset.liked = String(!rejected);
    this.paintLike(card);
    this.updateCounts();
    if (this.view === 'bookmarks') {
      this.applyView({ animate: false });
      this.updateEmpty();
    }
  };

  /* ---------- Коллекции ---------- */

  isMine(card) {
    if (String(card.dataset.authorId) === '0') return true;
    return card.querySelector(this.selectors.username)?.textContent.trim() === 'Вы';
  }

  matchesView(card) {
    if (this.view === 'my') return this.isMine(card);
    if (this.view === 'bookmarks') return this.isLiked(card);
    return true;
  }

  applyView({ animate = true } = {}) {
    const newlyShown = [];

    this.getCards().forEach((card) => {
      const show = this.matchesView(card);
      const wasHidden = card.classList.contains(this.stateClasses.isViewHidden);
      card.classList.toggle(this.stateClasses.isViewHidden, !show);
      if (show && wasHidden) newlyShown.push(card);
    });

    if (animate && !this.reduceMotion.matches) {
      newlyShown.forEach((card, index) => {
        card.animate(
          [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 220, delay: index * 40, easing: 'ease-out', fill: 'backwards' },
        );
      });
    }
  }

  setView(view, link) {
    if (view !== 'all') {
      const allLink = this.sidebarElement.querySelector('[data-topic="all"]');
      if (allLink && !allLink.classList.contains(this.stateClasses.isActive)) {
        allLink.click();
      }
    }

    this.view = view;

    this.sidebarElement.querySelectorAll('.sidebar__link').forEach((item) => {
      const isActive = item === link;
      item.classList.toggle(this.stateClasses.isActive, isActive);
      if (item.hasAttribute('data-topic') || item.hasAttribute('data-feed-filter')) {
        item.setAttribute('aria-pressed', String(isActive));
      }
    });

    if (this.titleElement) {
      this.titleElement.textContent = view === 'all'
        ? this.defaultTitle
        : this.viewLabels[view];
    }

    this.applyView();
    this.updateEmpty();
    this.updateCounts();

    document.dispatchEvent(new CustomEvent('feed:view-changed', {
      detail: { view },
    }));
  }

  /* ---------- Пустое состояние и счётчики ---------- */

  fullyVisibleCards() {
    return this.getCards().filter((card) =>
      !card.hidden && !card.classList.contains(this.stateClasses.isViewHidden)
    );
  }

  updateEmpty() {
    if (!this.emptyElement || this.view === 'all') return;

    const cards = this.getCards();
    const visible = this.fullyVisibleCards().length;
    const query = (this.searchInput?.value ?? '').trim();
    const showEmpty = cards.length > 0 && visible === 0;

    this.emptyElement.hidden = !showEmpty;
    if (!showEmpty) return;

    if (query) {
      this.emptyElement.textContent = `По запросу «${query}» ничего не найдено в разделе «${this.viewLabels[this.view]}».`;
    } else if (this.view === 'my') {
      this.emptyElement.textContent = 'Вы ещё не создали ни одной темы. Нажмите «Создать тему», чтобы добавить первую.';
    } else {
      this.emptyElement.textContent = 'В закладках пусто. Лайкните тему, и она появится здесь.';
    }
  }

  updateCounts() {
    const cards = this.getCards();
    const totals = {
      my: cards.filter((card) => this.isMine(card)).length,
      bookmarks: cards.filter((card) => this.isLiked(card)).length,
    };

    this.viewLinks.forEach((link, view) => {
      const badge = link.querySelector(this.selectors.count);
      if (badge) badge.textContent = String(totals[view]);
    });
  }

  /* ---------- Синхронизация с лентой ---------- */

  syncCards({ animate = false } = {}) {
    this.getCards().forEach((card) => this.prepareCard(card));
    this.applyView({ animate });
    this.updateEmpty();
    this.updateCounts();
  }

  scheduleSync() {
    clearTimeout(this.pendingTimer);
    this.pendingTimer = setTimeout(() => this.syncCards(), 60);
  }

  scheduleEmpty() {
    if (this.pendingFrame) cancelAnimationFrame(this.pendingFrame);
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = null;
      this.updateEmpty();
      if (this.view !== 'all' && this.titleElement) {
        this.titleElement.textContent = this.viewLabels[this.view];
      }
    });
  }

  observeList() {
    this.observer = new MutationObserver((mutations) => {
      const structural = mutations.some((mutation) =>
        [...mutation.addedNodes].some((node) =>
          node.nodeType === 1
          && (node.matches?.(this.selectors.card) || node.querySelector?.(this.selectors.card))
        )
      );
      if (structural) this.scheduleSync();
    });
    this.observer.observe(this.listElement, { childList: true });
  }

  /* ---------- События ---------- */

  onSidebarClick = (event) => {
    const viewLink = event.target.closest(this.selectors.viewLink);
    if (viewLink && this.sidebarElement.contains(viewLink)) {
      const view = viewLink.dataset.feedFilter;
      if (view === this.view) return;
      this.setView(view, viewLink);
      return;
    }

    const topicLink = event.target.closest(this.selectors.topicLink);
    if (topicLink && this.view !== 'all') {
      this.view = 'all';
      this.applyView({ animate: false });
      if (this.titleElement) this.titleElement.textContent = this.defaultTitle;
      this.updateCounts();
    }
  };

  bindEvents() {
    this.sidebarElement.addEventListener('click', this.onSidebarClick);
    this.listElement.addEventListener('click', this.onLikeClick);

    document.addEventListener('feed:like-rejected', this.onLikeRejected);
    document.addEventListener('feed:filtered', this.scheduleEmpty);
    document.addEventListener('feed:search', this.scheduleEmpty);
    document.addEventListener('feed:post-created', this.scheduleSync);
    this.searchInput?.addEventListener('input', this.scheduleEmpty);
  }
}

/* Автозапуск: работает даже без импорта в main.js. */
const boot = () => new FeedCollections();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default FeedCollections;
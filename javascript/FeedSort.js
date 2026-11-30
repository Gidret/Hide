class FeedSort {
  static instance = null;

  selectors = {
    root: '[data-feed-controls]',
    rootFallback: '.feed-controls',
    sortButton: '[data-sort]',
    sortButtonFallback: '.feed-controls__sort-btn',
    list: '[data-feed-list]',
    listFallback: '.feed__list',
    card: '.post-card',
    date: 'time[datetime]',
    dateFallback: '.post-card__date',
    likes: '[data-likes-count]',
    comments: '[data-comments-count]',
    reposts: '[data-reposts-count]',
    views: '[data-views-count]',
  };

  stateClasses = { isActive: 'is-active' };
  modes = ['new', 'old', 'popular'];
  storageKey = 'feed-sort-mode';

  comparators = {
    new: (a, b) => b.timestamp - a.timestamp || b.id - a.id,
    old: (a, b) => a.timestamp - b.timestamp || a.id - b.id,
    popular: (a, b) => b.popularity - a.popularity || b.timestamp - a.timestamp,
  };

  constructor() {
    if (FeedSort.instance) return FeedSort.instance;
    FeedSort.instance = this;

    this.rootElement = document.querySelector(this.selectors.root)
      || document.querySelector(this.selectors.rootFallback);
    this.listElement = document.querySelector(this.selectors.list)
      || document.querySelector(this.selectors.listFallback);

    if (!this.rootElement || !this.listElement) {
      console.warn('[FeedSort] Не найден .feed-controls или .feed__list — сортировка не запущена.');
      return;
    }

    this.normalizeButtons();
    this.mode = this.restoreMode();
    this.isReordering = false;
    this.pendingTimer = null;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.observeList();
    this.applySort(this.mode, { animate: false, persist: false });
    this.bindEvents();
  }

  /* ---------- Кнопки: работаем даже без data-sort ---------- */

  normalizeButtons() {
    let buttons = [...this.rootElement.querySelectorAll(this.selectors.sortButton)];

    if (!buttons.length) {
      buttons = [...this.rootElement.querySelectorAll(this.selectors.sortButtonFallback)];
      buttons.forEach((button) => {
        const text = button.textContent.toLowerCase();
        button.dataset.sort = text.includes('старые') ? 'old'
          : text.includes('популяр') ? 'popular'
          : 'new';
      });
    }

    this.sortButtons = buttons;
  }

  updateButtons() {
    this.sortButtons.forEach((button) => {
      const isActive = button.dataset.sort === this.mode;
      button.classList.toggle(this.stateClasses.isActive, isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  }

  /* ---------- Режим ---------- */

  restoreMode() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      return this.modes.includes(saved) ? saved : 'new';
    } catch {
      return 'new';
    }
  }

  persistMode() {
    try {
      localStorage.setItem(this.storageKey, this.mode);
    } catch { /* приватный режим */ }
  }

  /* ---------- Метрики ---------- */

  getCards() {
    return [...this.listElement.querySelectorAll(this.selectors.card)];
  }

  readNumber(element) {
    if (!element) return 0;
    const value = parseInt(element.textContent.replace(/\D/g, ''), 10);
    return Number.isFinite(value) ? value : 0;
  }

  getTimestamp(card) {
    const dateElement = card.querySelector(this.selectors.date)
      || card.querySelector(this.selectors.dateFallback);
    if (!dateElement) return 0;

    const iso = dateElement.getAttribute('datetime');
    if (iso) {
      const parsed = Date.parse(iso);
      if (Number.isFinite(parsed)) return parsed;
    }

    // Фолбэк: дата из видимого текста «27.11.2026»
    const match = dateElement.textContent.match(/(\d{2})\.(\d{2})\.(\d{4})/);
    return match ? Date.parse(`${match[3]}-${match[2]}-${match[1]}`) || 0 : 0;
  }

  getMetrics(card) {
    const likes = this.readNumber(card.querySelector(this.selectors.likes));
    const comments = this.readNumber(card.querySelector(this.selectors.comments));
    const reposts = this.readNumber(card.querySelector(this.selectors.reposts));
    const views = this.readNumber(card.querySelector(this.selectors.views));

    return {
      timestamp: this.getTimestamp(card),
      id: Number(card.dataset.postId) || 0,
      popularity: likes * 10 + comments * 5 + reposts * 8 + views * 0.1,
    };
  }

  /* ---------- Сортировка ---------- */

  applySort = (mode, { animate = true, persist = true } = {}) => {
    if (!this.modes.includes(mode)) return;

    this.mode = mode;
    this.updateButtons();
    if (persist) this.persistMode();

    const cards = this.getCards();

    if (cards.length < 2) {
      if (animate && cards[0] && !this.reduceMotion.matches) {
        cards[0].animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      }
      this.emit();
      return;
    }

    const entries = cards.map((card) => ({ card, ...this.getMetrics(card) }));
    entries.sort(this.comparators[mode]);

    if (entries.every((entry, index) => entry.card === cards[index])) {
      this.emit();
      return;
    }

    const firstRects = animate && !this.reduceMotion.matches
      ? new Map(cards.map((card) => [card, card.getBoundingClientRect()]))
      : null;

    this.isReordering = true;
    this.observer.disconnect();

    const fragment = document.createDocumentFragment();
    entries.forEach((entry) => fragment.appendChild(entry.card));
    this.listElement.appendChild(fragment);

    this.observer.observe(this.listElement, { childList: true, subtree: true, characterData: true });
    this.isReordering = false;

    if (firstRects) this.playFlip(firstRects);
    this.emit();
  };

  playFlip(firstRects) {
    this.getCards().forEach((card) => {
      const first = firstRects.get(card);
      if (!first) return;
      const last = card.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (!dx && !dy) return;

      card.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 280, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
      );
    });
  }

  emit() {
    document.dispatchEvent(new CustomEvent('feed:sorted', {
      detail: { mode: this.mode, order: this.getCards().map((card) => card.dataset.postId) },
    }));
  }

  /* ---------- Новые посты / живые счётчики ---------- */

  schedule(animate) {
    clearTimeout(this.pendingTimer);
    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      this.applySort(this.mode, { animate, persist: false });
    }, animate ? 350 : 60);
  }

  observeList() {
    if (!this.observer) {
      this.observer = new MutationObserver((mutations) => {
        if (this.isReordering) return;

        let structural = false;
        let metrics = false;

        for (const mutation of mutations) {
          if (mutation.type === 'childList') {
            for (const node of mutation.addedNodes) {
              if (node.nodeType === 1 &&
                (node.matches?.(this.selectors.card) || node.querySelector?.(this.selectors.card))) {
                structural = true;
              }
            }
          } else if (mutation.type === 'characterData') {
            if (mutation.target.parentElement?.closest(
              '[data-likes-count], [data-comments-count], [data-reposts-count], [data-views-count]'
            )) metrics = true;
          }
        }

        if (structural) this.schedule(false);
        else if (metrics && this.mode === 'popular') this.schedule(true);
      });
    }

    this.observer.observe(this.listElement, { childList: true, subtree: true, characterData: true });
  }

  /* ---------- События ---------- */

  onSortButtonClick = (event) => {
    const button = event.target.closest('[data-sort]');
    if (!button || !this.rootElement.contains(button)) return;
    if (button.dataset.sort === this.mode) return;
    this.applySort(button.dataset.sort);
  };

  bindEvents() {
    this.rootElement.addEventListener('click', this.onSortButtonClick);
  }
}

/* Автозапуск: работает даже без импорта в main.js.
   Повторный new FeedSort() вернёт тот же инстанс — без дублей слушателей. */
const boot = () => new FeedSort();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default FeedSort;
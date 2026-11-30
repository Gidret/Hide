class FeedCategory {
  static instance = null;

  selectors = {
    sidebar: '[data-sidebar]',
    sidebarFallback: '.sidebar',
    link: '[data-topic]',
    list: '[data-feed-list]',
    listFallback: '.feed__list',
    card: '.post-card',
    cardTopic: '.post-card__topic',
    title: '.post-card__title',
    search: '[data-feed-search]',
    empty: '[data-feed-empty]',
    feedTitle: '.feed-controls__title',
    count: '.sidebar__link-count',
    customList: '[data-custom-topics-list]',
  };

  stateClasses = { isActive: 'is-active' };
  storageKey = 'feed-topic';
  autoFlag = 'data-auto-topic';

  constructor() {
    if (FeedCategory.instance) return FeedCategory.instance;
    FeedCategory.instance = this;

    this.sidebarElement = document.querySelector(this.selectors.sidebar)
      || document.querySelector(this.selectors.sidebarFallback);
    this.listElement = document.querySelector(this.selectors.list)
      || document.querySelector(this.selectors.listFallback);

    if (!this.sidebarElement || !this.listElement) {
      console.warn('[FeedCategory] Не найден sidebar или feed__list — фильтр не запущен.');
      return;
    }

    this.searchInput = document.querySelector(this.selectors.search);
    this.emptyElement = document.querySelector(this.selectors.empty);
    this.titleElement = document.querySelector(this.selectors.feedTitle);
    this.defaultTitle = this.titleElement?.textContent.trim() || 'Лента статей';
    this.defaultEmptyText = this.emptyElement?.textContent.trim()
      || 'По вашему запросу ничего не найдено.';
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.isMobile = window.matchMedia('(max-width: 767px)');

    this.activeTopic = 'all';
    this.activeTopicLabel = 'Все обсуждения';
    this.pendingTimer = null;
    this.pendingFrame = null;

    this.ensureCustomGroup();
    this.syncCustomTopics();
    this.restoreTopic();
    this.updateCounts();
    this.updateTitle();
    this.applyFilter({ animate: false });
    this.observeList();
    this.bindEvents();
  }

  /* ---------- Темы ---------- */

  normalize = (value) => value.trim().toLowerCase().replace(/ё/g, 'е');

  getCardTopicLabel(card) {
    return (card.dataset.topic
      ?? card.querySelector(this.selectors.cardTopic)?.textContent
      ?? '').trim();
  }

  getCards() {
    return [...this.listElement.querySelectorAll(this.selectors.card)];
  }

  collectTopics() {
    const topics = new Map();
    this.getCards().forEach((card) => {
      const label = this.getCardTopicLabel(card);
      const key = this.normalize(label);
      if (!key) return;
      if (!topics.has(key)) topics.set(key, label);
    });
    return topics;
  }

  /* ---------- «Свои темы»: авто-регистрация любых тем ---------- */

  ensureCustomGroup() {
    this.customList = this.sidebarElement.querySelector(this.selectors.customList);
    if (!this.customList) {
      const group = document.createElement('div');
      group.className = 'sidebar__group';
      group.dataset.topicGroup = 'custom';
      group.innerHTML = `
        <h2 class="sidebar__group-title">Свои темы</h2>
        <ul class="sidebar__list" data-custom-topics-list></ul>`;
      this.sidebarElement.appendChild(group);
      this.customList = group.querySelector(this.selectors.customList);
    }
    this.customGroup = this.customList.closest('.sidebar__group');
  }

  createCustomLink(label) {
    const item = document.createElement('li');
    item.className = 'sidebar__item';
    item.innerHTML = `
      <button class="sidebar__link" type="button" aria-pressed="false">
        <span class="sidebar__link-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/>
          </svg>
        </span>
        <span class="sidebar__link-text"></span>
        <span class="sidebar__link-count">0</span>
      </button>`;

    const link = item.querySelector('.sidebar__link');
    link.dataset.topic = label;
    link.setAttribute(this.autoFlag, 'true');
    link.querySelector('.sidebar__link-text').textContent = label;
    return item;
  }

  syncCustomTopics() {
    const topics = this.collectTopics();
    const predefined = new Set();
    const autoLinks = new Map();

    this.sidebarElement.querySelectorAll(this.selectors.link).forEach((link) => {
      const key = this.normalize(link.dataset.topic || '');
      if (link.hasAttribute(this.autoFlag)) {
        autoLinks.set(key, link);
      } else if (key !== 'all') {
        predefined.add(key);
      }
    });

    // Убираем авто-темы, у которых не осталось статей
    autoLinks.forEach((link, key) => {
      if (topics.has(key) && !predefined.has(key)) return;
      link.closest('.sidebar__item')?.remove();
      autoLinks.delete(key);
      if (this.activeTopic === key) {
        this.activeTopic = 'all';
        this.activeTopicLabel = 'Все обсуждения';
        const allLink = this.sidebarElement.querySelector('[data-topic="all"]');
        if (allLink) this.updateActiveLink(allLink);
        this.persist();
        this.updateTitle();
      }
    });

    // Регистрируем темы, которых нет в сайдбаре
    topics.forEach((label, key) => {
      if (predefined.has(key) || autoLinks.has(key)) return;
      const item = this.createCustomLink(label);
      this.customList.appendChild(item);
      autoLinks.set(key, item.querySelector('.sidebar__link'));

      if (!this.reduceMotion.matches) {
        item.animate(
          [{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'translateX(0)' }],
          { duration: 240, easing: 'ease-out' },
        );
      }
    });

    if (this.customGroup) {
      this.customGroup.hidden = this.customList.children.length === 0;
    }
  }

  /* ---------- Выбор категории ---------- */

  setTopic = (rawTopic, link) => {
    this.activeTopic = rawTopic === 'all' ? 'all' : this.normalize(rawTopic);
    this.activeTopicLabel = link?.querySelector('.sidebar__link-text')?.textContent.trim()
      || rawTopic;

    this.updateActiveLink(link);
    this.persist();
    this.updateTitle();
    this.applyFilter();

    if (this.isMobile.matches) {
      const target = this.listElement.closest('.feed') || this.listElement;
      target.scrollIntoView({
        behavior: this.reduceMotion.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  updateActiveLink(activeLink) {
    this.sidebarElement.querySelectorAll('.sidebar__link').forEach((link) => {
      const isActive = link === activeLink;
      link.classList.toggle(this.stateClasses.isActive, isActive);
      if (link.hasAttribute('data-topic')) {
        link.setAttribute('aria-pressed', String(isActive));
      }
    });
  }

  updateTitle() {
    if (!this.titleElement) return;
    this.titleElement.textContent = this.activeTopic === 'all'
      ? this.defaultTitle
      : this.activeTopicLabel;
  }

  persist() {
    try {
      localStorage.setItem(this.storageKey, this.activeTopic);
    } catch { /* приватный режим */ }
  }

  restoreTopic() {
    let saved = 'all';
    try {
      saved = localStorage.getItem(this.storageKey) || 'all';
    } catch { /* приватный режим */ }

    const links = [...this.sidebarElement.querySelectorAll(this.selectors.link)];
    const link = saved === 'all'
      ? links.find((l) => l.dataset.topic === 'all')
      : links.find((l) => this.normalize(l.dataset.topic || '') === saved);

    if (link) {
      this.activeTopic = saved === 'all' ? 'all' : this.normalize(link.dataset.topic);
      this.activeTopicLabel = link.querySelector('.sidebar__link-text')?.textContent.trim()
        || link.dataset.topic;
      this.updateActiveLink(link);
    }
  }

  /* ---------- Совместный фильтр: категория + поиск ---------- */

  applyFilter = ({ animate = true } = {}) => {
    const query = (this.searchInput?.value ?? '').trim().toLowerCase();
    const cards = this.getCards();
    const newlyShown = [];
    let visible = 0;

    cards.forEach((card) => {
      const matchesTopic = this.activeTopic === 'all'
        || this.normalize(this.getCardTopicLabel(card)) === this.activeTopic;
      const title = card.querySelector(this.selectors.title)?.textContent.toLowerCase() ?? '';
      const matchesQuery = !query || title.includes(query);
      const show = matchesTopic && matchesQuery;

      if (show && card.hidden) newlyShown.push(card);
      card.hidden = !show;
      if (show) visible += 1;
    });

    if (this.emptyElement) {
      const showEmpty = cards.length > 0 && visible === 0;
      this.emptyElement.hidden = !showEmpty;
      if (showEmpty) {
        this.emptyElement.textContent = query
          ? `По запросу «${this.searchInput.value.trim()}» ничего не найдено`
            + (this.activeTopic !== 'all' ? ` в разделе «${this.activeTopicLabel}»` : '')
            + '.'
          : `В разделе «${this.activeTopicLabel}» пока нет статей.`;
      } else {
        this.emptyElement.textContent = this.defaultEmptyText;
      }
    }

    if (animate && !this.reduceMotion.matches) {
      newlyShown.forEach((card, index) => {
        card.animate(
          [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 220, delay: index * 40, easing: 'ease-out', fill: 'backwards' },
        );
      });
    }

    document.dispatchEvent(new CustomEvent('feed:filtered', {
      detail: { topic: this.activeTopic, visible },
    }));
  };

  scheduleFilter() {
    if (this.pendingFrame) cancelAnimationFrame(this.pendingFrame);
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = null;
      this.applyFilter({ animate: false });
    });
  }

  /* ---------- Счётчики ---------- */

  updateCounts() {
    const counts = new Map();
    const cards = this.getCards();
    cards.forEach((card) => {
      const key = this.normalize(this.getCardTopicLabel(card));
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });

    this.sidebarElement.querySelectorAll(this.selectors.link).forEach((link) => {
      const countElement = link.querySelector(this.selectors.count);
      if (!countElement) return;
      const key = link.dataset.topic;
      countElement.textContent = key === 'all'
        ? cards.length
        : (counts.get(this.normalize(key || '')) || 0);
    });
  }

  /* ---------- Новые посты / новые темы ---------- */

  refresh() {
    clearTimeout(this.pendingTimer);
    this.pendingTimer = setTimeout(() => {
      this.syncCustomTopics();
      this.updateCounts();
      this.applyFilter({ animate: false });
    }, 60);
  }

  observeList() {
    this.observer = new MutationObserver((mutations) => {
      const structural = mutations.some((mutation) =>
        [...mutation.addedNodes, ...mutation.removedNodes].some((node) =>
          node.nodeType === 1
          && (node.matches?.(this.selectors.card) || node.querySelector?.(this.selectors.card))
        )
      );
      if (structural) this.refresh();
    });
    this.observer.observe(this.listElement, { childList: true });
  }

  /* ---------- События ---------- */

  onSidebarClick = (event) => {
    const link = event.target.closest(this.selectors.link);
    if (!link || !this.sidebarElement.contains(link)) return;
    const key = link.dataset.topic === 'all' ? 'all' : this.normalize(link.dataset.topic || '');
    if (key === this.activeTopic) return;
    this.setTopic(link.dataset.topic, link);
  };

  onSearchApplied = () => this.applyFilter({ animate: false });

  bindEvents() {
    this.sidebarElement.addEventListener('click', this.onSidebarClick);
    document.addEventListener('feed:search', this.onSearchApplied);
    this.searchInput?.addEventListener('input', this.scheduleFilter);
  }
}

/* Автозапуск: работает даже без импорта в main.js. */
const boot = () => new FeedCategory();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default FeedCategory;
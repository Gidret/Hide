import { apiFetch } from '../../api.js';

class FeedCategory {
  static instance = null;

  selectors = {
    sidebar: '[data-sidebar]',
    sidebarFallback: '.sidebar',
    link: '[data-topic]',
    count: '.sidebar__link-count',
    topicSearch: '[data-topic-search]',
    customGroup: '[data-topic-group="custom"]',
  };

  stateClasses = { isActive: 'is-active' };
  storageKey = 'feed-topic';

  constructor() {
    if (FeedCategory.instance) return FeedCategory.instance;
    FeedCategory.instance = this;

    this.sidebarElement = document.querySelector(this.selectors.sidebar)
      || document.querySelector(this.selectors.sidebarFallback);
    if (!this.sidebarElement) return;

    this.searchInput = this.sidebarElement.querySelector(this.selectors.topicSearch);
    const customGroup = this.sidebarElement.querySelector(this.selectors.customGroup);
    if (customGroup) customGroup.hidden = true;

    this.categories = [];
    this.activeTopic = 'all';

    this.restoreTopic();
    this.ensureCountBadges();
    this.loadCategories();
    this.bindEvents();
  }

  normalize = (value) => String(value || '').trim().toLowerCase().replace(/ё/g, 'е');

  ensureCountBadges() {
    this.sidebarElement.querySelectorAll(this.selectors.link).forEach((link) => {
      if (link.querySelector(this.selectors.count)) return;
      const badge = document.createElement('span');
      badge.className = 'sidebar__link-count';
      badge.textContent = '0';
      link.appendChild(badge);
    });
  }

  async loadCategories() {
    try {
      const data = await apiFetch('/api/categories');
      this.categories = data?.categories || [];
      window.__hideCategories = this.categories;

      const byName = new Map();
      let total = 0;
      this.categories.forEach((cat) => {
        byName.set(this.normalize(cat.name), cat);
        byName.set(this.normalize(cat.slug), cat);
        total += Number(cat.threads_count) || 0;
      });

      this.sidebarElement.querySelectorAll(this.selectors.link).forEach((link) => {
        const key = link.dataset.topic;
        const badge = link.querySelector(this.selectors.count);
        if (!badge) return;
        if (key === 'all') {
          badge.textContent = String(total);
        } else {
          const cat = byName.get(this.normalize(key));
          badge.textContent = String(cat ? cat.threads_count : 0);
        }
      });

      document.dispatchEvent(new CustomEvent('categories:loaded', { detail: { categories: this.categories } }));
    } catch { /* ignore */ }
  }

  restoreTopic() {
    const paramCat = new URLSearchParams(window.location.search).get('category');
    let saved = paramCat || 'all';
    if (!paramCat) {
      try {
        saved = localStorage.getItem(this.storageKey) || 'all';
      } catch { /* ignore */ }
    }

    const links = [...this.sidebarElement.querySelectorAll(this.selectors.link)];
    const match = saved === 'all'
      ? links.find((l) => l.dataset.topic === 'all')
      : links.find((l) => this.normalize(l.dataset.topic) === this.normalize(saved));

    if (match) {
      this.activeTopic = match.dataset.topic === 'all' ? 'all' : this.normalize(match.dataset.topic);
      this.updateActiveLink(match);
    }
  }

  updateActiveLink(activeLink) {
    this.sidebarElement.querySelectorAll('.sidebar__link').forEach((link) => {
      const isActive = link === activeLink;
      link.classList.toggle(this.stateClasses.isActive, isActive);
      if (link.hasAttribute('data-topic') || link.hasAttribute('data-feed-filter')) {
        link.setAttribute('aria-pressed', String(isActive));
      }
    });
  }

  filterSidebarTopics(query) {
    const q = this.normalize(query);
    this.sidebarElement.querySelectorAll('.sidebar__group').forEach((group) => {
      if (group.dataset.topicGroup === 'custom') return;
      let visible = 0;
      group.querySelectorAll('.sidebar__item').forEach((item) => {
        const text = this.normalize(item.querySelector('.sidebar__link-text')?.textContent || '');
        const show = !q || text.includes(q);
        item.hidden = !show;
        if (show) visible += 1;
      });
      group.hidden = visible === 0;
    });
  }

  onSidebarClick = (event) => {
    const link = event.target.closest(this.selectors.link);
    if (!link || !this.sidebarElement.contains(link)) return;

    const rawTopic = link.dataset.topic || 'all';
    this.activeTopic = rawTopic === 'all' ? 'all' : this.normalize(rawTopic);
    this.updateActiveLink(link);
    try {
      localStorage.setItem(this.storageKey, rawTopic);
    } catch { /* ignore */ }

    document.dispatchEvent(new CustomEvent('feed:topic-change', {
      detail: { topic: rawTopic },
    }));
  };

  bindEvents() {
    this.sidebarElement.addEventListener('click', this.onSidebarClick);
    this.searchInput?.addEventListener('input', (e) => this.filterSidebarTopics(e.target.value));
    document.addEventListener('feed:post-created', () => this.loadCategories());
  }
}

export default FeedCategory;

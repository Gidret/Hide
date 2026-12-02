import { requireAuthOrPrompt } from '../../api.js';

class FeedCollections {
  static instance = null;

  selectors = {
    sidebar: '[data-sidebar]',
    sidebarFallback: '.sidebar',
    viewLink: '[data-feed-filter]',
    count: '.sidebar__link-count',
  };

  stateClasses = {
    isActive: 'is-active',
  };

  constructor() {
    if (FeedCollections.instance) return FeedCollections.instance;
    FeedCollections.instance = this;

    this.sidebarElement = document.querySelector(this.selectors.sidebar)
      || document.querySelector(this.selectors.sidebarFallback);
    if (!this.sidebarElement) return;

    this.view = '';
    this.viewLinks = new Map();
    this.sidebarElement.querySelectorAll(this.selectors.viewLink).forEach((link) => {
      const view = link.dataset.feedFilter;
      if (view === 'my' || view === 'bookmarks') {
        this.viewLinks.set(view, link);
      }
    });

    this.ensureCountBadges();
    this.bindEvents();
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

  updateCounts(meta) {
    const totals = {
      my: Number(meta?.my_count || 0),
      bookmarks: Number(meta?.bookmark_count || 0),
    };
    this.viewLinks.forEach((link, view) => {
      const badge = link.querySelector(this.selectors.count);
      if (badge) badge.textContent = String(totals[view]);
    });
  }

  bindEvents() {
    this.sidebarElement.addEventListener('click', (event) => {
      const viewLink = event.target.closest(this.selectors.viewLink);
      if (!viewLink || !this.sidebarElement.contains(viewLink)) return;

      const view = viewLink.dataset.feedFilter;
      const authAction = view === 'bookmarks' ? 'bookmark' : 'post';
      if (!requireAuthOrPrompt(authAction)) return;

      this.view = view;
      this.sidebarElement.querySelectorAll('.sidebar__link').forEach((item) => {
        const isActive = item === viewLink;
        item.classList.toggle(this.stateClasses.isActive, isActive);
        if (item.hasAttribute('data-topic') || item.hasAttribute('data-feed-filter')) {
          item.setAttribute('aria-pressed', String(isActive));
        }
      });

      document.dispatchEvent(new CustomEvent('feed:view-change', { detail: { view } }));
    });

    document.addEventListener('feed:topic-change', () => {
      this.view = '';
    });

    document.addEventListener('feed:loaded', (event) => {
      if (event.detail?.meta) {
        this.updateCounts(event.detail.meta);
      }
    });
  }
}

export default FeedCollections;

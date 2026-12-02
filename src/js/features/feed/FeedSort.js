class FeedSort {
  static instance = null;

  selectors = {
    root: '[data-feed-controls]',
    rootFallback: '.feed-controls',
    sortButton: '[data-sort]',
  };

  stateClasses = { isActive: 'is-active' };
  modes = ['new', 'old', 'popular'];
  storageKey = 'feed-sort-mode';

  constructor() {
    if (FeedSort.instance) return FeedSort.instance;
    FeedSort.instance = this;

    this.rootElement = document.querySelector(this.selectors.root)
      || document.querySelector(this.selectors.rootFallback);
    if (!this.rootElement) return;

    this.sortButtons = [...this.rootElement.querySelectorAll(this.selectors.sortButton)];
    this.mode = this.restoreMode();

    this.updateButtons();
    this.bindEvents();
  }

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
    } catch { /* ignore */ }
  }

  updateButtons() {
    this.sortButtons.forEach((button) => {
      const isActive = button.dataset.sort === this.mode;
      button.classList.toggle(this.stateClasses.isActive, isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  }

  setMode(mode) {
    if (!this.modes.includes(mode) || mode === this.mode) return;
    this.mode = mode;
    this.updateButtons();
    this.persistMode();
    document.dispatchEvent(new CustomEvent('feed:sort-change', { detail: { sort: mode } }));
  }

  bindEvents() {
    this.rootElement.addEventListener('click', (event) => {
      const button = event.target.closest('[data-sort]');
      if (!button || !this.rootElement.contains(button)) return;
      this.setMode(button.dataset.sort);
    });
  }
}

export default FeedSort;

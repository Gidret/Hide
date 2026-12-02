import { apiFetch } from '../api.js';

class RecentlyViewed {
  static instance = null;

  selectors = {
    root: '[data-recently-viewed]',
    list: '[data-recently-viewed-list]',
    clear: '[data-clear-recent]',
    remove: '[data-remove]',
  };

  stateClasses = {
    isEmpty: 'is-empty',
  };

  constructor() {
    if (RecentlyViewed.instance) return RecentlyViewed.instance;
    RecentlyViewed.instance = this;

    this.rootElement = document.querySelector(this.selectors.root);
    this.listElement = this.rootElement?.querySelector(this.selectors.list);
    if (!this.rootElement || !this.listElement) return;

    this.clearButton = this.rootElement.querySelector(this.selectors.clear);
    this.items = [];

    this.bindEvents();
    this.load();
  }

  async load() {
    try {
      const data = await apiFetch('/api/recent-views');
      this.items = Array.isArray(data?.items) ? data.items : [];
      this.render();
    } catch {
      this.items = [];
      this.render();
    }
  }

  buildChip(item) {
    const link = document.createElement('a');
    link.className = 'recently-viewed__chip';
    link.href = `post.html?id=${item.id}`;

    const text = document.createElement('span');
    text.className = 'recently-viewed__chip-text';
    text.textContent = item.title;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'recently-viewed__chip-close';
    remove.dataset.remove = item.id;
    remove.setAttribute('aria-label', 'Удалить из списка');
    remove.textContent = '×';

    link.append(text, remove);
    return link;
  }

  render() {
    this.listElement.innerHTML = '';
    this.items.forEach((item) => this.listElement.appendChild(this.buildChip(item)));
    this.rootElement.classList.toggle(this.stateClasses.isEmpty, this.items.length === 0);
  }

  onListClick = async (event) => {
    const removeButton = event.target.closest(this.selectors.remove);
    if (!removeButton) return;

    event.preventDefault();
    event.stopPropagation();

    const id = removeButton.dataset.remove;
    this.items = this.items.filter((item) => String(item.id) !== String(id));
    this.render();

    try {
      await apiFetch(`/api/recent-views/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch { /* ignore */ }
  };

  onClearClick = async () => {
    this.items = [];
    this.render();
    try {
      await apiFetch('/api/recent-views', { method: 'DELETE' });
    } catch { /* ignore */ }
  };

  bindEvents() {
    this.listElement.addEventListener('click', this.onListClick);
    this.clearButton?.addEventListener('click', this.onClearClick);
    document.addEventListener('auth:changed', () => this.load());
  }
}

export default RecentlyViewed;

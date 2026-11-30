class RecentlyViewed {
  static instance = null;

  selectors = {
    root: '[data-recently-viewed]',
    list: '[data-recently-viewed-list]',
    clear: '[data-clear-recent]',
    remove: '[data-remove]',
    chip: '.recently-viewed__chip',
    chipText: '.recently-viewed__chip-text',
    postLink: 'a[href*="post.html?id="]',
    cardTitle: '.post-card__title',
  };

  stateClasses = {
    isEmpty: 'is-empty',
  };

  storageKey = 'recently-viewed-posts';
  maxItems = 10;

  constructor() {
    if (RecentlyViewed.instance) return RecentlyViewed.instance;
    RecentlyViewed.instance = this;

    this.rootElement = document.querySelector(this.selectors.root);
    this.listElement = this.rootElement?.querySelector(this.selectors.list);
    if (!this.rootElement || !this.listElement) return;

    this.clearButton = this.rootElement.querySelector(this.selectors.clear);
    this.items = this.load();

    this.bindEvents();
    this.render();
  }

  /* ---------- Кэш ---------- */

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw === null) {
        // Первый запуск: переносим статичные чипы из разметки в кэш
        const seeded = this.seedFromDom();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item) => item && item.id && item.title).slice(0, this.maxItems)
        : [];
    } catch {
      return [];
    }
  }

  save(items = this.items) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
    } catch { /* приватный режим */ }
  }

  seedFromDom() {
    return [...this.listElement.querySelectorAll(this.selectors.chip)]
      .map((chip) => {
        const match = (chip.getAttribute('href') || '').match(/[?&]id=(\d+)/);
        const title = chip.querySelector(this.selectors.chipText)?.textContent.trim() || '';
        return match && title ? { id: match[1], title, ts: Date.now() } : null;
      })
      .filter(Boolean);
  }

  record(id, title) {
    if (!id || !title) return;
    this.items = [
      { id: String(id), title, ts: Date.now() },
      ...this.items.filter((item) => String(item.id) !== String(id)),
    ].slice(0, this.maxItems);
    this.save();
    this.render();
  }

  /* ---------- Отрисовка ---------- */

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

  /* ---------- События ---------- */

  onListClick = (event) => {
    const removeButton = event.target.closest(this.selectors.remove);
    if (!removeButton) return;

    event.preventDefault();
    event.stopPropagation();

    const id = removeButton.dataset.remove;
    this.items = this.items.filter((item) => String(item.id) !== String(id));
    this.save();
    this.render();
  };

  onClearClick = () => {
    this.items = [];
    this.save();
    this.render();
  };

  onPostLinkClick = (event) => {
    if (event.target.closest(this.selectors.remove)) return;

    const link = event.target.closest(this.selectors.postLink);
    if (!link) return;

    const match = (link.getAttribute('href') || '').match(/[?&]id=(\d+)/);
    if (!match) return;

    const chipText = link.querySelector(this.selectors.chipText);
    const card = link.closest('.post-card');
    const title = chipText?.textContent.trim()
      || card?.querySelector(this.selectors.cardTitle)?.textContent.trim()
      || link.textContent.trim();

    this.record(match[1], title);
  };

  bindEvents() {
    this.listElement.addEventListener('click', this.onListClick);
    this.clearButton?.addEventListener('click', this.onClearClick);
    document.addEventListener('click', this.onPostLinkClick);
  }
}

/* Автозапуск: работает даже без импорта в main.js. */
const boot = () => new RecentlyViewed();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default RecentlyViewed;
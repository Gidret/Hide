class Profile {
  static instance = null;

  tabs = ['posts', 'followers', 'following', 'likes', 'reposts'];
  sortable = ['posts', 'likes', 'reposts'];
  searchHints = {
    posts: 'Поиск по постам',
    followers: 'Поиск по подписчикам',
    following: 'Поиск по подпискам',
    likes: 'Поиск по понравившемуся',
    reposts: 'Поиск по репостам',
  };

  constructor() {
    if (Profile.instance) return Profile.instance;
    Profile.instance = this;

    this.tablist = document.querySelector('[data-tablist]');
    this.panels = [...document.querySelectorAll('[data-panel]')];
    if (!this.tablist || !this.panels.length) return;

    this.search = document.querySelector('[data-search]');
    this.sort = document.querySelector('[data-sort]');
    this.sortWrap = document.querySelector('[data-sort-wrap]');
    this.result = document.querySelector('[data-result]');
    this.empty = document.querySelector('[data-empty]');
    this.emptyText = document.querySelector('[data-empty-text]');
    this.edit = document.querySelector('[data-edit]');
    this.dialog = document.querySelector('[data-edit-dialog]');
    this.toasts = document.querySelector('[data-toasts]');
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.active = 'posts';
    this.previousFocus = null;

    this.panels.forEach((panel) => {
      [...panel.children].forEach((node, i) => { node.dataset.index = i; });
    });

    this.initHeader();
    this.bind();
    this.setTab('posts');
  }

  /* ---------- Шапка сайта ---------- */

  initHeader() {
    const dropdowns = [...document.querySelectorAll('[data-dropdown]')];
    const closeDropdowns = () => dropdowns.forEach((item) => {
      item.classList.remove('is-open');
      item.querySelector('[data-dropdown-toggle]')?.setAttribute('aria-expanded', 'false');
    });

    dropdowns.forEach((item) => {
      const toggle = item.querySelector('[data-dropdown-toggle]');
      toggle?.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const willOpen = !item.classList.contains('is-open');
        closeDropdowns();
        item.classList.toggle('is-open', willOpen);
        toggle.setAttribute('aria-expanded', String(willOpen));
      });
    });

    const notifRoot = document.querySelector('[data-notifications]');
    const notifTrigger = notifRoot?.querySelector('[data-notifications-trigger]');
    const notifPopover = notifRoot?.querySelector('[data-notifications-popover]');
    const notifList = notifRoot?.querySelector('[data-notifications-list]');
    const notifExpand = notifRoot?.querySelector('[data-notifications-expand]');

    const setNotifOpen = (open) => {
      if (!notifRoot) return;
      notifRoot.classList.toggle('is-open', open);
      notifTrigger?.setAttribute('aria-expanded', String(open));
      if (!open) {
        notifPopover?.classList.remove('is-expanded');
        if (notifExpand) {
          notifExpand.textContent = 'Все уведомления';
          notifExpand.setAttribute('aria-expanded', 'false');
        }
        if (notifList) notifList.scrollTop = 0;
      }
    };

    notifTrigger?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      closeDropdowns();
      setNotifOpen(!notifRoot.classList.contains('is-open'));
    });

    notifExpand?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const next = !notifPopover.classList.contains('is-expanded');
      notifPopover.classList.toggle('is-expanded', next);
      notifExpand.textContent = next ? 'Свернуть' : 'Все уведомления';
      notifExpand.setAttribute('aria-expanded', String(next));
      if (notifList) notifList.scrollTop = 0;
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('[data-dropdown]')) closeDropdowns();
      if (notifRoot && !notifRoot.contains(event.target)) setNotifOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      closeDropdowns();
      setNotifOpen(false);
    });

    const headerSearch = document.querySelector('[data-header-search]');
    headerSearch?.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = headerSearch.querySelector('input')?.value.trim();
      window.location.href = query ? `index.html?q=${encodeURIComponent(query)}` : 'index.html';
    });
  }

  /* ---------- Утилиты ---------- */

  plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  }

  countLabel(tab, n) {
    const forms = {
      posts: ['пост', 'поста', 'постов'],
      followers: ['подписчик', 'подписчика', 'подписчиков'],
      following: ['подписка', 'подписки', 'подписок'],
      likes: ['лайк', 'лайка', 'лайков'],
      reposts: ['репост', 'репоста', 'репостов'],
    }[tab];
    return `${n} ${this.plural(n, ...forms)}`;
  }

  panel() { return this.panels.find((p) => p.dataset.panel === this.active); }

  /* ---------- Вкладки ---------- */

  setTab(tab) {
    if (!this.tabs.includes(tab)) return;
    this.active = tab;

    this.tablist.querySelectorAll('[data-tab]').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('[data-stat]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.stat === tab);
    });

    this.panels.forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    if (this.sortWrap) this.sortWrap.hidden = !this.sortable.includes(tab);
    if (this.search) { this.search.value = ''; this.search.placeholder = this.searchHints[tab]; }

    this.moveIndicator();
    this.applySort();
    this.applySearch();
    this.stagger();
  }

  moveIndicator() {
    const active = this.tablist.querySelector('.is-active');
    if (!active) return;
    this.tablist.style.setProperty('--pf-indicator-x', `${active.offsetLeft}px`);
    this.tablist.style.setProperty('--pf-indicator-w', `${active.offsetWidth}px`);
  }

  stagger() {
    if (this.reduceMotion.matches) return;
    [...this.panel().children].filter((n) => !n.hidden).forEach((node, i) => {
      node.style.animation = 'none';
      void node.offsetWidth;
      node.style.animation = '';
      node.style.animationDelay = `${Math.min(i * 45, 320)}ms`;
    });
  }

  applySort() {
    if (!this.sortable.includes(this.active)) return;
    const panel = this.panel();
    const mode = this.sort?.value || 'new';
    [...panel.children].sort((a, b) => {
      if (mode === 'popular') return Number(b.dataset.popularity) - Number(a.dataset.popularity);
      const da = Date.parse(a.dataset.date), db = Date.parse(b.dataset.date);
      return mode === 'old' ? da - db : db - da;
    }).forEach((item) => panel.appendChild(item));
  }

  applySearch() {
    const query = (this.search?.value || '').trim().toLowerCase();
    const panel = this.panel();
    let visible = 0;

    [...panel.children].forEach((node) => {
      const match = !query || node.textContent.toLowerCase().includes(query);
      node.hidden = !match;
      if (match) visible += 1;
    });

    if (this.result) {
      this.result.textContent = query
        ? `${visible} из ${panel.children.length}`
        : this.countLabel(this.active, panel.children.length);
    }
    if (this.empty) {
      this.empty.hidden = visible > 0;
      if (this.emptyText && query) {
        this.emptyText.textContent = `По запросу «${this.search.value.trim()}» в этом разделе ничего нет.`;
      }
    }
  }

  /* ---------- Обратная связь ---------- */

  toast(text, tone = 'posts') {
    if (!this.toasts) return;
    const node = document.createElement('div');
    node.className = `profile-toast profile-toast--${tone}`;
    const span = document.createElement('span');
    span.className = 'profile-toast__text';
    span.textContent = text;
    node.appendChild(span);
    this.toasts.appendChild(node);
    setTimeout(() => {
      node.classList.add('is-leaving');
      setTimeout(() => node.remove(), 220);
    }, 3000);
  }

  syncCount(tab, value) {
    document.querySelectorAll(`[data-count="${tab}"]`).forEach((n) => { n.textContent = value; });
  }

  onAction(event) {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'like' || action === 'repost') {
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      const counter = btn.querySelector(action === 'like' ? '[data-likes-count]' : '[data-reposts-count]');
      if (counter) counter.textContent = Math.max(0, Number(counter.textContent) + (next ? 1 : -1));
      if (!this.reduceMotion.matches) {
        btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 240 });
      }
      return;
    }

    if (action === 'follow') {
      const next = !btn.classList.contains('is-following');
      btn.classList.toggle('is-following', next);
      btn.setAttribute('aria-pressed', String(next));
      btn.textContent = next ? 'Подписаны' : 'Подписаться';
      const panel = btn.closest('[data-panel]');
      if (panel?.dataset.panel === 'following' && !next) {
        btn.closest('.person-card').hidden = true;
        this.syncCount('following', [...panel.children].filter((n) => !n.hidden).length);
        this.applySearch();
        this.toast('Подписка отменена', 'followers');
      }
      return;
    }

    if (action === 'delete') {
      const item = btn.closest('.profile-item');
      const panel = item.closest('[data-panel]');
      item.remove();
      this.syncCount('posts', panel.children.length);
      this.applySearch();
      this.toast('Пост удалён', 'danger');
    }
  }

  /* ---------- Редактирование ---------- */

  openEdit(focusNick) {
    if (!this.edit) return;
    this.previousFocus = document.activeElement;
    this.edit.hidden = false;
    document.body.style.overflow = 'hidden';
    const nick = this.edit.querySelector('[data-nick]');
    requestAnimationFrame(() => {
      if (focusNick && nick) { nick.focus(); nick.select(); }
      else this.dialog.focus({ preventScroll: true });
    });
  }

  closeEdit() {
    if (!this.edit || this.edit.hidden) return;
    this.edit.hidden = true;
    document.body.style.overflow = '';
    this.previousFocus?.focus?.({ preventScroll: true });
  }

  counters() {
    const nick = this.edit.querySelector('[data-nick]');
    const bio = this.edit.querySelector('[data-bio]');
    this.edit.querySelector('[data-nick-counter]').textContent = `${nick.value.length}/20`;
    this.edit.querySelector('[data-bio-counter]').textContent = `${bio.value.length}/160`;
  }

  saveEdit(event) {
    event.preventDefault();
    const nickInput = this.edit.querySelector('[data-nick]');
    const error = this.edit.querySelector('[data-nick-error]');
    const value = nickInput.value.trim();

    let message = '';
    if (value.length < 3) message = 'Ник должен содержать минимум 3 символа.';
    else if (!/^[\p{L}\p{N}_.-]+$/u.test(value)) message = 'Разрешены буквы, цифры, точка, дефис и подчёркивание.';

    if (message) {
      nickInput.classList.add('is-invalid');
      error.textContent = message;
      error.hidden = false;
      nickInput.focus();
      return;
    }
    nickInput.classList.remove('is-invalid');
    error.hidden = true;

    document.querySelector('[data-hero-name]').textContent = value;
    document.querySelector('[data-hero-handle]').textContent = `@${value}`;
    const crumbName = document.querySelector('[data-crumb-name]');
    if (crumbName) crumbName.textContent = value;
    document.querySelector('[data-hero-bio]').textContent =
      this.edit.querySelector('[data-bio]').value.trim() || 'Автор пока не рассказал о себе.';

    const city = this.edit.querySelector('[data-location]').value.trim();
    const cityRow = document.querySelector('[data-hero-location]');
    cityRow.hidden = !city;
    if (city) cityRow.querySelector('span').textContent = city;

    const link = this.edit.querySelector('[data-link]').value.trim();
    const linkRow = document.querySelector('[data-hero-link]');
    linkRow.hidden = !link;
    if (link) {
      const a = linkRow.querySelector('a');
      a.textContent = link;
      a.href = /^https?:\/\//i.test(link) ? link : `https://${link}`;
    }

    const avatar = this.edit.querySelector('[data-edit-avatar]').getAttribute('src');
    document.querySelector('[data-hero-avatar]').src = avatar;
    document.title = `Личный кабинет — ${value}`;

    this.closeEdit();
    this.toast('Профиль обновлён');
  }

  /* ---------- События ---------- */

  bind() {
    this.tablist.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (btn) this.setTab(btn.dataset.tab);
    });
    this.tablist.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const btns = [...this.tablist.querySelectorAll('[data-tab]')];
      const i = btns.findIndex((b) => b.dataset.tab === this.active);
      const next = e.key === 'ArrowRight' ? (i + 1) % btns.length
        : e.key === 'ArrowLeft' ? (i - 1 + btns.length) % btns.length
        : e.key === 'Home' ? 0 : btns.length - 1;
      e.preventDefault();
      btns[next].focus();
      this.setTab(btns[next].dataset.tab);
    });

    document.querySelectorAll('[data-stat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setTab(btn.dataset.stat);
        document.querySelector('.profile-tabs').scrollIntoView({
          behavior: this.reduceMotion.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      });
    });

    this.panels.forEach((p) => p.addEventListener('click', (e) => this.onAction(e)));
    this.search?.addEventListener('input', () => this.applySearch());
    this.sort?.addEventListener('change', () => { this.applySort(); this.applySearch(); this.stagger(); });
    document.querySelector('[data-empty-clear]')?.addEventListener('click', () => {
      this.search.value = '';
      this.applySearch();
    });

    document.querySelectorAll('[data-edit-open]').forEach((btn) => {
      btn.addEventListener('click', () => this.openEdit(btn.dataset.editOpen === 'nickname'));
    });
    document.querySelector('[data-avatar-trigger]')?.addEventListener('click', () => this.openEdit(false));
    this.edit?.querySelectorAll('[data-edit-close]').forEach((n) => n.addEventListener('click', () => this.closeEdit()));
    this.edit?.querySelector('[data-edit-form]')?.addEventListener('submit', (e) => this.saveEdit(e));
    this.edit?.querySelector('[data-nick]')?.addEventListener('input', () => {
      this.edit.querySelector('[data-nick]').classList.remove('is-invalid');
      this.edit.querySelector('[data-nick-error]').hidden = true;
      this.counters();
    });
    this.edit?.querySelector('[data-bio]')?.addEventListener('input', () => this.counters());
    this.counters();

    const fileInput = this.edit?.querySelector('[data-avatar-input]');
    this.edit?.querySelector('[data-avatar-upload]')?.addEventListener('click', () => fileInput.click());
    this.edit?.querySelector('[data-avatar-reset]')?.addEventListener('click', () => {
      this.edit.querySelector('[data-edit-avatar]').src = 'avatar.png';
      this.toast('Выбран базовый аватар');
    });
    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return this.toast('Поддерживаются PNG, JPG и WEBP', 'danger');
      if (file.size > 2 * 1024 * 1024) return this.toast('Файл больше 2 МБ', 'danger');
      const reader = new FileReader();
      reader.onload = () => {
        this.edit.querySelector('[data-edit-avatar]').src = reader.result;
        this.toast('Аватар выбран — нажмите «Сохранить»');
      };
      reader.readAsDataURL(file);
    });

    document.querySelector('[data-share]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        this.toast('Ссылка на профиль скопирована');
      } catch {
        this.toast('Скопируйте ссылку из адресной строки');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!this.edit || this.edit.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); this.closeEdit(); return; }
      if (e.key !== 'Tab') return;
      const nodes = [...this.dialog.querySelectorAll('button, input, textarea, a[href]')]
        .filter((n) => !n.disabled && n.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    window.addEventListener('resize', () => this.moveIndicator());
  }
}

const boot = () => new Profile();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default Profile;
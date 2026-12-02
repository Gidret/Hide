import { apiFetch, avatarUrl, escapeHtml, formatRelativeDate, getSessionUser } from '../api.js';

const TYPE_META = {
  reply:            { mark: '↩', cls: 'reply',   verb: 'ответил на ваш комментарий в теме' },
  comment:          { mark: '💬', cls: 'comment', verb: 'написал комментарий к теме' },
  like:             { mark: '👍', cls: 'like',    verb: 'поставил лайк вашей теме' },
  repost:           { mark: '🔁', cls: 'repost',  verb: 'сделал репост вашей публикации' },
  follow:           { mark: '+',  cls: 'follow',  verb: 'подписался на ваш профиль' },
  new_thread:       { mark: '★',  cls: 'like',    verb: 'опубликовал новую тему' },
  personal_request: { mark: '🔑', cls: 'mention', verb: 'запросил личный в теме' },
};

class NotificationsPopover {
  static instances = new Map();
  static globalBound = false;
  static styleId = 'notifications-runtime-style';

  selectors = {
    root: '[data-notifications]',
    rootFallback: '.header__notifications',
    trigger: '[data-notifications-trigger]',
    triggerFallback: '.header__icon-btn--notifications',
    popover: '[data-notifications-popover]',
    popoverFallback: '.notifications-popover',
    list: '[data-notifications-list]',
    listFallback: '.notifications-popover__list',
    expand: '[data-notifications-expand]',
    expandFallback: '.notifications-popover__all-btn',
    item: '.notifications-popover__item',
  };

  stateClasses = {
    isOpen: 'is-open',
    isExpanded: 'is-expanded',
  };

  constructor(root) {
    this.root = typeof root === 'string'
      ? document.querySelector(root)
      : root
        || document.querySelector(this.selectors.root)
        || document.querySelector(this.selectors.rootFallback);

    if (!this.root) return;
    if (NotificationsPopover.instances.has(this.root)) {
      return NotificationsPopover.instances.get(this.root);
    }

    NotificationsPopover.instances.set(this.root, this);
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.items = [];
    this.unreadCount = 0;

    NotificationsPopover.bindGlobal();
    this.ensureMarkAllButton();
    this.bindInstanceEvents();
    this.load();
  }

  static for(root) {
    if (!root) return null;
    return NotificationsPopover.instances.get(root) || new NotificationsPopover(root);
  }

  static initAll(scope = document) {
    NotificationsPopover.injectStyles();
    NotificationsPopover.bindGlobal();
    scope.querySelectorAll('[data-notifications], .header__notifications')
      .forEach((root) => NotificationsPopover.for(root));
  }

  resolve() {
    const pick = (primary, fallback) =>
      this.root.querySelector(primary) || this.root.querySelector(fallback);

    return {
      trigger: pick(this.selectors.trigger, this.selectors.triggerFallback),
      popover: pick(this.selectors.popover, this.selectors.popoverFallback),
      list: pick(this.selectors.list, this.selectors.listFallback),
      expand: pick(this.selectors.expand, this.selectors.expandFallback),
    };
  }

  ensureMarkAllButton() {
    const { popover } = this.resolve();
    const header = popover?.querySelector('.notifications-popover__header');
    if (!header || header.querySelector('[data-notifications-read-all]')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'notifications-popover__read-all';
    btn.dataset.notificationsReadAll = '';
    btn.textContent = 'Прочитать все';
    btn.hidden = true;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.markAllRead();
    });
    header.appendChild(btn);
  }

  async load() {
    const user = await getSessionUser();
    if (!user) {
      this.items = [];
      this.unreadCount = 0;
      this.renderGuest();
      return;
    }

    try {
      const data = await apiFetch('/api/notifications?limit=20');
      this.items = data.notifications || [];
      this.unreadCount = Number(data.unread_count) || 0;
      this.render();
    } catch {
      this.renderGuest();
    }
  }

  updateCounters(count) {
    document.querySelectorAll('[data-unread-count], .header__counter, .notifications-popover__badge').forEach((el) => {
      el.textContent = String(count);
      if (el.classList.contains('header__counter') || el.hasAttribute('data-unread-count')) {
        el.hidden = count <= 0;
      }
    });
    const readAllBtn = this.root.querySelector('[data-notifications-read-all]');
    if (readAllBtn) readAllBtn.hidden = count <= 0;
  }

  renderGuest() {
    const { list, expand } = this.resolve();
    this.updateCounters(0);
    if (expand) expand.hidden = true;
    if (!list) return;
    list.innerHTML = `
      <li class="notifications-popover__empty">
        Войдите в аккаунт, чтобы получать уведомления о лайках, ответах и подписках.
        <a href="auth.html" style="color:var(--color-accent);margin-left:4px;">Войти</a>
      </li>`;
  }

  render() {
    const { list, expand } = this.resolve();
    this.updateCounters(this.unreadCount);
    if (expand) expand.hidden = this.items.length <= 4;
    if (!list) return;

    if (!this.items.length) {
      list.innerHTML = `<li class="notifications-popover__empty">Новых уведомлений пока нет.</li>`;
      return;
    }

    list.innerHTML = this.items.map((n) => {
      const meta = TYPE_META[n.type] || TYPE_META.comment;
      const actorName = n.actor?.display_name || n.actor?.username || 'Пользователь';
      const ava = avatarUrl(n.actor);
      const target = n.target_title ? ` <em>«${escapeHtml(n.target_title)}»</em>` : '';
      const quote = n.snippet ? `<span class="notifications-popover__quote">${escapeHtml(n.snippet)}</span>` : '';
      const timeText = formatRelativeDate(n.created_at);

      return `
        <li class="notifications-popover__item ${n.is_read ? '' : 'is-unread'}" data-notification-id="${n.id}">
          <a class="notifications-popover__link" href="${escapeHtml(n.href || 'index.html')}">
            <span class="notifications-popover__avatar-wrap">
              <img class="notifications-popover__avatar" src="${escapeHtml(ava)}" alt="" width="34" height="34" />
              <span class="notifications-popover__type notifications-popover__type--${meta.cls}" aria-hidden="true">${meta.mark}</span>
            </span>
            <span class="notifications-popover__content">
              <span class="notifications-popover__text"><strong>${escapeHtml(actorName)}</strong> ${meta.verb}${target}</span>
              ${quote}
              <span class="notifications-popover__time">${escapeHtml(timeText)}</span>
            </span>
            ${n.is_read ? '' : '<span class="notifications-popover__dot" aria-hidden="true"></span>'}
          </a>
        </li>`;
    }).join('');
  }

  async markRead(id) {
    const item = this.items.find((n) => String(n.id) === String(id));
    if (!item || item.is_read) return;
    item.is_read = true;
    this.unreadCount = Math.max(0, this.unreadCount - 1);
    this.updateCounters(this.unreadCount);
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        credentials: 'same-origin',
        keepalive: true,
      });
    } catch { /* ignore */ }
  }

  async markAllRead() {
    if (this.unreadCount === 0) return;
    this.items.forEach((n) => { n.is_read = true; });
    this.unreadCount = 0;
    this.render();
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch { /* ignore */ }
  }

  bindInstanceEvents() {
    const { list } = this.resolve();
    list?.addEventListener('click', (e) => {
      const li = e.target.closest('[data-notification-id]');
      if (li) this.markRead(li.dataset.notificationId);
    });

    document.addEventListener('auth:changed', () => this.load());
  }

  get isOpen() {
    return this.root.classList.contains(this.stateClasses.isOpen);
  }

  get isExpanded() {
    const { popover } = this.resolve();
    return Boolean(popover?.classList.contains(this.stateClasses.isExpanded));
  }

  setOpen = (open) => {
    const { popover, trigger } = this.resolve();
    this.root.classList.toggle(this.stateClasses.isOpen, open);
    popover?.classList.toggle(this.stateClasses.isOpen, open);
    trigger?.setAttribute('aria-expanded', String(open));
    if (open) this.load();
    if (!open) this.setExpanded(false);
  };

  setExpanded = (expanded) => {
    const { popover, list, expand } = this.resolve();
    if (!popover) return;

    popover.classList.toggle(this.stateClasses.isExpanded, expanded);
    this.root.classList.toggle(this.stateClasses.isExpanded, expanded);

    if (expand) {
      expand.textContent = expanded ? 'Свернуть' : 'Все уведомления';
      expand.setAttribute('aria-expanded', String(expanded));
    }

    if (!list) return;
    list.scrollTop = 0;
    if (expanded) this.revealHidden(list);
  };

  revealHidden(list) {
    if (this.reduceMotion.matches) return;
    [...list.querySelectorAll(this.selectors.item)].slice(4).forEach((item, index) => {
      item.animate(
        [
          { opacity: 0, transform: 'translateY(-6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 220, delay: index * 45, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'backwards' },
      );
    });
  }

  static onCaptureClick = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const expandBtn = target.closest('[data-notifications-expand], .notifications-popover__all-btn');
    if (expandBtn) {
      const root = expandBtn.closest('[data-notifications]') || expandBtn.closest('.header__notifications');
      const instance = NotificationsPopover.for(root);
      if (!instance?.resolve().popover) return;

      event.preventDefault();
      event.stopPropagation();
      instance.setOpen(true);
      instance.setExpanded(!instance.isExpanded);
      return;
    }

    const trigger = target.closest('[data-notifications-trigger], .header__icon-btn--notifications');
    if (trigger) {
      const root = trigger.closest('[data-notifications]')
        || trigger.closest('.header__notifications')
        || trigger.parentElement;
      if (!root) return;

      const hasPopover = root.querySelector('[data-notifications-popover], .notifications-popover');
      if (!hasPopover) return;

      const instance = NotificationsPopover.for(root);
      event.preventDefault();
      event.stopPropagation();
      instance.setOpen(!instance.isOpen);
      return;
    }

    NotificationsPopover.instances.forEach((instance) => {
      if (instance.isOpen && !instance.root.contains(target)) instance.setOpen(false);
    });
  };

  static onKeyDown = (event) => {
    if (event.key !== 'Escape') return;
    NotificationsPopover.instances.forEach((instance) => {
      if (!instance.isOpen) return;
      instance.setOpen(false);
      instance.resolve().trigger?.focus?.({ preventScroll: true });
    });
  };

  static bindGlobal() {
    if (NotificationsPopover.globalBound) return;
    NotificationsPopover.globalBound = true;
    NotificationsPopover.injectStyles();
    document.addEventListener('click', NotificationsPopover.onCaptureClick, true);
    document.addEventListener('keydown', NotificationsPopover.onKeyDown);
  }

  static injectStyles() {
    if (document.getElementById(NotificationsPopover.styleId)) return;
    const style = document.createElement('style');
    style.id = NotificationsPopover.styleId;
    style.textContent = `
      .header__notifications { position: relative; }
      .header__notifications.is-open .notifications-popover,
      .notifications-popover.is-open {
        opacity: 1; visibility: visible; pointer-events: auto; transform: translateY(0);
      }
      .header__notifications.is-open .header__icon-btn--notifications {
        color: var(--color-accent, #00ba78);
      }
      .notifications-popover.is-expanded .notifications-popover__list {
        max-height: min(28.75rem, calc(100vh - 9.375rem));
        overflow-y: auto; overscroll-behavior: contain;
        scrollbar-width: thin; scrollbar-color: #3a423f transparent;
      }
      .notifications-popover.is-expanded .notifications-popover__list .notifications-popover__item:nth-child(n + 5) {
        display: block;
      }
      .notifications-popover__read-all {
        margin-left: auto; margin-right: 8px; padding: 2px 8px;
        font-size: 11.5px; font-weight: 500; color: var(--color-accent, #00ba78);
        background: transparent; border: 1px solid rgba(0,186,120,0.3); border-radius: 6px; cursor: pointer;
      }
      .notifications-popover__read-all:hover { background: rgba(0,186,120,0.12); }
      .notifications-popover__empty {
        padding: 18px 14px; text-align: center; font-size: 13px; color: var(--color-text-secondary, #8c8c8c);
      }
      .header__user-chip {
        display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px;
        border-radius: var(--border-radius-sm, 6px); background: var(--color-dark-surface, #2d2d2d);
        border: 1px solid var(--border-color-light, #363636); color: var(--color-text-light, #fff);
        font-size: 14px; font-weight: 500; text-decoration: none;
      }
      .header__user-chip:hover { border-color: var(--color-primary, #228e5d); }
      .header__user-avatar { width: 24px; height: 24px; border-radius: 999px; object-fit: cover; }
      .header__user-name { max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    `;
    document.head.appendChild(style);
  }

  destroy() {
    NotificationsPopover.instances.delete(this.root);
    this.setOpen(false);
  }
}

export default NotificationsPopover;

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
    NotificationsPopover.bindGlobal();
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

  /* ----------.Elements ---------- */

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

  get isOpen() {
    return this.root.classList.contains(this.stateClasses.isOpen);
  }

  get isExpanded() {
    const { popover } = this.resolve();
    return Boolean(popover?.classList.contains(this.stateClasses.isExpanded));
  }

  /* ---------- Состояние ---------- */

  setOpen = (open) => {
    const { popover, trigger } = this.resolve();
    this.root.classList.toggle(this.stateClasses.isOpen, open);
    popover?.classList.toggle(this.stateClasses.isOpen, open);
    trigger?.setAttribute('aria-expanded', String(open));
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

  /* ---------- Единая точка перехвата ---------- */

  static onCaptureClick = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    // «Все уведомления» / «Свернуть»
    const expandBtn = target.closest('[data-notifications-expand], .notifications-popover__all-btn');
    if (expandBtn) {
      const root = expandBtn.closest('[data-notifications]')
        || expandBtn.closest('.header__notifications');
      const instance = NotificationsPopover.for(root);
      if (!instance?.resolve().popover) return;

      event.preventDefault();
      event.stopPropagation();
      instance.setOpen(true);
      instance.setExpanded(!instance.isExpanded);
      return;
    }

    // Колокольчик
    const trigger = target.closest('[data-notifications-trigger], .header__icon-btn--notifications');
    if (trigger) {
      const root = trigger.closest('[data-notifications]')
        || trigger.closest('.header__notifications')
        || trigger.parentElement;
      if (!root) return;

      const hasPopover = root.querySelector('[data-notifications-popover], .notifications-popover');
      // Колокольчик-ссылка без поповера — оставляем переход на notifications.html
      if (!hasPopover) return;

      const instance = NotificationsPopover.for(root);
      event.preventDefault();
      event.stopPropagation();
      instance.setOpen(!instance.isOpen);
      return;
    }

    // Клик вне — закрываем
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
    // capture: true — срабатывает раньше любых обработчиков на самой кнопке
    document.addEventListener('click', NotificationsPopover.onCaptureClick, true);
    document.addEventListener('keydown', NotificationsPopover.onKeyDown);
  }

  /* ---------- Гарантированные стили состояний ---------- */

  static injectStyles() {
    if (document.getElementById(NotificationsPopover.styleId)) return;
    const style = document.createElement('style');
    style.id = NotificationsPopover.styleId;
    style.textContent = `
      .header__notifications { position: relative; }

      .header__notifications.is-open .notifications-popover,
      .notifications-popover.is-open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0);
      }

      .header__notifications.is-open .header__icon-btn--notifications {
        color: var(--color-accent, #00ba78);
      }

      .notifications-popover.is-expanded .notifications-popover__list {
        max-height: min(28.75rem, calc(100vh - 9.375rem));
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: #3a423f transparent;
      }

      .notifications-popover.is-expanded .notifications-popover__list .notifications-popover__item:nth-child(n + 5) {
        display: block;
      }

      .notifications-popover.is-expanded .notifications-popover__list::-webkit-scrollbar {
        width: 0.375rem;
      }
      .notifications-popover.is-expanded .notifications-popover__list::-webkit-scrollbar-track {
        background: transparent;
      }
      .notifications-popover.is-expanded .notifications-popover__list::-webkit-scrollbar-thumb {
        background-color: #3a423f;
        border-radius: 999px;
      }
      .notifications-popover.is-expanded .notifications-popover__list::-webkit-scrollbar-thumb:hover {
        background-color: var(--color-primary, #228e5d);
      }

      .notifications-popover__all-btn[aria-expanded='true'] {
        color: var(--color-text-light, #fff);
        background-color: rgba(255, 255, 255, 0.06);
      }
    `;
    document.head.appendChild(style);
  }

  destroy() {
    NotificationsPopover.instances.delete(this.root);
    this.setOpen(false);
  }
}

const boot = () => NotificationsPopover.initAll();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export const initNotificationsPopover = boot;
export default NotificationsPopover;
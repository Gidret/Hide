import { getSessionUser } from '../api.js';

class AuthRequiredModal {
  static instance = null;

  selectors = {
    root: '[data-auth-required-modal]',
    dialog: '[data-auth-required-dialog]',
    message: '[data-auth-required-message]',
    close: '[data-auth-required-close]',
    trigger: '[data-auth-required]',
  };

  stateClasses = {
    isOpen: 'is-open',
    isClosing: 'is-closing',
  };

  defaultMessage = 'Это действие доступно только зарегистрированным пользователям. Создайте аккаунт или войдите в существующий, чтобы продолжить.';

  actionMessages = {
    like: 'Ставить лайки могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы отмечать понравившиеся темы.',
    comment: 'Комментировать темы могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы участвовать в обсуждениях.',
    post: 'Создавать темы могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы опубликовать свою первую статью.',
    bookmark: 'Добавлять темы в закладки могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы сохранять понравившееся.',
    repost: 'Делиться темами могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы делать репосты.',
    follow: 'Подписываться на авторов могут только зарегистрированные пользователи. Создайте аккаунт или войдите, чтобы следить за новыми темами.',
    personal: 'Запрашивать личный доступ могут только зарегистрированные пользователи.',
    report: 'Отправлять жалобы могут только зарегистрированные пользователи.',
  };

  constructor() {
    if (AuthRequiredModal.instance) return AuthRequiredModal.instance;
    AuthRequiredModal.instance = this;

    this.rootElement = document.querySelector(this.selectors.root) || this.createFallbackModal();
    this.dialogElement = this.rootElement.querySelector(this.selectors.dialog);
    this.messageElement = this.rootElement.querySelector(this.selectors.message);
    this.isOpen = false;
    this.previousFocus = null;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.bindEvents();
  }

  createFallbackModal() {
    const wrap = document.createElement('div');
    wrap.className = 'auth-required-modal';
    wrap.dataset.authRequiredModal = '';
    wrap.hidden = true;
    wrap.innerHTML = `
      <div class="auth-required-modal__backdrop" data-auth-required-close></div>
      <div class="auth-required-modal__dialog" data-auth-required-dialog role="dialog" aria-modal="true" tabindex="-1">
        <button class="auth-required-modal__close" type="button" data-auth-required-close aria-label="Закрыть окно">✕</button>
        <h2 class="auth-required-modal__title">Требуется аккаунт</h2>
        <p class="auth-required-modal__text" data-auth-required-message></p>
        <div class="auth-required-modal__actions">
          <a class="auth-required-modal__btn auth-required-modal__btn--primary" href="auth.html?mode=register" data-auth-required-primary>Зарегистрироваться</a>
          <a class="auth-required-modal__btn auth-required-modal__btn--ghost" href="auth.html?mode=login">Уже есть аккаунт? Войти</a>
        </div>
        <p class="auth-required-modal__note">
          Читать форум можно и без аккаунта ·
          <button class="auth-required-modal__note-dismiss" type="button" data-auth-required-close>продолжить чтение</button>
        </p>
      </div>`;
    document.body.appendChild(wrap);
    return wrap;
  }

  open(action = '') {
    if (this.isOpen) return;
    this.isOpen = true;
    this.previousFocus = document.activeElement;

    const key = String(action || '').trim().toLowerCase();
    this.messageElement.textContent = this.actionMessages[key] || this.defaultMessage;

    this.rootElement.hidden = false;
    this.rootElement.classList.remove(this.stateClasses.isClosing);
    void this.rootElement.offsetWidth;
    this.rootElement.classList.add(this.stateClasses.isOpen);
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      const target = this.rootElement.querySelector('[data-auth-required-primary]')
        || this.dialogElement;
      target?.focus({ preventScroll: true });
    });

    document.dispatchEvent(new CustomEvent('auth:required-opened', { detail: { action: key } }));
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.rootElement.classList.add(this.stateClasses.isClosing);

    const finish = () => {
      this.rootElement.classList.remove(this.stateClasses.isOpen, this.stateClasses.isClosing);
      this.rootElement.hidden = true;
      document.body.style.overflow = '';
      if (this.previousFocus && document.contains(this.previousFocus)) {
        this.previousFocus.focus({ preventScroll: true });
      }
      document.dispatchEvent(new CustomEvent('auth:required-closed'));
    };

    if (this.reduceMotion.matches) {
      finish();
      return;
    }

    const dialog = this.dialogElement;
    const onEnd = (event) => {
      if (event.target !== dialog) return;
      dialog.removeEventListener('animationend', onEnd);
      finish();
    };
    dialog.addEventListener('animationend', onEnd);
    setTimeout(() => {
      if (!this.isOpen && !this.rootElement.hidden) {
        dialog.removeEventListener('animationend', onEnd);
        finish();
      }
    }, 320);
  }

  getFocusable() {
    return [...this.dialogElement.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )].filter((el) => el.offsetParent !== null);
  }

  onDocumentClick = async (event) => {
    const trigger = event.target.closest(this.selectors.trigger);
    if (trigger) {
      const user = await getSessionUser();
      if (!user) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.open(trigger.dataset.authRequired || '');
        return;
      }
    }
    if (!this.isOpen) return;
    if (event.target.closest(this.selectors.close)) {
      this.close();
    }
  };

  onKeydown = (event) => {
    if (!this.isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = this.getFocusable();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  onExternalOpen = (event) => {
    this.open(event.detail?.action || '');
  };

  bindEvents() {
    document.addEventListener('click', this.onDocumentClick);
    document.addEventListener('keydown', this.onKeydown);
    document.addEventListener('auth:required', this.onExternalOpen);
  }
}

export default AuthRequiredModal;

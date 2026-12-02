import { apiFetch, setSessionUser } from '../api.js';

class AuthView {
  static instance = null;

  selectors = {
    card: '.auth-card',
    switchBtn: '[data-switch-mode]',
    form: '.auth-form',
    loginForm: '.auth-form--login, [aria-label="Вход в аккаунт"] .auth-form',
    registerForm: '.auth-form--register, [aria-label="Регистрация"] .auth-form',
    input: '.auth-field__input',
    submit: '.auth-submit',
  };

  stateClasses = {
    isSubmitting: 'is-submitting',
    isInvalid: 'is-invalid',
  };

  modes = {
    login: 'login',
    register: 'register',
  };

  transitionDuration = 650;

  constructor() {
    if (AuthView.instance) return AuthView.instance;
    AuthView.instance = this;

    this.card = document.querySelector(this.selectors.card);
    if (!this.card) return;

    this.switchButtons = [...document.querySelectorAll(this.selectors.switchBtn)];
    this.forms = [...this.card.querySelectorAll(this.selectors.form)];
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.isTransitioning = false;
    this.isSubmitting = false;
    this.transitionTimer = null;

    const queryMode = new URLSearchParams(window.location.search).get('mode');
    const initialMode = queryMode || this.card.dataset.mode;
    this.mode = initialMode === this.modes.register ? this.modes.register : this.modes.login;

    this.applyMode(this.mode, { immediate: true });
    this.bindEvents();
  }

  /* ---------- Переключение режимов ---------- */

  setMode = (nextMode) => {
    if (!Object.values(this.modes).includes(nextMode)) return;
    if (nextMode === this.mode && !this.isTransitioning) return;

    this.mode = nextMode;
    this.applyMode(nextMode, { immediate: this.reduceMotion.matches });

    document.dispatchEvent(new CustomEvent('auth:mode-change', {
      detail: { mode: nextMode },
    }));
  };

  applyMode(mode, { immediate = false } = {}) {
    clearTimeout(this.transitionTimer);
    this.card.dataset.mode = mode;

    this.switchButtons.forEach((btn) => {
      const isCurrentTarget = btn.dataset.switchMode === mode;
      btn.setAttribute('aria-pressed', String(isCurrentTarget));
    });

    if (immediate) {
      this.isTransitioning = false;
      this.focusFirstVisibleInput(mode);
      return;
    }

    this.isTransitioning = true;
    this.transitionTimer = setTimeout(() => {
      this.isTransitioning = false;
      this.focusFirstVisibleInput(mode);
    }, this.transitionDuration);
  }

  focusFirstVisibleInput(mode) {
    const targetForm = mode === this.modes.register
      ? this.card.querySelector(this.selectors.registerForm)
      : this.card.querySelector(this.selectors.loginForm);

    const firstInput = targetForm?.querySelector(this.selectors.input);
    firstInput?.focus({ preventScroll: true });
  }

  /* ---------- Визуальная валидация форм ---------- */

  setFormError(form, message) {
    const box = form?.querySelector('[data-auth-error]');
    if (!box) return;
    if (!message) {
      box.textContent = '';
      box.hidden = true;
      return;
    }
    box.textContent = message;
    box.hidden = false;
  }

  validateForm(form) {
    const isRegister = form.matches('.auth-form--register') || this.mode === this.modes.register;
    const inputs = [...form.querySelectorAll(this.selectors.input)];
    let isValid = true;
    let firstMsg = '';

    inputs.forEach((input) => {
      const value = input.value.trim();
      let fieldValid = true;
      let msg = '';

      if (input.hasAttribute('required') && !value) {
        fieldValid = false;
        msg = 'Заполните все обязательные поля';
      } else if ((input.type === 'email' || (!isRegister && input.name === 'email' && value.includes('@'))) && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        fieldValid = false;
        msg = 'Введите корректный email';
      } else if (isRegister && input.name === 'username' && !/^[a-zA-Z0-9_-]{3,32}$/.test(value)) {
        fieldValid = false;
        msg = 'Никнейм: 3-32 символа (латиница, цифры, _ или -)';
      } else if (isRegister && input.name === 'password' && input.value.length < 6) {
        fieldValid = false;
        msg = 'Пароль должен содержать не менее 6 символов';
      } else if (input.name === 'confirm_password') {
        const passwordInput = form.querySelector('input[name="password"]');
        if (passwordInput && input.value !== passwordInput.value) {
          fieldValid = false;
          msg = 'Пароли не совпадают';
        }
      }

      input.classList.toggle(this.stateClasses.isInvalid, !fieldValid);
      input.setAttribute('aria-invalid', String(!fieldValid));
      if (!fieldValid) {
        isValid = false;
        if (!firstMsg && msg) firstMsg = msg;
      }
    });

    this.setFormError(form, firstMsg);
    return isValid;
  }

  /* ---------- События ---------- */

  onSwitchClick = (event) => {
    const btn = event.currentTarget;
    const nextMode = btn.dataset.switchMode;
    this.setMode(nextMode);
  };

  onInput = (event) => {
    const input = event.target.closest(this.selectors.input);
    if (!input) return;
    if (input.classList.contains(this.stateClasses.isInvalid)) {
      input.classList.remove(this.stateClasses.isInvalid);
      input.removeAttribute('aria-invalid');
    }
    this.setFormError(event.currentTarget, '');
  };

  getRedirectTarget() {
    const next = new URLSearchParams(window.location.search).get('next');
    if (next && /^[a-zA-Z0-9._/?=&%#-]+$/.test(next) && !next.startsWith('//') && !/^https?:/i.test(next)) {
      return next;
    }
    return 'index.html';
  }

  onSubmit = async (event) => {
    event.preventDefault();
    if (this.isSubmitting) return;

    const form = event.currentTarget;
    const submitBtn = form.querySelector(this.selectors.submit);

    if (!this.validateForm(form)) {
      const firstInvalid = form.querySelector(`${this.selectors.input}.${this.stateClasses.isInvalid}`);
      firstInvalid?.focus();
      return;
    }

    const isRegister = form.matches('.auth-form--register') || this.mode === this.modes.register;
    const fd = new FormData(form);
    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
    const payload = isRegister
      ? {
          username: String(fd.get('username') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          password: String(fd.get('password') || ''),
          confirm_password: String(fd.get('confirm_password') || ''),
          notifications: Boolean(fd.get('notifications')),
        }
      : {
          email: String(fd.get('email') || '').trim(),
          password: String(fd.get('password') || ''),
          remember: Boolean(fd.get('remember')),
        };

    this.setFormError(form, '');
    this.isSubmitting = true;
    submitBtn?.classList.add(this.stateClasses.isSubmitting);
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await apiFetch(endpoint, { method: 'POST', body: payload });
      setSessionUser(res.user);
      document.dispatchEvent(new CustomEvent('auth:submit', {
        detail: { mode: isRegister ? 'register' : 'login', user: res.user },
      }));
      window.location.href = this.getRedirectTarget();
    } catch (err) {
      this.setFormError(form, err.message || 'Ошибка авторизации');
      if (err.field) {
        const badInput = form.querySelector(`[name="${CSS.escape(err.field)}"]`);
        if (badInput) {
          badInput.classList.add(this.stateClasses.isInvalid);
          badInput.setAttribute('aria-invalid', 'true');
          badInput.focus();
        }
      }
      submitBtn?.classList.remove(this.stateClasses.isSubmitting);
      if (submitBtn) submitBtn.disabled = false;
      this.isSubmitting = false;
    }
  };

  onKeydown = (event) => {
    if (event.key !== 'Escape') return;
    const activeInput = document.activeElement?.closest(this.selectors.input);
    if (activeInput && activeInput.value) {
      activeInput.value = '';
      activeInput.classList.remove(this.stateClasses.isInvalid);
      activeInput.removeAttribute('aria-invalid');
    }
  };

  bindEvents() {
    this.switchButtons.forEach((btn) => {
      btn.addEventListener('click', this.onSwitchClick);
    });

    this.forms.forEach((form) => {
      form.addEventListener('input', this.onInput);
      form.addEventListener('submit', this.onSubmit);
    });

    this.card.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-toggle-password]');
      if (!toggle) return;
      const input = toggle.closest('.auth-field')?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
    });

    this.card.addEventListener('keydown', this.onKeydown);

    window.addEventListener('pageshow', () => {
      this.isSubmitting = false;
      this.forms.forEach((f) => {
        const btn = f.querySelector(this.selectors.submit);
        btn?.classList.remove(this.stateClasses.isSubmitting);
        if (btn) btn.disabled = false;
      });
    });
  }
}

export default AuthView;
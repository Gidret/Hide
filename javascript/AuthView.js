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
    this.transitionTimer = null;

    const initialMode = this.card.dataset.mode;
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

  validateForm(form) {
    const inputs = [...form.querySelectorAll(this.selectors.input)];
    let isValid = true;

    inputs.forEach((input) => {
      const value = input.value.trim();
      let fieldValid = true;

      if (input.hasAttribute('required') && !value) {
        fieldValid = false;
      } else if (input.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        fieldValid = false;
      } else if (input.name === 'confirm_password') {
        const passwordInput = form.querySelector('input[name="password"]');
        if (passwordInput && input.value !== passwordInput.value) {
          fieldValid = false;
        }
      }

      input.classList.toggle(this.stateClasses.isInvalid, !fieldValid);
      input.setAttribute('aria-invalid', String(!fieldValid));
      if (!fieldValid) isValid = false;
    });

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
  };

  onSubmit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitBtn = form.querySelector(this.selectors.submit);

    if (!this.validateForm(form)) {
      const firstInvalid = form.querySelector(`${this.selectors.input}.${this.stateClasses.isInvalid}`);
      firstInvalid?.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.classList.add(this.stateClasses.isSubmitting);
      setTimeout(() => submitBtn.classList.remove(this.stateClasses.isSubmitting), 450);
    }

    const formData = Object.fromEntries(new FormData(form).entries());
    document.dispatchEvent(new CustomEvent('auth:submit', {
      detail: { mode: this.mode, data: formData },
    }));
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

    this.card.addEventListener('keydown', this.onKeydown);
  }
}

const boot = () => new AuthView();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default AuthView;
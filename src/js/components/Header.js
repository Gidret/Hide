import { avatarUrl, escapeHtml, getSessionUser, logout } from '../api.js';

class Header {
  static instance = null;

  selectors = {
    root: '[data-header], [data-js-header]',
    dropdownItem: '[data-dropdown]',
    dropdownToggle: '[data-dropdown-toggle]',
    dropdownMenu: '[data-dropdown-menu]',
    authPanel: '.header__auth-buttons',
    userPanel: '.header__user-panel',
    searchForm: '[data-header-search]',
    logo: '[data-logo]',
  };

  stateClasses = {
    isOpen: 'is-open',
    isActive: 'is-active',
  };

  constructor() {
    if (Header.instance) return Header.instance;
    Header.instance = this;

    this.rootElement = document.querySelector(this.selectors.root);
    if (!this.rootElement) return;

    this.dropdownToggles = [...this.rootElement.querySelectorAll(this.selectors.dropdownToggle)];
    this.userPanel = this.rootElement.querySelector(this.selectors.userPanel);

    this.bindEvents();
    this.syncAuth();
  }

  async syncAuth() {
    const user = await getSessionUser();
    this.renderAuthState(user);
  }

  renderAuthState(user) {
    if (!this.userPanel) return;
    let authContainer = this.userPanel.querySelector(this.selectors.authPanel);
    if (!authContainer) {
      authContainer = document.createElement('div');
      authContainer.className = 'header__auth-buttons';
      this.userPanel.appendChild(authContainer);
    }

    if (!user) {
      authContainer.innerHTML = `
        <a class="header__auth-btn header__auth-btn--login" href="auth.html?mode=login" data-open-auth="login">Войти</a>
        <a class="header__auth-btn header__auth-btn--register" href="auth.html?mode=register" data-open-auth="register">Регистрация</a>
      `;
      return;
    }

    const name = escapeHtml(user.display_name || user.username);
    const ava = escapeHtml(avatarUrl(user));
    authContainer.innerHTML = `
      <a class="header__user-chip" href="profile.html" title="Личный кабинет ${name}">
        <img class="header__user-avatar" src="${ava}" alt="${name}" width="26" height="26" />
        <span class="header__user-name">${name}</span>
      </a>
      <button class="header__auth-btn header__auth-btn--login" type="button" data-logout-btn>Выйти</button>
    `;

    authContainer.querySelector('[data-logout-btn]')?.addEventListener('click', async () => {
      await logout();
      if (window.location.pathname.endsWith('/profile.html') && !new URLSearchParams(window.location.search).get('user')) {
        window.location.href = 'index.html';
      }
    });
  }

  closeAll = () => {
    this.dropdownToggles.forEach((toggle) => {
      const item = toggle.closest(this.selectors.dropdownItem);
      const menu = item?.querySelector(this.selectors.dropdownMenu);
      if (!item || !menu) return;

      item.classList.remove(this.stateClasses.isOpen);
      toggle.setAttribute('aria-expanded', 'false');
    });
  };

  onDropdownToggleClick = (event) => {
    event.preventDefault();
    event.stopPropagation();

    const toggle = event.currentTarget;
    const item = toggle.closest(this.selectors.dropdownItem);
    const menu = item?.querySelector(this.selectors.dropdownMenu);
    if (!item || !menu) return;

    const wasOpen = item.classList.contains(this.stateClasses.isOpen);
    this.closeAll();

    if (!wasOpen) {
      item.classList.add(this.stateClasses.isOpen);
      toggle.setAttribute('aria-expanded', 'true');
    }
  };

  onDocumentClick = (event) => {
    if (!event.target.closest(this.selectors.dropdownItem)) {
      this.closeAll();
    }
  };

  onKeydown = (event) => {
    if (event.key === 'Escape') {
      this.closeAll();
    }
  };

  bindEvents() {
    this.dropdownToggles.forEach((toggle) => {
      toggle.addEventListener('click', this.onDropdownToggleClick);
    });

    const searchForm = this.rootElement.querySelector(this.selectors.searchForm);
    searchForm?.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = searchForm.querySelector('input')?.value.trim() || '';
      window.location.href = query ? `index.html?q=${encodeURIComponent(query)}` : 'index.html';
    });

    const logo = this.rootElement.querySelector(this.selectors.logo);
    logo?.addEventListener('error', () => {
      const span = document.createElement('span');
      span.className = 'header__logo-text';
      span.textContent = 'HIDE';
      logo.replaceWith(span);
    }, { once: true });

    document.addEventListener('click', this.onDocumentClick);
    document.addEventListener('keydown', this.onKeydown);
    document.addEventListener('auth:changed', (event) => {
      this.renderAuthState(event.detail?.user || null);
    });
  }
}

export default Header;

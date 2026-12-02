import {
  apiFetch,
  avatarUrl,
  escapeHtml as esc,
  formatShortDate,
  getSessionUser,
  plural,
  requireAuthOrPrompt,
  setSessionUser,
  stripBBCode,
} from '../api.js';

const MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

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
    this.followBtn = document.querySelector('[data-profile-follow]');
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab');
    this.targetUsername = (params.get('user') || '').trim();
    this.active = this.tabs.includes(initialTab) ? initialTab : 'posts';
    this.previousFocus = null;
    this.profileData = null;
    this.pendingAvatarFile = null;
    this.avatarReset = false;
    this.isSaving = false;

    this.bind();
    this.loadProfile();
  }

  async loadProfile() {
    try {
      const endpoint = this.targetUsername
        ? `/api/users/${encodeURIComponent(this.targetUsername)}`
        : '/api/users/me/profile';

      const data = await apiFetch(endpoint);
      this.profileData = data;
      this.renderProfile(data);
      this.setTab(this.active);
    } catch (err) {
      if (err.status === 401 && !this.targetUsername) {
        window.location.href = 'auth.html?next=profile.html';
        return;
      }
      this.toast(err.message || 'Не удалось загрузить профиль', 'danger');
      const heroName = document.querySelector('[data-hero-name]');
      const heroBio = document.querySelector('[data-hero-bio]');
      if (heroName) heroName.textContent = 'Профиль не найден';
      if (heroBio) heroBio.textContent = err.message || 'Проверьте имя пользователя или войдите в аккаунт.';
    }
  }

  /* ---------- Отрисовка профиля ---------- */

  renderProfile(data) {
    const user = data.user || {};
    const stats = data.stats || {};
    const isOwn = Boolean(data.is_own);
    const displayName = user.display_name || user.username || 'Пользователь';
    const ava = avatarUrl(user);

    document.title = isOwn ? `Личный кабинет — ${displayName}` : `${displayName} — Профиль`;

    const crumbName = document.querySelector('[data-crumb-name]');
    if (crumbName) crumbName.textContent = displayName;

    const crumbsCurrent = document.querySelector('.profile-crumbs__current');
    if (crumbsCurrent) crumbsCurrent.textContent = isOwn ? 'Личный кабинет' : `@${user.username}`;

    const heroAvatar = document.querySelector('[data-hero-avatar]');
    if (heroAvatar) {
      heroAvatar.src = ava;
      heroAvatar.alt = `Аватар ${displayName}`;
    }

    const avaTrigger = document.querySelector('[data-avatar-trigger]');
    if (avaTrigger) {
      avaTrigger.disabled = !isOwn;
      const overlay = avaTrigger.querySelector('.profile-avatar__overlay');
      if (overlay) overlay.hidden = !isOwn;
    }

    const presence = document.querySelector('.profile-hero__presence');
    if (presence) {
      if (user.is_online) {
        presence.innerHTML = '<i></i> онлайн';
        presence.classList.remove('is-offline');
      } else {
        presence.innerHTML = `<i></i> был(а) ${esc(formatShortDate(user.last_seen_at))}`;
        presence.classList.add('is-offline');
      }
    }

    const heroName = document.querySelector('[data-hero-name]');
    if (heroName) heroName.textContent = displayName;

    const heroHandle = document.querySelector('[data-hero-handle]');
    if (heroHandle) heroHandle.textContent = `@${user.username || ''}`;

    const heroBadge = document.querySelector('.profile-hero__badge');
    if (heroBadge) {
      heroBadge.textContent = user.role_badge || 'Участник';
      heroBadge.hidden = !user.role_badge;
    }

    const heroBio = document.querySelector('[data-hero-bio]');
    if (heroBio) {
      heroBio.textContent = user.bio || 'Пользователь пока не рассказал о себе.';
    }

    const joinedItem = document.querySelector('[data-hero-joined]') || document.querySelector('.profile-hero__meta li:first-child');
    if (joinedItem && user.created_at) {
      const d = new Date(user.created_at);
      if (!Number.isNaN(d.getTime())) {
        joinedItem.innerHTML = `<svg width="14" height="14"><use href="#i-calendar"/></svg> На форуме с ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
      }
    }

    const cityRow = document.querySelector('[data-hero-location]');
    if (cityRow) {
      cityRow.hidden = !user.location;
      const span = cityRow.querySelector('span');
      if (span) span.textContent = user.location || '';
    }

    const linkRow = document.querySelector('[data-hero-link]');
    if (linkRow) {
      linkRow.hidden = !user.website_url;
      if (user.website_url) {
        const a = linkRow.querySelector('a');
        if (a) {
          a.textContent = user.website_url;
          a.href = /^https?:\/\//i.test(user.website_url)
            ? user.website_url
            : `https://${user.website_url}`;
        }
      }
    }

    document.querySelectorAll('[data-edit-open]').forEach((btn) => {
      btn.hidden = !isOwn;
    });

    if (this.followBtn) {
      this.followBtn.hidden = isOwn;
      this.followBtn.classList.toggle('is-following', Boolean(data.is_following));
      this.followBtn.setAttribute('aria-pressed', String(Boolean(data.is_following)));
      this.followBtn.textContent = data.is_following ? 'Вы подписаны' : 'Подписаться';
    }

    this.syncCount('posts', stats.posts_count ?? (data.posts || []).length);
    this.syncCount('followers', stats.followers_count ?? (data.followers || []).length);
    this.syncCount('following', stats.following_count ?? (data.following || []).length);
    this.syncCount('likes', stats.likes_given_count ?? (data.likes || []).length);
    this.syncCount('reposts', stats.reposts_given_count ?? (data.reposts || []).length);

    const likesStatBtn = document.querySelector('[data-stat="likes"]');
    if (likesStatBtn && stats.likes_received_count !== undefined) {
      likesStatBtn.title = `Поставлено: ${stats.likes_given_count || 0} · Получено: ${stats.likes_received_count || 0}`;
    }
    const repostsStatBtn = document.querySelector('[data-stat="reposts"]');
    if (repostsStatBtn && stats.reposts_received_count !== undefined) {
      repostsStatBtn.title = `Сделано: ${stats.reposts_given_count || 0} · Получено: ${stats.reposts_received_count || 0}`;
    }

    this.fillEditModal(user);
    this.renderPanels(data);
  }

  fillEditModal(user) {
    if (!this.edit) return;
    const avaImg = this.edit.querySelector('[data-edit-avatar]');
    if (avaImg) avaImg.src = avatarUrl(user);

    const nick = this.edit.querySelector('[data-nick]');
    if (nick) nick.value = user.display_name || user.username || '';

    const bio = this.edit.querySelector('[data-bio]');
    if (bio) bio.value = user.bio || '';

    const loc = this.edit.querySelector('[data-location]');
    if (loc) loc.value = user.location || '';

    const link = this.edit.querySelector('[data-link]');
    if (link) link.value = user.website_url || '';

    this.pendingAvatarFile = null;
    this.avatarReset = false;
    this.counters();
  }

  renderPanels(data) {
    const isOwn = Boolean(data.is_own);
    const panelMap = Object.fromEntries(this.panels.map((p) => [p.dataset.panel, p]));

    if (panelMap.posts) {
      panelMap.posts.innerHTML = (data.posts || [])
        .map((th) => this.postItemHTML(th, { showDelete: isOwn }))
        .join('');
    }
    if (panelMap.followers) {
      panelMap.followers.innerHTML = (data.followers || [])
        .map((person) => this.personCardHTML(person))
        .join('');
    }
    if (panelMap.following) {
      panelMap.following.innerHTML = (data.following || [])
        .map((person) => this.personCardHTML(person))
        .join('');
    }
    if (panelMap.likes) {
      panelMap.likes.innerHTML = (data.likes || [])
        .map((item) => this.postItemHTML(item.thread, {
          captionType: 'likes',
          captionText: `${isOwn ? 'Лайкнули' : 'Лайк'} · ${formatShortDate(item.action_at)}`,
          actionDate: item.action_at,
        }))
        .join('');
    }
    if (panelMap.reposts) {
      panelMap.reposts.innerHTML = (data.reposts || [])
        .map((item) => this.postItemHTML(item.thread, {
          captionType: 'reposts',
          captionText: `${isOwn ? 'Сделали репост' : 'Репост'} · ${formatShortDate(item.action_at)}`,
          actionDate: item.action_at,
        }))
        .join('');
    }
  }

  postItemHTML(th, { showDelete = false, captionType = '', captionText = '', actionDate = '' } = {}) {
    if (!th) return '';
    const author = th.author || {};
    const authorName = author.display_name || author.username || 'Пользователь';
    const profileHref = `profile.html?user=${encodeURIComponent(author.username || '')}`;
    const excerpt = stripBBCode(th.content || '').slice(0, 180) || 'Открыть тему...';
    const views = Number(th.views_count || 0);
    const dateISO = actionDate || th.created_at || '';

    const captionHTML = captionText
      ? `<span class="profile-item__caption profile-item__caption--${captionType}"><i></i>${esc(captionText)}</span>`
      : '';

    const deleteHTML = showDelete
      ? `<button class="profile-icon-btn" type="button" data-action="delete" aria-label="Удалить пост"><svg width="14" height="14"><use href="#i-trash"/></svg></button>`
      : '';

    return `
      <div class="profile-item" data-date="${esc(dateISO)}" data-popularity="${views}">
        ${captionHTML}
        <article class="post-card" data-post-id="${th.id}">
          <div class="post-card__header">
            <div class="post-card__author">
              <a class="post-card__author-link" href="${profileHref}">
                <img class="post-card__avatar" src="${esc(avatarUrl(author))}" alt="" width="22" height="22" />
                <span class="post-card__username">${esc(authorName)}</span>
              </a>
              <span class="post-card__topic">${esc(th.category?.name || '')}</span>
            </div>
            <div class="post-card__meta">
              <time class="post-card__date" datetime="${esc(th.created_at || '')}">${esc(formatShortDate(th.created_at))}</time>
            </div>
          </div>
          <div class="post-card__body">
            <h2 class="post-card__title">
              <a class="post-card__title-link" href="post.html?id=${th.id}">${esc(th.title)}</a>
            </h2>
            <p class="post-card__excerpt">${esc(excerpt)}</p>
          </div>
          <div class="post-card__footer">
            <div class="post-card__actions">
              <button class="post-card__action ${th.is_liked ? 'is-active' : ''}" type="button" data-action="like" aria-pressed="${Boolean(th.is_liked)}">
                <svg class="post-card__action-icon" width="16" height="16"><use href="#i-like"/></svg>
                <span class="post-card__action-count" data-likes-count>${th.likes_count || 0}</span>
              </button>
              <a class="post-card__action" href="post.html?id=${th.id}#comments">
                <svg class="post-card__action-icon" width="16" height="16"><use href="#i-comment"/></svg>
                <span class="post-card__action-count">${th.comments_count || 0}</span>
              </a>
              <button class="post-card__action ${th.is_reposted ? 'is-active' : ''}" type="button" data-action="repost" aria-pressed="${Boolean(th.is_reposted)}">
                <svg class="post-card__action-icon" width="16" height="16"><use href="#i-repost"/></svg>
                <span class="post-card__action-count" data-reposts-count>${th.reposts_count || 0}</span>
              </button>
              ${deleteHTML}
            </div>
            <div class="post-card__stats">
              <span class="post-card__views">${views.toLocaleString('ru-RU')} ${plural(views, 'просмотр', 'просмотра', 'просмотров')}</span>
            </div>
          </div>
        </article>
      </div>`;
  }

  personCardHTML(person) {
    const me = getSessionUser();
    const isMe = me && Number(me.id) === Number(person.id);
    const displayName = person.display_name || person.username;
    const href = `profile.html?user=${encodeURIComponent(person.username)}`;
    const postsStr = `${person.posts_count || 0} ${plural(person.posts_count || 0, 'пост', 'поста', 'постов')}`;
    const followersStr = `${(person.followers_count || 0).toLocaleString('ru-RU')} ${plural(person.followers_count || 0, 'подписчик', 'подписчика', 'подписчиков')}`;

    const followButton = isMe
      ? ''
      : `<button class="person-card__follow ${person.is_following ? 'is-following' : ''}" type="button" data-action="follow" data-username="${esc(person.username)}" aria-pressed="${Boolean(person.is_following)}">${person.is_following ? 'Подписаны' : 'Подписаться'}</button>`;

    return `
      <article class="person-card">
        <a href="${href}" aria-label="Профиль ${esc(displayName)}">
          <img class="person-card__avatar" src="${esc(avatarUrl(person))}" alt="" width="48" height="48" />
        </a>
        <div class="person-card__info">
          <div class="person-card__row">
            <a class="person-card__name" href="${href}">${esc(displayName)}</a>
            ${person.is_mutual ? '<span class="person-card__badge">Взаимно</span>' : ''}
          </div>
          <span class="person-card__handle">@${esc(person.username)}</span>
          <p class="person-card__bio">${esc(person.bio || 'Участник форума')}</p>
          <div class="person-card__meta">${postsStr} · ${followersStr}</div>
        </div>
        ${followButton}
      </article>`;
  }

  /* ---------- Утилиты ---------- */

  plural(n, one, few, many) {
    return plural(n, one, few, many);
  }

  countLabel(tab, n) {
    const forms = {
      posts: ['пост', 'поста', 'постов'],
      followers: ['подписчик', 'подписчика', 'подписчиков'],
      following: ['подписка', 'подписки', 'подписок'],
      likes: ['лайк', 'лайка', 'лайков'],
      reposts: ['репост', 'репоста', 'репостов'],
    }[tab];
    return `${n} ${plural(n, ...forms)}`;
  }

  panel() {
    return this.panels.find((p) => p.dataset.panel === this.active);
  }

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
    if (this.search) {
      this.search.value = '';
      this.search.placeholder = this.searchHints[tab];
    }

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
    if (this.reduceMotion.matches || !this.panel()) return;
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
    if (!panel) return;
    const mode = this.sort?.value || 'new';
    [...panel.children].sort((a, b) => {
      if (mode === 'popular') return Number(b.dataset.popularity || 0) - Number(a.dataset.popularity || 0);
      const da = Date.parse(a.dataset.date) || 0;
      const db = Date.parse(b.dataset.date) || 0;
      return mode === 'old' ? da - db : db - da;
    }).forEach((item) => panel.appendChild(item));
  }

  applySearch() {
    const query = (this.search?.value || '').trim().toLowerCase();
    const panel = this.panel();
    if (!panel) return;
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
      if (this.emptyText) {
        this.emptyText.textContent = query
          ? `По запросу «${this.search.value.trim()}» в этом разделе ничего нет.`
          : 'В этом разделе пока пусто.';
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

  async onAction(event) {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'like' || action === 'repost') {
      if (!requireAuthOrPrompt(action)) return;
      const card = btn.closest('[data-post-id]');
      const threadId = card?.dataset.postId;
      if (!threadId) return;

      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}/${action}`, {
          method: 'POST',
        });
        const next = Boolean(res.active);
        btn.classList.toggle('is-active', next);
        btn.setAttribute('aria-pressed', String(next));
        const counter = btn.querySelector(action === 'like' ? '[data-likes-count]' : '[data-reposts-count]');
        if (counter) counter.textContent = String(res.count ?? 0);
        if (!this.reduceMotion.matches) {
          btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 240 });
        }
      } catch (err) {
        this.toast(err.message || 'Ошибка действия', 'danger');
      }
      return;
    }

    if (action === 'follow') {
      if (!requireAuthOrPrompt('follow')) return;
      const username = btn.dataset.username;
      if (!username) return;
      try {
        const res = await apiFetch(`/api/users/${encodeURIComponent(username)}/follow`, {
          method: 'POST',
        });
        const next = Boolean(res.following);
        btn.classList.toggle('is-following', next);
        btn.setAttribute('aria-pressed', String(next));
        btn.textContent = next ? 'Подписаны' : 'Подписаться';

        const panel = btn.closest('[data-panel]');
        if (panel?.dataset.panel === 'following' && this.profileData?.is_own && !next) {
          btn.closest('.person-card')?.remove();
          this.syncCount('following', panel.children.length);
          this.applySearch();
          this.toast('Подписка отменена', 'followers');
        }
      } catch (err) {
        this.toast(err.message || 'Не удалось изменить подписку', 'danger');
      }
      return;
    }

    if (action === 'delete') {
      if (!requireAuthOrPrompt('delete')) return;
      const item = btn.closest('.profile-item');
      const card = item?.querySelector('[data-post-id]');
      const threadId = card?.dataset.postId;
      if (!threadId) return;

      try {
        await apiFetch(`/api/threads/${encodeURIComponent(threadId)}`, { method: 'DELETE' });
        const panel = item.closest('[data-panel]');
        item.remove();
        this.syncCount('posts', panel.children.length);
        this.applySearch();
        this.toast('Пост удалён', 'danger');
      } catch (err) {
        this.toast(err.message || 'Не удалось удалить пост', 'danger');
      }
    }
  }

  /* ---------- Редактирование ---------- */

  openEdit(focusNick) {
    if (!this.edit || !this.profileData?.is_own) return;
    this.previousFocus = document.activeElement;
    this.edit.hidden = false;
    document.body.style.overflow = 'hidden';
    const nick = this.edit.querySelector('[data-nick]');
    requestAnimationFrame(() => {
      if (focusNick && nick) {
        nick.focus();
        nick.select();
      } else {
        this.dialog.focus({ preventScroll: true });
      }
    });
  }

  closeEdit() {
    if (!this.edit || this.edit.hidden) return;
    this.edit.hidden = true;
    document.body.style.overflow = '';
    this.previousFocus?.focus?.({ preventScroll: true });
  }

  counters() {
    if (!this.edit) return;
    const nick = this.edit.querySelector('[data-nick]');
    const bio = this.edit.querySelector('[data-bio]');
    const nickCounter = this.edit.querySelector('[data-nick-counter]');
    const bioCounter = this.edit.querySelector('[data-bio-counter]');
    if (nick && nickCounter) nickCounter.textContent = `${nick.value.length}/20`;
    if (bio && bioCounter) bioCounter.textContent = `${bio.value.length}/160`;
  }

  async saveEdit(event) {
    event.preventDefault();
    if (this.isSaving) return;

    const nickInput = this.edit.querySelector('[data-nick]');
    const error = this.edit.querySelector('[data-nick-error]');
    const value = nickInput.value.trim();

    let message = '';
    if (value.length < 2) message = 'Отображаемое имя: минимум 2 символа.';

    if (message) {
      nickInput.classList.add('is-invalid');
      error.textContent = message;
      error.hidden = false;
      nickInput.focus();
      return;
    }
    nickInput.classList.remove('is-invalid');
    error.hidden = true;

    this.isSaving = true;
    const submitBtn = this.edit.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      let avatarURLValue;
      if (this.pendingAvatarFile) {
        const fd = new FormData();
        fd.append('avatar', this.pendingAvatarFile);
        const up = await apiFetch('/api/users/me/avatar', { method: 'POST', body: fd });
        avatarURLValue = up.avatar_url;
      } else if (this.avatarReset) {
        avatarURLValue = 'img/avatar-default.svg';
      }

      const payload = {
        display_name: value,
        bio: this.edit.querySelector('[data-bio]').value.trim(),
        location: this.edit.querySelector('[data-location]').value.trim(),
        website_url: this.edit.querySelector('[data-link]').value.trim(),
      };
      if (avatarURLValue !== undefined) payload.avatar_url = avatarURLValue;

      const res = await apiFetch('/api/users/me', {
        method: 'PATCH',
        body: payload,
      });

      if (res?.user) {
        setSessionUser(res.user);
        if (this.profileData) {
          this.profileData.user = res.user;
          this.renderProfile(this.profileData);
        }
      }
      this.closeEdit();
      this.toast('Профиль обновлён');
    } catch (err) {
      this.toast(err.message || 'Не удалось обновить профиль', 'danger');
    } finally {
      this.isSaving = false;
      if (submitBtn) submitBtn.disabled = false;
    }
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

    this.followBtn?.addEventListener('click', async () => {
      if (!requireAuthOrPrompt('follow') || !this.profileData?.user?.username) return;
      try {
        const res = await apiFetch(`/api/users/${encodeURIComponent(this.profileData.user.username)}/follow`, {
          method: 'POST',
        });
        this.profileData.is_following = Boolean(res.following);
        this.followBtn.classList.toggle('is-following', Boolean(res.following));
        this.followBtn.setAttribute('aria-pressed', String(Boolean(res.following)));
        this.followBtn.textContent = res.following ? 'Вы подписаны' : 'Подписаться';
        if (res.followers_count !== undefined) {
          this.syncCount('followers', res.followers_count);
        }
        this.loadProfile();
      } catch (err) {
        this.toast(err.message || 'Не удалось выполнить подписку', 'danger');
      }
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
      this.pendingAvatarFile = null;
      this.avatarReset = true;
      this.edit.querySelector('[data-edit-avatar]').src = 'img/avatar-default.svg';
      this.toast('Выбран базовый аватар — нажмите «Сохранить»');
    });
    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        this.toast('Поддерживаются PNG, JPG и WEBP', 'danger');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        this.toast('Файл больше 2 МБ', 'danger');
        return;
      }
      this.pendingAvatarFile = file;
      this.avatarReset = false;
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
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    window.addEventListener('resize', () => this.moveIndicator());
  }
}

export default Profile;

import {
  apiFetch,
  avatarUrl,
  escapeHtml as esc,
  getSessionUser,
  plural,
  requireAuthOrPrompt,
  safeUrl,
} from '../api.js';

const ROLE_HUES = {
  admin: 344,
  'админ': 344,
  mod: 38,
  'модератор': 38,
  moderator: 38,
  expert: 265,
  'эксперт': 265,
  verified: 188,
  'проверен': 188,
  author: 152,
  'автор': 152,
};

const EMOJI = [
  '😀', '😁', '😂', '🤣', '😊', '😍', '😎', '🤔', '😏', '😢', '😡', '🤯',
  '👍', '👎', '👏', '🙏', '💪', '👀', '❤️', '🔥', '✨', '⭐', '💯', '⚡',
  '🎮', '🏆', '💰', '🎁', '✅', '❌', '⚠️', '🚀',
];

const WD = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const pad = (n) => String(n).padStart(2, '0');
const hueOf = (name = '') => [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const fmtDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (diff === 0) return `Сегодня, в ${time}`;
  if (diff === 1) return `Вчера, в ${time}`;
  if (diff > 1 && diff < 7) return `${WD[d.getDay()]} в ${time}`;
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};

const plain = (bb = '') => String(bb || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- BBCode ---------- */

const applyTag = (html, re, rep) => {
  let prev;
  do {
    prev = html;
    html = html.replace(re, rep);
  } while (html !== prev);
  return html;
};

const safeColor = (val = '') => (/^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(val.trim()) ? val.trim() : '');
const safeSize = (val = '') => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 9 && n <= 36 ? n : 14;
};

const renderBB = (source = '', { isOpAuthor = false, allowPersonal = false, personalRequested = false } = {}) => {
  if (!String(source).trim()) return '';
  let html = esc(source);
  const code = [];

  html = html.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, (_, c) => {
    code.push(`<pre class="bb-code">${c.replace(/^\n|\n$/g, '')}</pre>`);
    return `\u0000C${code.length - 1}\u0000`;
  });

  html = applyTag(html, /\[list(?:=(1|a))?\]([\s\S]*?)\[\/list\]/gi, (_, type, inner) => {
    const items = inner.split(/\[\*\]/i).map((s) => s.trim()).filter(Boolean);
    if (!items.length) return '';
    const tag = type ? 'ol' : 'ul';
    return `<${tag} class="bb-list">${items.map((i) => `<li>${i}</li>`).join('')}</${tag}>`;
  });

  html = applyTag(html, /\[quote(?:=([^\]]+))?\]([\s\S]*?)\[\/quote\]/gi, (_, who, inner) =>
    `<blockquote class="bb-quote">${who ? `<span class="bb-quote__author">${who} писал(а):</span>` : ''}${inner}</blockquote>`);

  html = applyTag(html, /\[spoiler(?:=([^\]]+))?\]([\s\S]*?)\[\/spoiler\]/gi, (_, title, inner) =>
    `<div class="bb-spoiler"><button type="button" class="bb-spoiler__toggle" aria-expanded="false" data-spoiler>`
    + `<span class="bb-spoiler__chev" aria-hidden="true">▸</span><span>${title || 'Спойлер — нажмите, чтобы раскрыть'}</span>`
    + `</button><div class="bb-spoiler__content" hidden>${inner}</div></div>`);

  html = applyTag(html, /\[hide(?:=([^\]]+))?\]([\s\S]*?)\[\/hide\]/gi, (_, label, inner) => {
    if (isOpAuthor) {
      return `<div class="bb-hide bb-hide--open"><div class="bb-hide__label">Скрытый контент (видно вам)</div><div class="bb-hide__body">${inner}</div></div>`;
    }
    const personalBtn = allowPersonal
      ? `<button type="button" class="tp-personal-btn ${personalRequested ? 'is-sent' : ''}" data-act="request-personal" ${personalRequested ? 'disabled' : ''}>${personalRequested ? 'Личный запрошен' : 'Попросить личный'}</button>`
      : '';
    return `<div class="bb-hide"><span class="bb-hide__lock">Скрытый контент${label ? ` (${label})` : ''}</span>${personalBtn}</div>`;
  });

  html = html.replace(/\[img\]([\s\S]*?)\[\/img\]/gi, (_, url) => {
    const u = safeUrl(url.trim());
    return u ? `<img class="bb-img" src="${esc(u)}" alt="Изображение" loading="lazy">` : '';
  });

  html = html.replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (_, url, text) => {
    const u = safeUrl(url.trim());
    return u ? `<a class="bb-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text;
  });

  html = applyTag(html, /\[color=([^\]]+)\]([\s\S]*?)\[\/color\]/gi, (_, clr, inner) => {
    const c = safeColor(clr);
    return c ? `<span style="color:${esc(c)}">${inner}</span>` : inner;
  });

  html = applyTag(html, /\[size=([^\]]+)\]([\s\S]*?)\[\/size\]/gi, (_, sz, inner) =>
    `<span style="font-size:${safeSize(sz)}px">${inner}</span>`);

  html = applyTag(html, /\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>');
  html = applyTag(html, /\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>');
  html = applyTag(html, /\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>');
  html = applyTag(html, /\[s\]([\s\S]*?)\[\/s\]/gi, '<s>$1</s>');

  html = html.replace(/\u0000C(\d+)\u0000/g, (_, i) => code[+i]);
  html = html.replace(/\n/g, '<br>');
  return html
    .replace(/<br>\s*(<(?:ul|ol|blockquote|div|pre)[\s>])/g, '$1')
    .replace(/(<\/(?:ul|ol|blockquote|div|pre)>)\s*<br>/g, '$1');
};

/* ---------- страница ---------- */

class PostPage {
  static instance = null;

  selectors = {
    root: '[data-post-page]',
    crumbs: '[data-crumbs]',
    head: '[data-thread-head]',
    list: '[data-thread-list]',
    count: '[data-posts-count]',
    find: '[data-find]',
    findInput: '[data-find-input]',
    findResult: '[data-find-result]',
    composeInput: '[data-compose-input]',
    composeCount: '[data-compose-count]',
    preview: '[data-preview]',
    menu: '[data-post-menu]',
    toasts: '[data-toasts]',
  };

  stateClasses = { isActive: 'is-active', isOpen: 'is-open', isOut: 'is-out' };

  constructor() {
    if (PostPage.instance) return PostPage.instance;
    PostPage.instance = this;

    this.root = document.querySelector(this.selectors.root);
    if (!this.root) return;

    this.crumbs = document.querySelector(this.selectors.crumbs);
    this.head = document.querySelector(this.selectors.head);
    this.list = document.querySelector(this.selectors.list);
    this.countEl = document.querySelector(this.selectors.count);
    this.find = document.querySelector(this.selectors.find);
    this.findInput = document.querySelector(this.selectors.findInput);
    this.findResult = document.querySelector(this.selectors.findResult);
    this.input = document.querySelector(this.selectors.composeInput);
    this.counter = document.querySelector(this.selectors.composeCount);
    this.preview = document.querySelector(this.selectors.preview);
    this.menu = document.querySelector(this.selectors.menu);
    this.toasts = document.querySelector(this.selectors.toasts);
    this.lightbox = document.querySelector('[data-lightbox]');
    this.settingsModal = document.querySelector('[data-settings-modal]');
    this.reportModal = document.querySelector('[data-report-modal]');
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.settings = { signatures: true, avatars: true, compact: false, collapse: false, motion: true };
    this.sort = 'order';
    this.query = '';
    this.replyTo = null;
    this.editing = null;
    this.reportTarget = null;
    this.menuPost = null;
    this.thread = null;
    this.data = null;
    this.submitting = false;

    window.postPage = this;

    this.bindEvents();
    this.updateProgress();
    this.fetchAndLoad();
  }

  async fetchAndLoad() {
    const params = new URLSearchParams(window.location.search);
    let threadId = params.get('id');

    try {
      if (!threadId) {
        const list = await apiFetch('/api/threads?limit=1');
        const first = list?.threads?.[0];
        if (!first) {
          this.renderNotFound('Темы пока отсутствуют');
          return;
        }
        threadId = String(first.id);
        const nextUrl = `post.html?id=${encodeURIComponent(threadId)}${window.location.hash || ''}`;
        window.history.replaceState(null, '', nextUrl);
      }

      const res = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}`);
      if (!res?.thread) {
        this.renderNotFound('Тема не найдена');
        return;
      }
      this.load(res.thread);
      document.dispatchEvent(new CustomEvent('recent-views:refresh'));
    } catch (err) {
      this.renderNotFound(err.message || 'Не удалось загрузить тему');
    }
  }

  renderNotFound(msg) {
    if (this.head) {
      this.head.innerHTML = `<h1 class="thread-head__title">${esc(msg)}</h1>
        <div class="thread-head__meta"><a href="index.html">← Вернуться к ленте тем</a></div>`;
    }
    if (this.list) {
      this.list.innerHTML = `<div class="thread-empty"><b>${esc(msg)}</b><a href="index.html">Перейти на главную</a></div>`;
    }
  }

  load(th) {
    this.thread = th;
    const opPost = {
      id: 'op',
      threadId: th.id,
      op: true,
      createdAt: th.created_at,
      likes: Number(th.likes_count) || 0,
      liked: Boolean(th.is_liked),
      hidden: false,
      expanded: false,
      edited: th.updated_at && th.created_at && th.updated_at !== th.created_at,
      author: th.author || {},
      body: th.content || '',
    };

    const commentPosts = (th.comments || []).map((c) => ({
      id: String(c.id),
      commentId: c.id,
      parentId: c.parent_id || null,
      op: false,
      createdAt: c.created_at,
      likes: Number(c.likes_count) || 0,
      liked: Boolean(c.is_liked),
      hidden: false,
      expanded: false,
      edited: Boolean(c.is_edited),
      author: c.author || {},
      body: c.content || '',
    }));

    this.data = {
      id: th.id,
      title: th.title,
      section: {
        name: th.category?.name || 'Общая',
        slug: th.category?.slug || '',
        category: th.category?.group_name || 'Форум',
      },
      views: Number(th.views_count) || 0,
      likesCount: Number(th.likes_count) || 0,
      repostsCount: Number(th.reposts_count) || 0,
      isLiked: Boolean(th.is_liked),
      isReposted: Boolean(th.is_reposted),
      isBookmarked: Boolean(th.is_bookmarked),
      subscribed: Boolean(th.is_subscribed),
      allowPersonal: Boolean(th.allow_personal_request),
      personalRequested: Boolean(th.personal_requested),
      hideContacts: Boolean(th.hide_contacts),
      tags: th.tags || [],
      createdAt: th.created_at,
      bumpedAt: th.bumped_at,
      posts: [opPost, ...commentPosts],
    };

    this.renderHead();
    this.syncToolbar();
    this.renderList();
    this.renderComposer();
    document.title = `${th.title} — Hide`;

    if (window.location.hash.startsWith('#p')) {
      const target = this.list.querySelector(window.location.hash);
      if (target) {
        target.scrollIntoView({ block: 'center' });
        target.classList.add('is-flash');
      }
    }
  }

  /* ---------- отрисовка ---------- */

  renderHead() {
    const d = this.data;
    if (!d) return;
    const catHref = d.section.slug ? `index.html?category=${encodeURIComponent(d.section.slug)}` : 'index.html';
    this.crumbs.innerHTML = [
      '<a href="index.html">Форум</a>',
      `<a href="${catHref}">${esc(d.section.category)}</a>`,
      `<a href="${catHref}">${esc(d.section.name)}</a>`,
      `<b>${esc(d.title)}</b>`,
    ].join('<span class="sep">/</span>');

    const author = d.posts[0]?.author || {};
    const authorName = author.display_name || author.username || '—';
    const profileHref = `profile.html?user=${encodeURIComponent(author.username || '')}`;

    this.head.innerHTML = `
      <h1 class="thread-head__title">${esc(d.title)}</h1>
      <div class="thread-head__meta">
        <span>Тема в разделе <a href="${catHref}">${esc(d.section.name)}</a></span>
        <span>создана пользователем <a href="${profileHref}">${esc(authorName)}</a></span>
        <b>${fmtDate(d.createdAt)}</b>
        <span>(поднята <b>${fmtDate(d.bumpedAt)}</b>)</span>
        <span class="thread-head__views"><svg width="13" height="13"><use href="#t-eye"/></svg>${d.views.toLocaleString('ru-RU')} ${plural(d.views, 'просмотр', 'просмотра', 'просмотров')}</span>
        ${d.hideContacts ? '<span class="thread-head__badge">Контакты скрыты</span>' : ''}
      </div>
      <div class="thread-head__tags">${(d.tags || []).map((t) => `<a class="thread-head__tag" href="index.html?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>`;
  }

  syncToolbar() {
    const d = this.data;
    if (!d) return;
    const me = getSessionUser();
    const isAuthor = me && this.thread && Number(me.id) === Number(this.thread.author_id);

    const sub = document.querySelector('[data-subscribe]');
    const subLabel = document.querySelector('[data-subscribe-label]');
    if (sub) sub.setAttribute('aria-pressed', String(d.subscribed));
    if (subLabel) subLabel.textContent = d.subscribed ? 'Вы подписаны' : 'Подписаться на тему';

    const bm = document.querySelector('[data-bookmark-thread]');
    if (bm) bm.setAttribute('aria-pressed', String(d.isBookmarked));

    const rp = document.querySelector('[data-repost-thread]');
    if (rp) {
      rp.setAttribute('aria-pressed', String(d.isReposted));
      const cnt = rp.querySelector('[data-repost-count]');
      if (cnt) cnt.textContent = String(d.repostsCount);
    }

    const bumpBtn = document.querySelector('[data-bump-thread]');
    if (bumpBtn) bumpBtn.hidden = !isAuthor;
  }

  visible() {
    if (!this.data) return [];
    let posts = [...this.data.posts];
    if (this.query) {
      const q = this.query.toLowerCase();
      posts = posts.filter((p) => {
        const name = (p.author.display_name || p.author.username || '').toLowerCase();
        return plain(p.body).toLowerCase().includes(q) || name.includes(q);
      });
    }
    if (this.sort === 'new') posts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (this.sort === 'popular') posts.sort((a, b) => b.likes - a.likes || Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return posts;
  }

  renderList() {
    if (!this.data) return;
    const posts = this.visible();
    this.list.classList.toggle('is-compact', this.settings.compact);
    this.list.classList.toggle('no-avatars', !this.settings.avatars);
    this.list.classList.toggle('no-signatures', !this.settings.signatures);
    this.list.classList.toggle('no-motion', !this.settings.motion);

    this.list.innerHTML = posts.length
      ? posts.map((p, i) => this.postHTML(p, i)).join('')
      : `<div class="thread-empty"><b>Ничего не найдено</b>По запросу «${esc(this.query)}» в этой теме сообщений нет.</div>`;

    if (this.query) this.highlight();
    const total = this.data.posts.length;
    this.countEl.textContent = `${total} ${plural(total, 'сообщение', 'сообщения', 'сообщений')}`;
    if (this.findResult) {
      this.findResult.textContent = this.query ? `${posts.length} из ${total}` : '';
    }
  }

  postHTML(p, i) {
    const me = getSessionUser();
    const authorName = p.author.display_name || p.author.username || 'Пользователь';
    const username = p.author.username || '';
    const roleLabel = p.author.role_badge || '';
    const hue = ROLE_HUES[roleLabel.toLowerCase()] ?? hueOf(authorName);
    const mine = Boolean(me && Number(me.id) === Number(p.author.id));
    const isOpAuthor = Boolean(me && this.thread && Number(me.id) === Number(this.thread.author_id));
    const collapsed = this.settings.collapse && !p.expanded && plain(p.body).length > 600;
    const delay = this.settings.motion ? Math.min(i * 45, 320) : 0;
    const profileHref = `profile.html?user=${encodeURIComponent(username)}`;

    const body = p.hidden
      ? `<div class="thread-post__hidden"><svg width="15" height="15"><use href="#t-eye-off"/></svg> Сообщение скрыто
           <button type="button" data-act="unhide">Показать</button></div>`
      : this.editing === p.id
        ? `<div class="thread-post__edit">
             ${p.op ? `<input class="thread-post__edit-title" type="text" data-edit-title value="${esc(this.data.title)}" placeholder="Заголовок темы" />` : ''}
             <textarea class="thread-post__edit-area" data-edit-area>${esc(p.body)}</textarea>
             <div class="thread-post__edit-row">
               <button class="tp-btn tp-btn--primary" type="button" data-act="save-edit">Сохранить</button>
               <button class="tp-btn tp-btn--ghost" type="button" data-act="cancel-edit">Отмена</button>
             </div>
           </div>`
        : renderBB(p.body, {
          isOpAuthor,
          allowPersonal: this.data.allowPersonal,
          personalRequested: this.data.personalRequested,
        });

    const sig = p.op && this.thread?.author_bio && this.settings.signatures && !p.hidden
      ? `<div class="thread-post__signature"><span class="thread-post__sig-body"><span class="thread-post__sig-name">${esc(authorName)}</span><p class="thread-post__sig-text">${esc(this.thread.author_bio)}</p></span></div>`
      : '';

    return `
      <article class="thread-post ${p.op ? 'is-op' : ''} ${mine ? 'is-mine' : ''}" data-post="${p.id}" id="p${p.id}" style="--role-h:${hue};animation-delay:${delay}ms">
        <aside class="thread-post__aside">
          <a class="thread-post__ava-link" href="${profileHref}" aria-label="Профиль ${esc(authorName)}">
            <img class="thread-post__avatar" src="${esc(avatarUrl(p.author))}" alt="" width="48" height="48" />
            <span class="thread-post__online ${p.author.is_online ? 'is-on' : ''}"></span>
          </a>
          ${roleLabel ? `<span class="thread-post__role">${esc(roleLabel)}</span>` : ''}
        </aside>

        <div class="thread-post__main">
          <header class="thread-post__head">
            <a class="thread-post__author" href="${profileHref}">${esc(authorName)}</a>
            ${p.op ? '<span class="thread-post__op">Автор темы</span>' : ''}
            ${roleLabel && !p.op ? `<span class="thread-post__badge">${esc(roleLabel)}</span>` : ''}
            <span class="thread-post__num">#${i + 1}</span>
            <button class="thread-post__more" type="button" data-act="more" aria-label="Действия с сообщением">
              <svg width="16" height="16"><use href="#t-dots"/></svg>
            </button>
          </header>

          <div class="thread-post__body ${collapsed ? 'is-collapsed' : ''}">${body}</div>
          ${collapsed ? '<button class="thread-post__expand" type="button" data-act="expand">Развернуть сообщение</button>' : ''}
          ${sig}

          <footer class="thread-post__foot">
            <time class="thread-post__date" datetime="${esc(p.createdAt)}">${fmtDate(p.createdAt)}</time>
            ${p.edited ? '<span class="thread-post__edited">изменено</span>' : ''}
            <div class="thread-post__actions">
              <button class="tp-act tp-act--like" type="button" data-act="like" aria-pressed="${p.liked}" aria-label="Нравится">
                <svg width="14" height="14"><use href="#t-like"/></svg><span data-likes>${p.likes}</span>
              </button>
              <button class="tp-act tp-act--reply" type="button" data-act="reply" aria-label="Ответить">
                <svg width="14" height="14"><use href="#t-reply"/></svg>
              </button>
              <button class="tp-act tp-act--hide" type="button" data-act="hide" aria-label="Скрыть сообщение">
                <svg width="14" height="14"><use href="#t-eye-off"/></svg>
              </button>
            </div>
          </footer>
        </div>
      </article>`;
  }

  renderComposer() {
    const me = getSessionUser();
    const ava = document.querySelector('[data-compose-ava]');
    if (ava) ava.src = avatarUrl(me || {});
    this.updateCounter();
  }

  highlight() {
    const q = this.query.toLowerCase();
    if (!q) return;
    this.list.querySelectorAll('.thread-post__body').forEach((body) => {
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const text = node.nodeValue;
        const idx = text.toLowerCase().indexOf(q);
        if (idx === -1 || !text.trim()) return;
        const frag = document.createDocumentFragment();
        let rest = text;
        let matchIdx = idx;
        while (matchIdx !== -1) {
          frag.append(document.createTextNode(rest.slice(0, matchIdx)));
          const mark = document.createElement('mark');
          mark.className = 'tp-mark';
          mark.textContent = rest.slice(matchIdx, matchIdx + q.length);
          frag.append(mark);
          rest = rest.slice(matchIdx + q.length);
          matchIdx = rest.toLowerCase().indexOf(q);
        }
        frag.append(document.createTextNode(rest));
        node.parentNode.replaceChild(frag, node);
      });
    });
  }

  /* ---------- действия ---------- */

  find_(id) {
    return this.data?.posts.find((p) => String(p.id) === String(id));
  }

  async toggleLike(id, btn) {
    if (!requireAuthOrPrompt('like')) return;
    const p = this.find_(id);
    if (!p) return;

    const url = p.op
      ? `/api/threads/${encodeURIComponent(this.data.id)}/like`
      : `/api/comments/${encodeURIComponent(p.commentId)}/like`;

    try {
      const res = await apiFetch(url, { method: 'POST' });
      p.liked = Boolean(res.active);
      p.likes = Number(res.count) || 0;
      btn.setAttribute('aria-pressed', String(p.liked));
      const likesEl = btn.querySelector('[data-likes]');
      if (likesEl) likesEl.textContent = String(p.likes);
    } catch (err) {
      if (err.status === 401) requireAuthOrPrompt('like');
      else this.toast(err.message || 'Ошибка', { tone: 'danger' });
    }
  }

  setHidden(id, value) {
    const p = this.find_(id);
    if (!p) return;
    p.hidden = value;
    this.renderList();
    if (value) {
      this.toast('Сообщение скрыто', {
        tone: 'amber',
        actionLabel: 'Вернуть',
        onAction: () => {
          p.hidden = false;
          this.renderList();
        },
      });
    }
  }

  reply(id) {
    if (!requireAuthOrPrompt('comment')) return;
    const p = this.find_(id);
    if (!p) return;
    this.replyTo = p;
    const chip = document.querySelector('[data-reply-chip]');
    chip.hidden = false;
    const name = p.author.display_name || p.author.username || 'Пользователь';
    document.querySelector('[data-reply-name]').textContent = name;
    const quote = `[quote=${name}]${plain(p.body).slice(0, 160)}[/quote]\n`;
    if (!this.input.value.includes(quote)) this.input.value = quote + this.input.value;
    this.updateCounter();
    document.querySelector('[data-compose]').scrollIntoView({ behavior: this.reduce.matches ? 'auto' : 'smooth', block: 'center' });
    this.input.focus();
    this.input.setSelectionRange(this.input.value.length, this.input.value.length);
  }

  async submit() {
    if (this.submitting || !this.data) return;
    if (!requireAuthOrPrompt('comment')) return;

    const text = this.input.value.trim();
    if (!text) {
      this.input.focus();
      this.toast('Напишите текст ответа', { tone: 'danger' });
      return;
    }

    this.submitting = true;
    const submitBtn = document.querySelector('[data-compose-submit]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const parentId = this.replyTo && !this.replyTo.op ? Number(this.replyTo.commentId) : null;
      const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/comments`, {
        method: 'POST',
        body: { parent_id: parentId, content: text },
      });

      const c = res.comment;
      const post = {
        id: String(c.id),
        commentId: c.id,
        parentId: c.parent_id || null,
        op: false,
        createdAt: c.created_at,
        likes: Number(c.likes_count) || 0,
        liked: Boolean(c.is_liked),
        hidden: false,
        expanded: false,
        edited: Boolean(c.is_edited),
        author: c.author || getSessionUser() || {},
        body: c.content,
      };
      this.data.posts.push(post);
      this.data.bumpedAt = c.created_at;
      this.input.value = '';
      this.replyTo = null;
      document.querySelector('[data-reply-chip]').hidden = true;
      this.updateCounter();
      this.togglePreview(false);
      this.renderHead();
      this.renderList();

      const node = this.list.querySelector(`[data-post="${post.id}"]`);
      if (node) {
        node.classList.add('is-flash');
        node.scrollIntoView({ behavior: this.reduce.matches ? 'auto' : 'smooth', block: 'center' });
      }
      this.toast('Ответ опубликован');
    } catch (err) {
      if (err.status === 401) requireAuthOrPrompt('comment');
      else this.toast(err.message || 'Не удалось отправить ответ', { tone: 'danger' });
    } finally {
      this.submitting = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async saveEdit(id, article) {
    const p = this.find_(id);
    if (!p) return;
    const value = article.querySelector('[data-edit-area]')?.value.trim() || '';
    if (!value) {
      this.toast('Сообщение не может быть пустым', { tone: 'danger' });
      return;
    }

    try {
      if (p.op) {
        const title = article.querySelector('[data-edit-title]')?.value.trim() || this.data.title;
        if (!title) {
          this.toast('Заголовок темы не может быть пустым', { tone: 'danger' });
          return;
        }
        const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}`, {
          method: 'PATCH',
          body: { title, content: value },
        });
        if (res?.thread) {
          this.data.title = res.thread.title;
          p.body = res.thread.content;
        } else {
          this.data.title = title;
          p.body = value;
        }
        p.edited = true;
        this.editing = null;
        this.renderHead();
        this.renderList();
      } else {
        const res = await apiFetch(`/api/comments/${encodeURIComponent(p.commentId)}`, {
          method: 'PATCH',
          body: { content: value },
        });
        p.body = res?.comment?.content || value;
        p.edited = true;
        this.editing = null;
        this.renderList();
      }
      this.toast('Сообщение обновлено');
    } catch (err) {
      this.toast(err.message || 'Не удалось сохранить изменения', { tone: 'danger' });
    }
  }

  async removePost(id) {
    const p = this.find_(id);
    if (!p) return;

    try {
      if (p.op) {
        await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}`, { method: 'DELETE' });
        this.toast('Тема удалена', { tone: 'danger' });
        setTimeout(() => { window.location.href = 'index.html'; }, 600);
        return;
      }

      await apiFetch(`/api/comments/${encodeURIComponent(p.commentId)}`, { method: 'DELETE' });
      const idx = this.data.posts.findIndex((item) => String(item.id) === String(id));
      if (idx !== -1) this.data.posts.splice(idx, 1);
      this.renderList();
      this.toast('Сообщение удалено', { tone: 'danger' });
    } catch (err) {
      this.toast(err.message || 'Не удалось удалить', { tone: 'danger' });
    }
  }

  openMenu(btn, id) {
    const p = this.find_(id);
    if (!p) return;
    this.menuPost = p;
    const me = getSessionUser();
    const mine = Boolean(me && Number(me.id) === Number(p.author.id));
    this.menu.innerHTML = `
      <button type="button" data-menu="quote"><svg width="14" height="14"><use href="#t-quote"/></svg> Цитировать</button>
      <button type="button" data-menu="copy"><svg width="14" height="14"><use href="#t-link"/></svg> Копировать ссылку</button>
      <button type="button" data-menu="hide"><svg width="14" height="14"><use href="#t-eye-off"/></svg> ${p.hidden ? 'Показать сообщение' : 'Скрыть сообщение'}</button>
      ${mine ? `<hr><button type="button" data-menu="edit"><svg width="14" height="14"><use href="#t-edit"/></svg> Редактировать</button>
      <button type="button" class="is-danger" data-menu="delete"><svg width="14" height="14"><use href="#t-trash"/></svg> ${p.op ? 'Удалить тему' : 'Удалить'}</button>` : ''}
      <hr>
      <button type="button" class="is-danger" data-menu="report"><svg width="14" height="14"><use href="#t-flag"/></svg> Пожаловаться</button>`;

    this.menu.hidden = false;
    const r = btn.getBoundingClientRect();
    const w = this.menu.offsetWidth;
    const h = this.menu.offsetHeight;
    const left = Math.min(r.right - w, window.innerWidth - w - 10);
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
    this.menu.style.left = `${Math.max(10, left)}px`;
    this.menu.style.top = `${top}px`;
    btn.classList.add(this.stateClasses.isOpen);
    this.menuAnchor = btn;
  }

  closeMenu() {
    if (this.menu.hidden) return;
    this.menu.hidden = true;
    this.menuAnchor?.classList.remove(this.stateClasses.isOpen);
    this.menuAnchor = null;
  }

  openModal(el) {
    this.closeMenu();
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    this.lastFocus = document.activeElement;
    el.querySelector('.tp-modal__dialog')?.focus({ preventScroll: true });
  }

  closeModal(el) {
    el.hidden = true;
    if (this.settingsModal.hidden && this.reportModal.hidden) document.body.style.overflow = '';
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  togglePreview(force) {
    const btn = document.querySelector('[data-preview-toggle]');
    const on = force ?? this.preview.hidden;
    btn?.setAttribute('aria-pressed', String(on));
    this.preview.hidden = !on;
    if (on) {
      const html = renderBB(this.input.value, { isOpAuthor: true });
      this.preview.innerHTML = html || '<p class="tp-preview__empty">Пока пусто — напишите ответ, и он появится здесь.</p>';
    }
  }

  updateCounter() {
    const len = this.input.value.length;
    this.counter.textContent = `${len} / 4000`;
    this.counter.classList.toggle('is-warn', len > 3500);
  }

  wrap(before, after = '', placeholder = 'текст') {
    const s = this.input.selectionStart;
    const e = this.input.selectionEnd;
    const sel = this.input.value.slice(s, e) || placeholder;
    this.input.setRangeText(before + sel + after, s, e, 'end');
    this.input.focus();
    this.input.setSelectionRange(s + before.length, s + before.length + sel.length);
    this.updateCounter();
  }

  toast(text, { tone = '', actionLabel = null, onAction = null, duration = 4200 } = {}) {
    const el = document.createElement('div');
    el.className = `tp-toast ${tone ? `tp-toast--${tone}` : ''}`;
    el.innerHTML = `<span>${esc(text)}</span>${actionLabel ? `<button class="tp-toast__action" type="button">${esc(actionLabel)}</button>` : ''}`;
    this.toasts.append(el);

    const drop = () => {
      el.classList.add(this.stateClasses.isOut);
      setTimeout(() => el.remove(), 220);
    };
    const t = setTimeout(drop, duration);
    el.querySelector('.tp-toast__action')?.addEventListener('click', () => {
      clearTimeout(t);
      onAction?.();
      drop();
    });
  }

  updateProgress() {
    const bar = document.querySelector('[data-progress]');
    if (!bar) return;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = h > 0 ? `${Math.min(100, (window.scrollY / h) * 100)}%` : '0%';
  }

  /* ---------- события ---------- */

  bindEvents() {
    document.addEventListener('auth:changed', () => {
      this.renderList();
      this.syncToolbar();
      this.renderComposer();
    });

    /* список сообщений */
    this.list.addEventListener('click', async (e) => {
      const spoiler = e.target.closest('[data-spoiler]');
      if (spoiler) {
        const box = spoiler.closest('.bb-spoiler');
        const content = box.querySelector('.bb-spoiler__content');
        const on = content.hidden;
        content.hidden = !on;
        box.classList.toggle(this.stateClasses.isOpen, on);
        spoiler.setAttribute('aria-expanded', String(on));
        return;
      }

      const shot = e.target.closest('[data-act="zoom"]');
      if (shot) {
        document.querySelector('[data-lightbox-stage]').innerHTML = shot.innerHTML;
        document.querySelector('[data-lightbox-cap]').textContent = shot.dataset.cap || '';
        this.lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        return;
      }

      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;

      if (act === 'request-personal') {
        if (!requireAuthOrPrompt('personal') || !this.data) return;
        try {
          await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/personal`, { method: 'POST' });
          this.data.personalRequested = true;
          this.renderList();
          this.toast('Запрос на «Личный» отправлен автору темы');
        } catch (err) {
          this.toast(err.message || 'Не удалось отправить запрос', { tone: 'danger' });
        }
        return;
      }

      const article = btn.closest('[data-post]');
      const id = article?.dataset.post;
      if (!id) return;

      if (act === 'like') this.toggleLike(id, btn);
      if (act === 'reply') this.reply(id);
      if (act === 'hide') this.setHidden(id, true);
      if (act === 'unhide') this.setHidden(id, false);
      if (act === 'more') {
        if (this.menuAnchor === btn) this.closeMenu();
        else {
          this.closeMenu();
          this.openMenu(btn, id);
        }
      }
      if (act === 'expand') {
        const p = this.find_(id);
        if (p) p.expanded = true;
        this.renderList();
      }
      if (act === 'cancel-edit') {
        this.editing = null;
        this.renderList();
      }
      if (act === 'save-edit') {
        this.saveEdit(id, article);
      }
    });

    /* меню сообщения */
    this.menu.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-menu]');
      if (!btn || !this.menuPost) return;
      const p = this.menuPost;
      const action = btn.dataset.menu;
      this.closeMenu();

      if (action === 'quote') this.reply(p.id);
      if (action === 'hide') this.setHidden(p.id, !p.hidden);
      if (action === 'edit') {
        this.editing = p.id;
        this.renderList();
        this.list.querySelector('[data-edit-area]')?.focus();
      }
      if (action === 'delete') this.removePost(p.id);
      if (action === 'report') {
        if (!requireAuthOrPrompt('report')) return;
        this.reportTarget = {
          type: p.op ? 'thread' : 'comment',
          id: p.op ? this.data.id : p.commentId,
          author: p.author.display_name || p.author.username || 'Пользователь',
        };
        document.querySelector('[data-report-target]').textContent = `${p.op ? 'Тема' : `Сообщение #${p.id}`} от ${this.reportTarget.author}`;
        this.openModal(this.reportModal);
      }
      if (action === 'copy') {
        const url = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(this.data.id)}#p${p.id}`;
        try {
          await navigator.clipboard.writeText(url);
          this.toast('Ссылка на сообщение скопирована');
        } catch {
          this.toast('Скопируйте ссылку из адресной строки', { tone: 'info' });
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (!this.menu.hidden && !e.target.closest('[data-post-menu]') && !e.target.closest('[data-act="more"]')) {
        this.closeMenu();
      }
    });

    /* панель темы */
    document.querySelector('[data-open-settings]')?.addEventListener('click', () => this.openModal(this.settingsModal));

    const sub = document.querySelector('[data-subscribe]');
    sub?.addEventListener('click', async () => {
      if (!requireAuthOrPrompt('subscribe') || !this.data) return;
      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/subscribe`, { method: 'POST' });
        this.data.subscribed = Boolean(res.active);
        this.syncToolbar();
        this.toast(this.data.subscribed ? 'Подписка оформлена — уведомления включены' : 'Подписка отменена', {
          tone: this.data.subscribed ? '' : 'amber',
        });
      } catch (err) {
        this.toast(err.message || 'Ошибка', { tone: 'danger' });
      }
    });

    document.querySelector('[data-bookmark-thread]')?.addEventListener('click', async () => {
      if (!requireAuthOrPrompt('bookmark') || !this.data) return;
      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/bookmark`, { method: 'POST' });
        this.data.isBookmarked = Boolean(res.active);
        this.syncToolbar();
        this.toast(this.data.isBookmarked ? 'Добавлено в закладки' : 'Удалено из закладок');
      } catch (err) {
        this.toast(err.message || 'Ошибка', { tone: 'danger' });
      }
    });

    document.querySelector('[data-repost-thread]')?.addEventListener('click', async () => {
      if (!requireAuthOrPrompt('repost') || !this.data) return;
      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/repost`, { method: 'POST' });
        this.data.isReposted = Boolean(res.active);
        this.data.repostsCount = Number(res.count) || 0;
        this.syncToolbar();
        this.toast(this.data.isReposted ? 'Репост сохранён в вашем профиле' : 'Репост отменён');
      } catch (err) {
        this.toast(err.message || 'Ошибка', { tone: 'danger' });
      }
    });

    document.querySelector('[data-bump-thread]')?.addEventListener('click', async () => {
      if (!requireAuthOrPrompt('bump') || !this.data) return;
      try {
        const res = await apiFetch(`/api/threads/${encodeURIComponent(this.data.id)}/bump`, { method: 'POST' });
        this.data.bumpedAt = res.bumped_at || new Date().toISOString();
        this.renderHead();
        this.toast('Тема поднята в ленте');
      } catch (err) {
        this.toast(err.message || 'Не удалось поднять тему', { tone: 'danger' });
      }
    });

    const findBtn = document.querySelector('[data-toggle-search]');
    findBtn?.addEventListener('click', () => {
      const on = this.find.hidden;
      this.find.hidden = !on;
      findBtn.setAttribute('aria-pressed', String(on));
      if (on) this.findInput.focus();
      else {
        this.findInput.value = '';
        this.query = '';
        this.renderList();
      }
    });
    this.findInput?.addEventListener('input', () => {
      this.query = this.findInput.value.trim();
      this.renderList();
    });
    document.querySelector('[data-find-close]')?.addEventListener('click', () => {
      this.find.hidden = true;
      findBtn?.setAttribute('aria-pressed', 'false');
      this.findInput.value = '';
      this.query = '';
      this.renderList();
    });

    const sortWrap = document.querySelector('[data-sort-wrap]');
    const sortMenu = document.querySelector('[data-sort-menu]');
    document.querySelector('[data-sort-toggle]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = sortMenu.hidden;
      sortMenu.hidden = !on;
      sortWrap.classList.toggle(this.stateClasses.isOpen, on);
      e.currentTarget.setAttribute('aria-expanded', String(on));
    });
    sortMenu?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sort]');
      if (!btn) return;
      this.sort = btn.dataset.sort;
      sortMenu.querySelectorAll('button').forEach((b) => b.classList.toggle(this.stateClasses.isActive, b === btn));
      document.querySelector('[data-sort-label]').textContent = btn.textContent;
      sortMenu.hidden = true;
      sortWrap.classList.remove(this.stateClasses.isOpen);
      this.renderList();
    });
    document.addEventListener('click', (e) => {
      if (sortWrap && !e.target.closest('[data-sort-wrap]')) {
        sortMenu.hidden = true;
        sortWrap.classList.remove(this.stateClasses.isOpen);
      }
    });

    document.querySelector('[data-to-last]')?.addEventListener('click', () => {
      const posts = this.list.querySelectorAll('[data-post]');
      const last = posts[posts.length - 1];
      if (!last) return;
      last.scrollIntoView({ behavior: this.reduce.matches ? 'auto' : 'smooth', block: 'center' });
      last.classList.add('is-flash');
      setTimeout(() => last.classList.remove('is-flash'), 1200);
    });

    /* настройки */
    this.settingsModal?.querySelectorAll('[data-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        this.settings[input.dataset.setting] = input.checked;
        this.renderList();
      });
    });
    document.querySelector('[data-settings-reset]')?.addEventListener('click', () => {
      this.settings = { signatures: true, avatars: true, compact: false, collapse: false, motion: true };
      this.settingsModal.querySelectorAll('[data-setting]').forEach((i) => {
        i.checked = this.settings[i.dataset.setting];
      });
      this.renderList();
      this.toast('Настройки сброшены');
    });

    /* жалоба */
    document.querySelector('[data-report-submit]')?.addEventListener('click', async () => {
      const reason = this.reportModal.querySelector('input[name="reason"]:checked')?.value || 'Другое';
      const details = this.reportModal.querySelector('[data-report-text]')?.value.trim() || '';
      if (this.reportTarget) {
        try {
          await apiFetch('/api/reports', {
            method: 'POST',
            body: {
              target_type: this.reportTarget.type,
              target_id: Number(this.reportTarget.id),
              reason,
              details,
            },
          });
        } catch (err) {
          this.toast(err.message || 'Не удалось отправить жалобу', { tone: 'danger' });
          return;
        }
      }
      this.closeModal(this.reportModal);
      const area = this.reportModal.querySelector('[data-report-text]');
      if (area) area.value = '';
      this.toast(`Жалоба отправлена: ${reason}`, { tone: 'danger' });
    });

    /* модалки и лайтбокс */
    document.querySelectorAll('[data-modal-close]').forEach((el) => {
      el.addEventListener('click', () => this.closeModal(el.closest('.tp-modal')));
    });
    document.querySelector('[data-lightbox-close]')?.addEventListener('click', () => {
      this.lightbox.hidden = true;
      document.body.style.overflow = '';
    });
    this.lightbox?.addEventListener('click', (e) => {
      if (e.target === this.lightbox) {
        this.lightbox.hidden = true;
        document.body.style.overflow = '';
      }
    });

    /* форма ответа */
    this.input?.addEventListener('input', () => this.updateCounter());
    this.input?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.submit();
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const map = { b: ['[b]', '[/b]'], i: ['[i]', '[/i]'], u: ['[u]', '[/u]'] };
      const pair = map[e.key.toLowerCase()];
      if (pair) {
        e.preventDefault();
        this.wrap(pair[0], pair[1]);
      }
    });
    document.querySelector('[data-compose-submit]')?.addEventListener('click', () => this.submit());
    document.querySelector('[data-preview-toggle]')?.addEventListener('click', () => this.togglePreview());
    document.querySelector('[data-reply-cancel]')?.addEventListener('click', () => {
      this.replyTo = null;
      document.querySelector('[data-reply-chip]').hidden = true;
    });

    document.querySelector('[data-compose-toolbar]')?.addEventListener('click', (e) => {
      const emojiBtn = e.target.closest('[data-emoji-toggle]');
      const box = document.querySelector('[data-emoji]');
      if (emojiBtn) {
        if (!box.childElementCount) {
          box.innerHTML = EMOJI.map((x) => `<button type="button" data-emoji="${x}">${x}</button>`).join('');
        }
        box.hidden = !box.hidden;
        return;
      }
      const btn = e.target.closest('[data-fmt]');
      if (!btn) return;
      const f = btn.dataset.fmt;
      if (f === 'bold') this.wrap('[b]', '[/b]', 'жирный');
      if (f === 'italic') this.wrap('[i]', '[/i]', 'курсив');
      if (f === 'strike') this.wrap('[s]', '[/s]', 'зачёркнутый');
      if (f === 'underline') this.wrap('[u]', '[/u]', 'подчёркнутый');
      if (f === 'quote') this.wrap('[quote]', '[/quote]', 'цитата');
      if (f === 'code') this.wrap('[code]', '[/code]', 'код');
      if (f === 'spoiler') this.wrap('[spoiler]', '[/spoiler]', 'скрытый текст');
      if (f === 'link') this.wrap('[url=https://]', '[/url]', 'текст ссылки');
      if (f === 'bullet') this.wrap('[list]\n[*]', '\n[*]Второй пункт\n[/list]', 'Первый пункт');
      if (f === 'number') this.wrap('[list=1]\n[*]', '\n[*]Второй пункт\n[/list]', 'Первый пункт');
    });

    document.querySelector('[data-emoji]')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-emoji]');
      if (!btn) return;
      const s = this.input.selectionStart;
      const en = this.input.selectionEnd;
      this.input.setRangeText(btn.dataset.emoji, s, en, 'end');
      this.input.focus();
      this.updateCounter();
    });

    document.addEventListener('click', (e) => {
      const box = document.querySelector('[data-emoji]');
      if (box && !box.hidden && !e.target.closest('[data-emoji]') && !e.target.closest('[data-emoji-toggle]')) {
        box.hidden = true;
      }
    });

    /* клавиатура и скролл */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.menu.hidden) { this.closeMenu(); return; }
      if (!this.lightbox.hidden) { this.lightbox.hidden = true; document.body.style.overflow = ''; return; }
      if (!this.settingsModal.hidden) { this.closeModal(this.settingsModal); return; }
      if (!this.reportModal.hidden) { this.closeModal(this.reportModal); return; }
      const box = document.querySelector('[data-emoji]');
      if (box && !box.hidden) box.hidden = true;
    });

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        this.updateProgress();
        ticking = false;
      });
    }, { passive: true });
    window.addEventListener('resize', () => {
      this.closeMenu();
      this.updateProgress();
    });
  }
}

export default PostPage;

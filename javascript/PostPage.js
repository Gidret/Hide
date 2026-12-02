/* Страница темы. Данные приходят готовым объектом (ответ базы) —
   postPage.load(payload) перерисовывает всё. Бэкенда здесь нет. */

const ME = { id: 7, name: 'mrlarp', role: '', online: true };

const ROLES = {
  admin:  { label: 'Админ',      hue: 344 },
  mod:    { label: 'Модератор',  hue: 38 },
  expert: { label: 'Эксперт',    hue: 265 },
  verified:{ label: 'Проверен',  hue: 188 },
  '':     { label: '',           hue: 152 },
};

const at = (days, h, m) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

const THREAD = {
  id: 512,
  title: 'Оцените мой сайт-визитку',
  section: { name: 'Веб-разработка', category: 'Общая категория' },
  views: 230,
  subscribed: false,
  tags: ['портфолио', 'вёрстка', 'дизайн', 'визитка'],
  createdAt: at(3, 16, 0),
  bumpedAt: at(0, 11, 31),
  posts: [
    {
      id: 1, op: true, createdAt: at(3, 16, 0), likes: 3, liked: false,
      author: { name: 'baxdro', role: 'verified', online: true, title: 'веб-разработчик' },
      body: `Собрал себе визитку за пару вечеров. Хочу услышать честно: что цепляет, а что мешает.

[b]Что внутри:[/b] один экран, тёмная тема, форма заявки и калькулятор сроков. Всё на чистом стеке, без сборщика.

[quote]Главная задача — чтобы человек за 10 секунд понял, чем я занимаюсь, и написал мне.[/quote]

Смущает первый экран: кажется, заголовок съедает слишком много места, а кнопки теряются. Что бы вы поменяли?`,
      attachments: [{ kind: 'site', caption: 'baxdro.tech — первый экран, десктоп 1440×900' }],
      signature: {
        name: 'baxdro', role: 'веб-разработчик',
        text: 'Делаю быстрые и понятные сайты и веб-приложения, от первого наброска до запуска.',
        link: 'baxdro.tech',
      },
    },
    { id: 2, createdAt: at(2, 10, 51), likes: 1, liked: false,
      author: { name: 'KotBesh', role: 'admin', online: false },
      body: 'это плохо' },
    { id: 3, createdAt: at(2, 11, 45), likes: 4, liked: false,
      author: { name: 'ShadowTime', role: '', online: true },
      body: 'Нормальный сайт, главное не сдавайся 🔥' },
    { id: 4, createdAt: at(2, 14, 12), likes: 12, liked: false,
      author: { name: 'user_dev33c', role: '', online: false },
      body: `Разберу по пунктам, без эмоций.

[list=1]
[*]Заголовок действительно крупный: на 1366×768 кнопки уходят ниже сгиба.
[*]Контраст подзаголовка около 3.1:1 — на солнце не читается.
[*]Форма заявки без валидации: пустое поле уходит на сервер.
[*]Нет фавиконки и og-картинки — ссылка в мессенджере выглядит голой.
[/list]

Первое, что я бы сделал — уменьшил заголовок до 48px и поднял кнопки. Это пять минут, а конверсия изменится заметнее, чем от любой анимации.` },
    { id: 5, createdAt: at(1, 9, 20), likes: 9, liked: false,
      author: { name: 'kiber_kot', role: 'expert', online: true },
      body: `По визуалу: палитра приятная, но акцентов слишком много. Фиолетовый фон, розовая сумка, салатовый тумблер и зелёная шестерёнка спорят друг с другом.

[quote]Если всё кричит — не слышно ничего.[/quote]

Оставьте один акцент (например, салатовый) и им красьте только целевое действие. Остальное уведите в оттенки фона. Станет дороже на вид бесплатно.` },
    { id: 6, createdAt: at(1, 10, 5), likes: 2, liked: false,
      author: { name: 'baxdro', role: 'verified', online: true, title: 'веб-разработчик' },
      body: `[quote=kiber_kot]Оставьте один акцент и им красьте только целевое действие.[/quote]

Принято. Уберу розовый и оставлю салатовый только на кнопке «Обсудить проект». Шестерёнку сделаю приглушённой — она декоративная, не должна тянуть внимание.` },
    { id: 7, createdAt: at(1, 16, 40), likes: 6, liked: false,
      author: { name: 'night_coder', role: '', online: false },
      body: `Добавь уважение к системным настройкам — это три строки, а выглядит как забота:

[code]@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .001ms !important;
    transition-duration: .001ms !important;
  }
}[/code]

И проверь фокус с клавиатуры: у тебя outline снят глобально, табом сайт непроходимый.` },
    { id: 8, createdAt: at(0, 8, 15), likes: 7, liked: false,
      author: { name: 'pixel_witch', role: 'mod', online: true },
      body: `Чек-лист перед публикацией, чтобы не возвращаться:

[spoiler]Открыть чек-лист
— фавиконка и og-изображение
— alt у всех картинок
— контраст текста не ниже 4.5:1
— фокус-кольца на месте
— форма не отправляется пустой
— мобильный первый экран не длиннее двух скроллов
— 404 отдаёт человекочитаемую страницу[/spoiler]

По остальному — сайт живой, видно, что делал человек, а не генератор.` },
    { id: 9, createdAt: at(0, 9, 48), likes: 3, liked: false,
      author: { name: 'zero_day', role: '', online: false },
      body: 'Форма шлёт данные по http без rate-limit. Пока трафика нет — не проблема, как только появится — получишь спам тоннами. Поставь хотя бы honeypot и лимит по IP.' },
    { id: 10, createdAt: at(0, 11, 31), likes: 5, liked: false,
      author: { name: 'baxdro', role: 'verified', online: true, title: 'веб-разработчик' },
      body: `Спасибо всем, собрал правки в один список и уже половину закрыл: заголовок 48px, кнопки поднял, акцент один, фокус вернул, honeypot добавил.

Выложу обновлённый скрин вечером — интересно, станет ли первый экран читаться быстрее.` },
  ],
};

const NOTIFS = [
  { who: 'kiber_kot', type: 'reply', mark: '↩', text: 'ответил на ваш комментарий в теме', target: '«Оцените мой сайт-визитку»', quote: '«Оставьте один акцент — и станет дороже на вид.»', time: '5 мин. назад', unread: true, href: '#p5' },
  { who: 'pixel_witch', type: 'like', mark: '👍', text: 'поставил лайк вашему сообщению', target: '«Оцените мой сайт-визитку»', time: '18 мин. назад', unread: true, href: '#p6' },
  { who: 'night_coder', type: 'comment', mark: '💬', text: 'написал комментарий к теме', target: '«Оцените мой сайт-визитку»', quote: '«Проверь фокус с клавиатуры — outline снят.»', time: '42 мин. назад', unread: true, href: '#p7' },
  { who: 'user_dev33c', type: 'follow', mark: '+', text: 'подписался на ваш профиль', target: '', time: '1 ч. назад', unread: true, href: 'profile.html' },
  { who: 'zero_day', type: 'mention', mark: '@', text: 'отметил вас в теме', target: '«Оцените мой сайт-визитку»', quote: '«@mrlarp глянь про rate-limit.»', time: '2 ч. назад', unread: true, href: '#p9' },
  { who: 'ShadowTime', type: 'like', mark: '👍', text: 'поставил лайк вашему посту', target: '«Гайд по Counter-Strike 2»', time: '3 ч. назад', unread: true, href: 'post.html?id=102' },
  { who: 'skintrader', type: 'repost', mark: '🔁', text: 'сделал репост вашей публикации', target: '«Торговля скинами»', time: 'Вчера, 21:14', unread: false, href: 'post.html?id=103' },
  { who: 'trade_guru', type: 'reply', mark: '↩', text: 'ответил в теме', target: '«Dota 2: патч 7.38»', quote: '«Саппортам стало заметно легче.»', time: 'Вчера, 16:40', unread: false, href: 'post.html?id=104' },
  { who: 'aimlock_228', type: 'follow', mark: '+', text: 'подписался на ваш профиль', target: '', time: '2 дня назад', unread: false, href: 'profile.html' },
];

const EMOJI = ['😀','😁','😂','🤣','😊','😍','😎','🤔','😏','😢','😡','🤯','👍','👎','👏','🙏','💪','👀','❤️','🔥','✨','⭐','💯','⚡','🎮','🏆','💰','🎁','✅','❌','⚠️','🚀'];

/* ---------- утилиты ---------- */

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const hueOf = (name = '') => [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

const avatarOf = (user) => {
  if (user.avatar) return user.avatar;
  const name = user.name || '?';
  const initials = name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
  const h = hueOf(name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 58% 34%)"/><stop offset="1" stop-color="hsl(${(h + 44) % 360} 58% 20%)"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="41" font-family="Inter,Arial,sans-serif" font-size="23" font-weight="700" fill="#ffffff" text-anchor="middle">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const WD = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const pad = (n) => String(n).padStart(2, '0');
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

const plural = (n, a, b, c) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return a;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return b;
  return c;
};

const plain = (bb = '') => bb.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- превью сайта (вложение) ---------- */

const siteShot = () => `
<svg viewBox="0 0 1200 660" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Скриншот сайта baxdro.tech">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d2452"/><stop offset="52%" stop-color="#2b2a63"/><stop offset="100%" stop-color="#3a2a5e"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="60%">
      <stop offset="0" stop-color="#6d7bd8" stop-opacity=".45"/><stop offset="100%" stop-color="#6d7bd8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9fd7f2"/><stop offset="100%" stop-color="#7fb6e8"/>
    </linearGradient>
    <linearGradient id="bag" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffc7a8"/><stop offset="100%" stop-color="#f7a98c"/>
    </linearGradient>
    <linearGradient id="sw" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e8f7a8"/><stop offset="100%" stop-color="#c9e87a"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="660" fill="url(#bg)"/>
  <rect width="1200" height="660" fill="url(#glow)"/>
  <g opacity=".5" stroke="#8f9ae0" stroke-opacity=".14">
    <path d="M0 120h1200M0 240h1200M0 360h1200M0 480h1200"/>
    <path d="M150 0v660M300 0v660M450 0v660M600 0v660M750 0v660M900 0v660M1050 0v660"/>
  </g>

  <g font-family="Inter, Arial, sans-serif">
    <circle cx="60" cy="52" r="11" fill="#c9e87a"/>
    <text x="80" y="58" fill="#eef1ff" font-size="17" font-weight="700">baxdro</text>
    <g fill="#c3c9ee" font-size="13">
      <text x="330" y="57">Обо мне</text><text x="420" y="57">Услуги</text><text x="500" y="57">Стек</text>
      <text x="570" y="57">Вопросы</text><text x="660" y="57">Контакты</text>
    </g>
    <rect x="1010" y="36" width="130" height="32" rx="16" fill="#eef1ff" fill-opacity=".14" stroke="#8f9ae0" stroke-opacity=".4"/>
    <text x="1075" y="57" fill="#eef1ff" font-size="13" text-anchor="middle">Написать</text>

    <text x="600" y="270" fill="#ffffff" font-size="62" font-weight="800" text-anchor="middle" letter-spacing="-1">Делаю сайты с любовью</text>
    <text x="600" y="312" fill="#b9c0e8" font-size="17" text-anchor="middle">Я веб-кодер. Делаю фронтенд и бэкенд на заказ.</text>

    <rect x="452" y="342" width="164" height="42" rx="21" fill="#f2f4ff"/>
    <text x="534" y="369" fill="#22264a" font-size="14" font-weight="700" text-anchor="middle">Обсудить проект</text>
    <rect x="628" y="342" width="140" height="42" rx="21" fill="none" stroke="#9aa3dd" stroke-opacity=".65"/>
    <text x="698" y="369" fill="#dfe3ff" font-size="14" text-anchor="middle">Что я делаю</text>

    <text x="600" y="424" fill="#8f97c8" font-size="12" text-anchor="middle">Сделано с любовью</text>
    <circle cx="576" cy="440" r="8" fill="#7fb6e8"/><circle cx="600" cy="440" r="8" fill="#f7a98c"/><circle cx="624" cy="440" r="8" fill="#c9e87a"/>
  </g>

  <g transform="rotate(-9 230 230)">
    <rect x="140" y="180" width="180" height="112" rx="14" fill="url(#card)"/>
    <rect x="158" y="200" width="94" height="10" rx="5" fill="#ffffff" fill-opacity=".85"/>
    <rect x="158" y="220" width="140" height="8" rx="4" fill="#ffffff" fill-opacity=".55"/>
    <rect x="158" y="236" width="120" height="8" rx="4" fill="#ffffff" fill-opacity=".45"/>
    <rect x="158" y="258" width="62" height="18" rx="9" fill="#ffd9a8"/>
  </g>

  <g transform="rotate(7 260 470)">
    <path d="M205 435h110l14 96H191z" fill="url(#bag)"/>
    <path d="M232 435v-16a28 28 0 0 1 56 0v16" fill="none" stroke="#f7a98c" stroke-width="9" stroke-linecap="round"/>
  </g>

  <g transform="translate(985 205)">
    <path d="M0-46 12-40 22-50 32-38 46-40 44-26 56-18 48-6 56 6 44 14 46 28 32 26 22 38 12 28 0 34-6 22-20 24-18 10-30 2-22-10-30-22-18-24-20-38-6-36Z" fill="#8fe39a"/>
    <circle r="17" fill="#2b2a63"/>
  </g>

  <g transform="translate(930 425)">
    <rect width="128" height="60" rx="30" fill="url(#sw)"/>
    <circle cx="96" cy="30" r="23" fill="#ffffff"/>
  </g>

  <path d="M0 600q300-52 600-52t600 52v60H0z" fill="#141833"/>
</svg>`;

/* ---------- BBCode ---------- */

const applyTag = (html, re, rep) => {
  let prev;
  do { prev = html; html = html.replace(re, rep); } while (html !== prev);
  return html;
};

const renderBB = (source = '') => {
  if (!source.trim()) return '';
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
    `<div class="bb-spoiler"><button type="button" class="bb-spoiler__toggle" aria-expanded="false" data-spoiler>` +
    `<span class="bb-spoiler__chev" aria-hidden="true">▸</span><span>${title || 'Спойлер — нажмите, чтобы раскрыть'}</span>` +
    `</button><div class="bb-spoiler__content" hidden>${inner}</div></div>`);

  html = html.replace(/\[img\]([\s\S]*?)\[\/img\]/gi, (_, url) => {
    const u = url.trim();
    return /^https?:\/\/\S+$/i.test(u) ? `<img class="bb-img" src="${u}" alt="Изображение" loading="lazy">` : '';
  });

  html = html.replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (_, url, text) => {
    const u = url.trim();
    return /^https?:\/\/\S+$/i.test(u) ? `<a class="bb-link" href="${u}" target="_blank" rel="noopener noreferrer">${text}</a>` : text;
  });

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
    this.reportId = null;
    this.menuPost = null;
    this.data = null;
    this.nextId = 1000;

    this.load(THREAD);
    this.initHeader();
    this.bindEvents();
    this.updateProgress();
  }

  /* приём ответа базы */
  load(payload) {
    const data = JSON.parse(JSON.stringify(payload));
    data.posts = (data.posts || []).map((p, i) => ({
      id: p.id ?? i + 1,
      op: Boolean(p.op ?? i === 0),
      likes: Number(p.likes) || 0,
      liked: Boolean(p.liked),
      hidden: false,
      expanded: false,
      attachments: p.attachments || [],
      ...p,
      author: { role: '', online: false, ...p.author },
    }));
    this.data = data;
    this.nextId = Math.max(1000, ...data.posts.map((p) => Number(p.id) || 0)) + 1;
    this.renderHead();
    this.renderList();
    this.renderComposer();
    document.title = `${data.title} — Форум-блог`;
  }

  /* ---------- отрисовка ---------- */

  renderHead() {
    const d = this.data;
    this.crumbs.innerHTML = [
      '<a href="index.html">Форум</a>',
      `<a href="index.html">${esc(d.section.category)}</a>`,
      `<a href="index.html">${esc(d.section.name)}</a>`,
      `<b>${esc(d.title)}</b>`,
    ].join('<span class="sep">/</span>');

    const author = d.posts[0]?.author.name || '—';
    this.head.innerHTML = `
      <h1 class="thread-head__title">${esc(d.title)}</h1>
      <div class="thread-head__meta">
        <span>Тема в разделе <a href="index.html">${esc(d.section.name)}</a></span>
        <span>создана пользователем <a href="profile.html">${esc(author)}</a></span>
        <b>${fmtDate(d.createdAt)}</b>
        <span>(поднята <b>${fmtDate(d.bumpedAt)}</b>)</span>
        <span class="thread-head__views"><svg width="13" height="13"><use href="#t-eye"/></svg>${d.views.toLocaleString('ru-RU')} ${plural(d.views, 'просмотр', 'просмотра', 'просмотров')}</span>
      </div>
      <div class="thread-head__tags">${(d.tags || []).map((t) => `<a class="thread-head__tag" href="index.html">${esc(t)}</a>`).join('')}</div>`;
  }

  visible() {
    let posts = [...this.data.posts];
    if (this.query) {
      const q = this.query.toLowerCase();
      posts = posts.filter((p) => plain(p.body).toLowerCase().includes(q) || p.author.name.toLowerCase().includes(q));
    }
    if (this.sort === 'new') posts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (this.sort === 'popular') posts.sort((a, b) => b.likes - a.likes || Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return posts;
  }

  renderList() {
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
    const role = ROLES[p.author.role] || ROLES[''];
    const hue = p.author.role ? role.hue : hueOf(p.author.name);
    const mine = p.author.name === ME.name;
    const collapsed = this.settings.collapse && !p.expanded && plain(p.body).length > 600;
    const delay = this.settings.motion ? Math.min(i * 45, 320) : 0;

    const body = p.hidden
      ? `<div class="thread-post__hidden"><svg width="15" height="15"><use href="#t-eye-off"/></svg> Сообщение скрыто
           <button type="button" data-act="unhide">Показать</button></div>`
      : this.editing === p.id
        ? `<div class="thread-post__edit">
             <textarea class="thread-post__edit-area" data-edit-area>${esc(p.body)}</textarea>
             <div class="thread-post__edit-row">
               <button class="tp-btn tp-btn--primary" type="button" data-act="save-edit">Сохранить</button>
               <button class="tp-btn tp-btn--ghost" type="button" data-act="cancel-edit">Отмена</button>
             </div>
           </div>`
        : renderBB(p.body) + p.attachments.map((a) => this.attachmentHTML(a)).join('');

    const sig = p.signature && this.settings.signatures && !p.hidden ? `
      <div class="thread-post__signature">
        <span class="thread-post__sig-thumb">${siteShot()}</span>
        <span class="thread-post__sig-body">
          <span class="thread-post__sig-name">${esc(p.signature.name)}</span>
          <span class="thread-post__sig-sep">|</span>
          <span class="thread-post__sig-role">${esc(p.signature.role)}</span>
          <p class="thread-post__sig-text">${esc(p.signature.text)}</p>
          <a class="thread-post__sig-link" href="https://${esc(p.signature.link)}" target="_blank" rel="noopener noreferrer">${esc(p.signature.link)}</a>
        </span>
      </div>` : '';

    return `
      <article class="thread-post ${p.op ? 'is-op' : ''} ${mine ? 'is-mine' : ''}" data-post="${p.id}" id="p${p.id}" style="--role-h:${hue};animation-delay:${delay}ms">
        <aside class="thread-post__aside">
          <a class="thread-post__ava-link" href="profile.html" aria-label="Профиль ${esc(p.author.name)}">
            <img class="thread-post__avatar" src="${avatarOf(p.author)}" alt="" width="48" height="48" />
            <span class="thread-post__online ${p.author.online ? 'is-on' : ''}"></span>
          </a>
          ${role.label ? `<span class="thread-post__role">${role.label}</span>` : ''}
        </aside>

        <div class="thread-post__main">
          <header class="thread-post__head">
            <a class="thread-post__author" href="profile.html">${esc(p.author.name)}</a>
            ${p.op ? '<span class="thread-post__op">Автор темы</span>' : ''}
            ${role.label && !p.op ? `<span class="thread-post__badge">${role.label}</span>` : ''}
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

  attachmentHTML(a) {
    if (a.kind === 'site') {
      return `<figure class="tp-shot"><button class="tp-shot__btn" type="button" data-act="zoom" data-cap="${esc(a.caption)}">${siteShot()}</button><figcaption>${esc(a.caption)}</figcaption></figure>`;
    }
    if (a.kind === 'image' && a.src) {
      return `<figure class="tp-shot"><button class="tp-shot__btn" type="button" data-act="zoom" data-cap="${esc(a.caption || '')}"><img src="${esc(a.src)}" alt="${esc(a.caption || 'Вложение')}" loading="lazy"></button>${a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : ''}</figure>`;
    }
    return '';
  }

  renderComposer() {
    const ava = document.querySelector('[data-compose-ava]');
    if (ava) ava.src = avatarOf(ME);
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
        let rest = text, pos = 0, at = idx;
        while (at !== -1) {
          frag.append(document.createTextNode(rest.slice(0, at)));
          const mark = document.createElement('mark');
          mark.className = 'tp-mark';
          mark.textContent = rest.slice(at, at + q.length);
          frag.append(mark);
          rest = rest.slice(at + q.length);
          pos += at + q.length;
          at = rest.toLowerCase().indexOf(q);
        }
        frag.append(document.createTextNode(rest));
        node.parentNode.replaceChild(frag, node);
      });
    });
  }

  /* ---------- действия ---------- */

  find_(id) { return this.data.posts.find((p) => String(p.id) === String(id)); }

  toggleLike(id, btn) {
    const p = this.find_(id);
    if (!p) return;
    p.liked = !p.liked;
    p.likes = Math.max(0, p.likes + (p.liked ? 1 : -1));
    btn.setAttribute('aria-pressed', String(p.liked));
    btn.querySelector('[data-likes]').textContent = p.likes;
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
        onAction: () => { p.hidden = false; this.renderList(); },
      });
    }
  }

  reply(id) {
    const p = this.find_(id);
    if (!p) return;
    this.replyTo = p;
    const chip = document.querySelector('[data-reply-chip]');
    chip.hidden = false;
    document.querySelector('[data-reply-name]').textContent = p.author.name;
    const quote = `[quote=${p.author.name}]${plain(p.body).slice(0, 160)}[/quote]\n`;
    if (!this.input.value.includes(quote)) this.input.value = quote + this.input.value;
    this.updateCounter();
    document.querySelector('[data-compose]').scrollIntoView({ behavior: this.reduce.matches ? 'auto' : 'smooth', block: 'center' });
    this.input.focus();
    this.input.setSelectionRange(this.input.value.length, this.input.value.length);
  }

  submit() {
    const text = this.input.value.trim();
    if (!text) {
      this.input.focus();
      this.toast('Напишите текст ответа', { tone: 'danger' });
      return;
    }
    const post = {
      id: this.nextId++,
      op: false,
      createdAt: new Date().toISOString(),
      likes: 0, liked: false, hidden: false, expanded: false,
      attachments: [],
      author: { ...ME },
      body: text,
    };
    this.data.posts.push(post);
    this.data.bumpedAt = post.createdAt;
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
  }

  removePost(id) {
    const idx = this.data.posts.findIndex((p) => String(p.id) === String(id));
    if (idx === -1) return;
    const [removed] = this.data.posts.splice(idx, 1);
    this.renderList();
    this.toast('Сообщение удалено', {
      tone: 'danger',
      actionLabel: 'Вернуть',
      duration: 7000,
      onAction: () => { this.data.posts.splice(idx, 0, removed); this.renderList(); },
    });
  }

  openMenu(btn, id) {
    const p = this.find_(id);
    if (!p) return;
    this.menuPost = p;
    const mine = p.author.name === ME.name;
    this.menu.innerHTML = `
      <button type="button" data-menu="quote"><svg width="14" height="14"><use href="#t-quote"/></svg> Цитировать</button>
      <button type="button" data-menu="copy"><svg width="14" height="14"><use href="#t-link"/></svg> Копировать ссылку</button>
      <button type="button" data-menu="hide"><svg width="14" height="14"><use href="#t-eye-off"/></svg> ${p.hidden ? 'Показать сообщение' : 'Скрыть сообщение'}</button>
      ${mine ? `<hr><button type="button" data-menu="edit"><svg width="14" height="14"><use href="#t-edit"/></svg> Редактировать</button>
      <button type="button" class="is-danger" data-menu="delete"><svg width="14" height="14"><use href="#t-trash"/></svg> Удалить</button>` : ''}
      <hr>
      <button type="button" class="is-danger" data-menu="report"><svg width="14" height="14"><use href="#t-flag"/></svg> Пожаловаться</button>`;

    this.menu.hidden = false;
    const r = btn.getBoundingClientRect();
    const w = this.menu.offsetWidth;
    const h = this.menu.offsetHeight;
    let left = Math.min(r.right - w, window.innerWidth - w - 10);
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
    btn.setAttribute('aria-pressed', String(on));
    this.preview.hidden = !on;
    if (on) {
      const html = renderBB(this.input.value);
      this.preview.innerHTML = html || '<p class="tp-preview__empty">Пока пусто — напишите ответ, и он появится здесь.</p>';
    }
  }

  updateCounter() {
    if (this.counter) this.counter.textContent = `${this.input.value.length} / 4000`;
    if (!this.preview.hidden) this.togglePreview(true);
  }

  wrap(before, after = '', placeholder = 'текст') {
    const s = this.input.selectionStart, e = this.input.selectionEnd;
    const sel = this.input.value.slice(s, e) || placeholder;
    this.input.setRangeText(before + sel + after, s, e, 'end');
    this.input.focus();
    this.input.setSelectionRange(s + before.length, s + before.length + sel.length);
    this.updateCounter();
  }

  toast(text, { tone = '', actionLabel = null, onAction = null, duration = 4200 } = {}) {
    const node = document.createElement('div');
    node.className = `tp-toast${tone ? ` tp-toast--${tone}` : ''}`;
    const span = document.createElement('span');
    span.className = 'tp-toast__text';
    span.textContent = text;
    node.append(span);
    let timer;
    const dismiss = () => {
      clearTimeout(timer);
      if (!node.isConnected) return;
      node.classList.add(this.stateClasses.isOut);
      setTimeout(() => node.remove(), 220);
    };
    if (actionLabel && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tp-toast__action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => { onAction(); dismiss(); });
      node.append(btn);
    }
    this.toasts.append(node);
    timer = setTimeout(dismiss, duration);
    node.addEventListener('mouseenter', () => clearTimeout(timer));
    node.addEventListener('mouseleave', () => { timer = setTimeout(dismiss, 1600); });
  }

  updateProgress() {
    const bar = document.querySelector('[data-progress]');
    if (!bar) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`;
  }

  /* ---------- шапка ---------- */

  initHeader() {
    const logo = document.querySelector('[data-logo]');
    logo?.addEventListener('error', () => {
      const span = document.createElement('span');
      span.className = 'header__logo-text';
      span.textContent = 'LOLZTEAM';
      logo.replaceWith(span);
    }, { once: true });

    const drops = [...document.querySelectorAll('[data-dropdown]')];
    const closeDrops = () => drops.forEach((d) => {
      d.classList.remove(this.stateClasses.isOpen);
      d.querySelector('[data-dropdown-toggle]')?.setAttribute('aria-expanded', 'false');
    });
    drops.forEach((d) => {
      d.querySelector('[data-dropdown-toggle]')?.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const on = !d.classList.contains(this.stateClasses.isOpen);
        closeDrops();
        d.classList.toggle(this.stateClasses.isOpen, on);
        d.querySelector('[data-dropdown-toggle]').setAttribute('aria-expanded', String(on));
      });
    });

    const nList = document.querySelector('[data-notifications-list]');
    if (nList) {
      nList.innerHTML = NOTIFS.map((n) => `
        <li class="notifications-popover__item ${n.unread ? 'is-unread' : ''}">
          <a class="notifications-popover__link" href="${n.href}">
            <span class="notifications-popover__avatar-wrap">
              <img class="notifications-popover__avatar" src="${avatarOf({ name: n.who })}" alt="" width="34" height="34" />
              <span class="notifications-popover__type notifications-popover__type--${n.type}">${n.mark}</span>
            </span>
            <span class="notifications-popover__content">
              <span class="notifications-popover__text"><strong>${esc(n.who)}</strong> ${esc(n.text)} ${n.target ? `<em>${esc(n.target)}</em>` : ''}</span>
              ${n.quote ? `<span class="notifications-popover__quote">${esc(n.quote)}</span>` : ''}
              <span class="notifications-popover__time">${esc(n.time)}</span>
            </span>
            ${n.unread ? '<span class="notifications-popover__dot"></span>' : ''}
          </a>
        </li>`).join('');
    }

    const nRoot = document.querySelector('[data-notifications]');
    const nTrigger = document.querySelector('[data-notifications-trigger]');
    const nPop = document.querySelector('[data-notifications-popover]');
    const nExpand = document.querySelector('[data-notifications-expand]');
    const setNotif = (on) => {
      nRoot?.classList.toggle(this.stateClasses.isOpen, on);
      nTrigger?.setAttribute('aria-expanded', String(on));
      if (!on) {
        nPop?.classList.remove('is-expanded');
        if (nExpand) { nExpand.textContent = 'Все уведомления'; nExpand.setAttribute('aria-expanded', 'false'); }
        if (nList) nList.scrollTop = 0;
      }
    };
    nTrigger?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      closeDrops();
      setNotif(!nRoot.classList.contains(this.stateClasses.isOpen));
    });
    nExpand?.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const on = !nPop.classList.contains('is-expanded');
      nPop.classList.toggle('is-expanded', on);
      nExpand.textContent = on ? 'Свернуть' : 'Все уведомления';
      nExpand.setAttribute('aria-expanded', String(on));
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-dropdown]')) closeDrops();
      if (nRoot && !nRoot.contains(e.target)) setNotif(false);
    });

    document.querySelector('[data-header-search]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = e.currentTarget.querySelector('input')?.value.trim();
      window.location.href = q ? `index.html?q=${encodeURIComponent(q)}` : 'index.html';
    });
  }

  /* ---------- события ---------- */

  bindEvents() {
    /* список сообщений */
    this.list.addEventListener('click', (e) => {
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
      const article = btn.closest('[data-post]');
      const id = article?.dataset.post;
      const act = btn.dataset.act;

      if (act === 'like') this.toggleLike(id, btn);
      if (act === 'reply') this.reply(id);
      if (act === 'hide') this.setHidden(id, true);
      if (act === 'unhide') this.setHidden(id, false);
      if (act === 'more') {
        if (this.menuAnchor === btn) this.closeMenu();
        else { this.closeMenu(); this.openMenu(btn, id); }
      }
      if (act === 'expand') { this.find_(id).expanded = true; this.renderList(); }
      if (act === 'cancel-edit') { this.editing = null; this.renderList(); }
      if (act === 'save-edit') {
        const p = this.find_(id);
        const value = article.querySelector('[data-edit-area]').value.trim();
        if (!value) { this.toast('Сообщение не может быть пустым', { tone: 'danger' }); return; }
        p.body = value;
        p.edited = true;
        this.editing = null;
        this.renderList();
        this.toast('Сообщение обновлено');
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
      if (action === 'edit') { this.editing = p.id; this.renderList(); this.list.querySelector('[data-edit-area]')?.focus(); }
      if (action === 'delete') this.removePost(p.id);
      if (action === 'report') {
        this.reportId = p.id;
        document.querySelector('[data-report-target]').textContent = `Сообщение #${p.id} от ${p.author.name}`;
        this.openModal(this.reportModal);
      }
      if (action === 'copy') {
        const url = `${location.origin}${location.pathname}#${`p${p.id}`}`;
        try { await navigator.clipboard.writeText(url); this.toast('Ссылка на сообщение скопирована'); }
        catch { this.toast('Скопируйте ссылку из адресной строки', { tone: 'info' }); }
      }
    });

    document.addEventListener('click', (e) => {
      if (!this.menu.hidden && !e.target.closest('[data-post-menu]') && !e.target.closest('[data-act="more"]')) this.closeMenu();
    });

    /* панель темы */
    document.querySelector('[data-open-settings]').addEventListener('click', () => this.openModal(this.settingsModal));

    const sub = document.querySelector('[data-subscribe]');
    sub.addEventListener('click', () => {
      this.data.subscribed = !this.data.subscribed;
      sub.setAttribute('aria-pressed', String(this.data.subscribed));
      document.querySelector('[data-subscribe-label]').textContent = this.data.subscribed ? 'Вы подписаны' : 'Подписаться на тему';
      this.toast(this.data.subscribed ? 'Подписка оформлена — уведомления включены' : 'Подписка отменена', { tone: this.data.subscribed ? '' : 'amber' });
    });

    const findBtn = document.querySelector('[data-toggle-search]');
    findBtn.addEventListener('click', () => {
      const on = this.find.hidden;
      this.find.hidden = !on;
      findBtn.setAttribute('aria-pressed', String(on));
      if (on) this.findInput.focus();
      else { this.findInput.value = ''; this.query = ''; this.renderList(); }
    });
    this.findInput.addEventListener('input', () => { this.query = this.findInput.value.trim(); this.renderList(); });
    document.querySelector('[data-find-close]').addEventListener('click', () => {
      this.find.hidden = true;
      findBtn.setAttribute('aria-pressed', 'false');
      this.findInput.value = ''; this.query = ''; this.renderList();
    });

    const sortWrap = document.querySelector('[data-sort-wrap]');
    const sortMenu = document.querySelector('[data-sort-menu]');
    document.querySelector('[data-sort-toggle]').addEventListener('click', (e) => {
      e.stopPropagation();
      const on = sortMenu.hidden;
      sortMenu.hidden = !on;
      sortWrap.classList.toggle(this.stateClasses.isOpen, on);
      e.currentTarget.setAttribute('aria-expanded', String(on));
    });
    sortMenu.addEventListener('click', (e) => {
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
      if (!e.target.closest('[data-sort-wrap]')) {
        sortMenu.hidden = true;
        sortWrap.classList.remove(this.stateClasses.isOpen);
      }
    });

    document.querySelector('[data-to-last]').addEventListener('click', () => {
      const posts = this.list.querySelectorAll('[data-post]');
      const last = posts[posts.length - 1];
      if (!last) return;
      last.scrollIntoView({ behavior: this.reduce.matches ? 'auto' : 'smooth', block: 'center' });
      last.classList.add('is-flash');
      setTimeout(() => last.classList.remove('is-flash'), 1200);
    });

    /* настройки */
    this.settingsModal.querySelectorAll('[data-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        this.settings[input.dataset.setting] = input.checked;
        this.renderList();
      });
    });
    document.querySelector('[data-settings-reset]').addEventListener('click', () => {
      this.settings = { signatures: true, avatars: true, compact: false, collapse: false, motion: true };
      this.settingsModal.querySelectorAll('[data-setting]').forEach((i) => { i.checked = this.settings[i.dataset.setting]; });
      this.renderList();
      this.toast('Настройки сброшены');
    });

    /* жалоба */
    document.querySelector('[data-report-submit]').addEventListener('click', () => {
      const reason = this.reportModal.querySelector('input[name="reason"]:checked')?.value || 'Другое';
      this.closeModal(this.reportModal);
      this.reportModal.querySelector('[data-report-text]').value = '';
      this.toast(`Жалоба отправлена: ${reason}`, { tone: 'danger' });
    });

    /* модалки и лайтбокс */
    document.querySelectorAll('[data-modal-close]').forEach((el) => {
      el.addEventListener('click', () => this.closeModal(el.closest('.tp-modal')));
    });
    document.querySelector('[data-lightbox-close]').addEventListener('click', () => {
      this.lightbox.hidden = true;
      document.body.style.overflow = '';
    });
    this.lightbox.addEventListener('click', (e) => {
      if (e.target === this.lightbox) { this.lightbox.hidden = true; document.body.style.overflow = ''; }
    });

    /* форма ответа */
    this.input.addEventListener('input', () => this.updateCounter());
    this.input.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); this.submit(); return; }
      if (!(e.ctrlKey || e.metaKey)) return;
      const map = { b: ['[b]', '[/b]'], i: ['[i]', '[/i]'], u: ['[u]', '[/u]'] };
      const pair = map[e.key.toLowerCase()];
      if (pair) { e.preventDefault(); this.wrap(pair[0], pair[1]); }
    });
    document.querySelector('[data-compose-submit]').addEventListener('click', () => this.submit());
    document.querySelector('[data-preview-toggle]').addEventListener('click', () => this.togglePreview());
    document.querySelector('[data-reply-cancel]').addEventListener('click', () => {
      this.replyTo = null;
      document.querySelector('[data-reply-chip]').hidden = true;
    });

    document.querySelector('[data-compose-toolbar]').addEventListener('click', (e) => {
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

    document.querySelector('[data-emoji]').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-emoji]');
      if (!btn) return;
      const s = this.input.selectionStart, en = this.input.selectionEnd;
      this.input.setRangeText(btn.dataset.emoji, s, en, 'end');
      this.input.focus();
      this.updateCounter();
    });

    document.addEventListener('click', (e) => {
      const box = document.querySelector('[data-emoji]');
      if (!box.hidden && !e.target.closest('[data-emoji]') && !e.target.closest('[data-emoji-toggle]')) box.hidden = true;
    });

    /* клавиатура и скролл */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.menu.hidden) { this.closeMenu(); return; }
      if (!this.lightbox.hidden) { this.lightbox.hidden = true; document.body.style.overflow = ''; return; }
      if (!this.settingsModal.hidden) { this.closeModal(this.settingsModal); return; }
      if (!this.reportModal.hidden) { this.closeModal(this.reportModal); return; }
      const box = document.querySelector('[data-emoji]');
      if (!box.hidden) { box.hidden = true; }
    });

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { this.updateProgress(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', () => { this.closeMenu(); this.updateProgress(); });

    if (location.hash.startsWith('#p')) {
      const target = this.list.querySelector(location.hash);
      if (target) {
        target.scrollIntoView({ block: 'center' });
        target.classList.add('is-flash');
      }
    }
  }
}

const postPage = new PostPage();
window.postPage = postPage;

export default PostPage;
class CreatePostModal {
  static instance = null;

  selectors = {
    modal: '[data-create-post-modal]',
    editor: '[data-editor-textarea]',
    toolbar: '[data-editor-toolbar]',
  };

  stateClasses = {
    isActive: 'is-active',
    isInvalid: 'is-invalid',
    isPreview: 'is-preview',
    isOpen: 'is-open',
  };

  sizes = [9, 10, 12, 13, 15, 18, 22, 26];

  presets = [
    '#2e9e63', '#1abc9c', '#159f8c', '#2f86c4', '#3aa0d8', '#5b6abf', '#3b4a5a', '#000000',
    '#a8860b', '#e67e22', '#cf5b16', '#c0392b', '#a93226', '#8a7f74', '#7f8c8d', '#22313f',
  ];

  emojis = [
    '😀','😁','😂','🤣','😊','😍','😘','😎','🤔','😏','😢','😭','😡','🤯','😴','🤝',
    '👍','👎','👏','🙏','💪','👀','❤️','🔥','✨','⭐','💯','⚡','🎮','🏆','💰','🎁',
    '✅','❌','⚠️','❓','💬','🔗','📌','🚀',
  ];

  constructor() {
    if (CreatePostModal.instance) return CreatePostModal.instance;
    CreatePostModal.instance = this;

    this.modal = document.querySelector(this.selectors.modal);
    if (!this.modal) return;

    /* ---------- Шаги ---------- */
    this.pickerStep = this.modal.querySelector('[data-step="picker"]');
    this.composerStep = this.modal.querySelector('[data-step="composer"]');
    this.searchInput = this.modal.querySelector('[data-section-search]');
    this.crumbCategory = this.modal.querySelector('[data-crumb-category]');
    this.crumbSection = this.modal.querySelector('[data-crumb-section]');
    this.composerHeading = this.modal.querySelector('[data-composer-heading]');
    this.rulesSection = this.modal.querySelector('[data-rules-section]');

    /* ---------- Редактор ---------- */
    this.editor = this.modal.querySelector(this.selectors.editor)
      || this.modal.querySelector('.article-editor__textarea');
    this.toolbar = this.modal.querySelector(this.selectors.toolbar)
      || this.modal.querySelector('.article-editor__toolbar');

    this.panel = this.modal.querySelector('.article-composer__panel') || this.composerStep;
    this.titleInput = this.composerStep?.querySelector('.article-composer__input')
      || this.modal.querySelector('#post-title');

    /* ---------- Публикация ---------- */
    this.publishButton = this.modal.querySelector('[data-publish-post]')
      || [...(this.composerStep?.querySelectorAll('button') || [])]
        .find((btn) => btn.textContent.trim() === 'Создать тему');
    this.feedList = document.querySelector('[data-feed-list]')
      || document.querySelector('.feed__list');
    this.oldModal = document.querySelector('[data-modal="create-post"]');
    this.oldForm = document.querySelector('[data-create-post-form]');
    this.topicSelect = this.oldForm?.querySelector('[data-topic-select]');
    this.customField = this.oldForm?.querySelector('[data-custom-topic-field]');
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------- Состояние ---------- */
    this.hsv = this.hexToHsv('#228e5d');
    this.popovers = {};
    this.openedPopover = null;
    this.activeTrigger = null;
    this.urlMode = 'image';
    this.isPreview = false;

    // Голосование удалено из формы
    this.modal.querySelectorAll('[data-poll-bar], .article-composer__poll-bar')
      .forEach((el) => el.remove());

    if (this.editor && this.toolbar) {
      this.editorHost = this.editor.closest('.article-editor') || this.editor.parentElement;
      this.buildPopovers();
    }

    if (this.composerStep) {
      this.buildPreview();
      this.previewTrigger = this.modal.querySelector('[data-preview-toggle]')
        || [...this.composerStep.querySelectorAll('button')]
          .find((btn) => /предварительный просмотр/i.test(btn.textContent));
    }

    this.bindEvents();
  }

  /* ---------- Шаги модалки ---------- */

  open(step = 'picker') {
    if (this.oldModal) this.oldModal.hidden = true;
    this.setStep(step);
    this.modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  close() {
    this.closePopovers();
    this.closePreview();
    this.modal.hidden = true;
    document.body.style.overflow = '';
  }

  setStep(step) {
    const isPicker = step === 'picker';
    this.pickerStep.hidden = !isPicker;
    this.composerStep.hidden = isPicker;
  }

  selectSection(payload) {
    const [fullPath, sectionName] = payload.split('|');
    const [categoryName] = fullPath.split(' / ');
    if (this.crumbCategory) this.crumbCategory.textContent = categoryName;
    if (this.crumbSection) this.crumbSection.textContent = sectionName;
    if (this.composerHeading) {
      this.composerHeading.textContent = `Создать тему в разделе: ${sectionName}`;
    }
    if (this.rulesSection) this.rulesSection.textContent = sectionName;
    this.closePreview();
    this.setStep('composer');
  }

  filterSections(query) {
    const normalized = query.trim().toLowerCase();
    const groups = this.modal.querySelectorAll('.section-picker__group');
    groups.forEach((group) => {
      const cards = group.querySelectorAll('.section-card');
      let visibleCount = 0;
      cards.forEach((card) => {
        const label = card.querySelector('.section-card__label')?.textContent.toLowerCase() || '';
        const matched = !normalized || label.includes(normalized);
        card.hidden = !matched;
        if (matched) visibleCount += 1;
      });
      group.hidden = visibleCount === 0;
    });
  }

  /* ---------- Предварительный просмотр ---------- */

  buildPreview() {
    this.previewPanel = document.createElement('section');
    this.previewPanel.className = 'article-preview';
    this.previewPanel.dataset.articlePreview = '';
    this.previewPanel.hidden = true;
    this.previewPanel.innerHTML = `
      <div class="article-preview__meta">
        <span class="article-preview__badge">Предпросмотр</span>
        <span class="article-preview__section" data-preview-section></span>
      </div>
      <h3 class="article-preview__title" data-preview-title></h3>
      <p class="article-preview__hint">Так статья будет выглядеть после публикации. Спойлеры раскрываются кликом.</p>
      <div class="article-preview__body" data-preview-body></div>
      <div class="article-preview__actions">
        <button type="button" class="article-preview__back" data-preview-back>
          <span aria-hidden="true">←</span> Вернуться к редактированию
        </button>
      </div>`;

    this.previewTitle = this.previewPanel.querySelector('[data-preview-title]');
    this.previewSection = this.previewPanel.querySelector('[data-preview-section]');
    this.previewBody = this.previewPanel.querySelector('[data-preview-body]');

    this.previewPanel.querySelector('[data-preview-back]')
      .addEventListener('click', this.closePreview);

    this.previewBody.addEventListener('click', (event) => {
      const toggle = event.target.closest('.bb-spoiler__toggle');
      if (!toggle) return;
      const spoiler = toggle.closest('.bb-spoiler');
      const content = spoiler.querySelector('.bb-spoiler__content');
      const willOpen = content.hidden;
      content.hidden = !willOpen;
      spoiler.classList.toggle(this.stateClasses.isOpen, willOpen);
      toggle.setAttribute('aria-expanded', String(willOpen));
      toggle.querySelector('.bb-spoiler__label').textContent = willOpen
        ? 'Спойлер — нажмите, чтобы скрыть'
        : 'Спойлер — нажмите, чтобы раскрыть';
    });

    this.panel.appendChild(this.previewPanel);
  }

  openPreview = () => {
    if (!this.previewPanel) return;
    this.closePopovers();

    const title = this.titleInput?.value.trim();
    const source = this.editor?.value ?? '';
    const rendered = this.renderBBCode(source);

    this.previewTitle.textContent = title || 'Без заголовка';
    this.previewSection.textContent = this.crumbSection?.textContent || 'Раздел не выбран';
    this.previewBody.innerHTML = rendered
      || '<p class="article-preview__empty">Текст статьи пока пуст. Вернитесь к редактированию и напишите что-нибудь — форматирование отобразится здесь.</p>';

    this.previewBody.querySelectorAll('img.bb-img').forEach((img) => {
      img.addEventListener('error', () => {
        const fallback = document.createElement('div');
        fallback.className = 'bb-img-fallback';
        fallback.textContent = `Изображение не загрузилось: ${img.getAttribute('src')}`;
        img.replaceWith(fallback);
      }, { once: true });
    });

    this.panel.classList.add(this.stateClasses.isPreview);
    this.previewPanel.hidden = false;
    this.isPreview = true;
    this.previewBody.scrollTop = 0;
  };

  closePreview = () => {
    if (!this.previewPanel || !this.isPreview) return;
    this.panel.classList.remove(this.stateClasses.isPreview);
    this.previewPanel.hidden = true;
    this.isPreview = false;
    this.editor?.focus();
  };

  /* ---------- BBCode → HTML ---------- */

  escapeHtml = (source) => source.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));

  safeUrl(raw) {
    const url = raw.trim();
    return /^https?:\/\/\S+$/i.test(url) ? url : null;
  }

  applyTag(html, regex, replacement) {
    let prev;
    do {
      prev = html;
      html = html.replace(regex, replacement);
    } while (html !== prev);
    return html;
  }

  renderBBCode(source) {
    if (!source.trim()) return '';
    let html = this.escapeHtml(source);

    const codeBlocks = [];
    html = html.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, (_, code) => {
      codeBlocks.push(`<pre class="bb-code"><code>${code.replace(/^\n|\n$/g, '')}</code></pre>`);
      return `\u0000CODE${codeBlocks.length - 1}\u0000`;
    });

    html = this.applyTag(html, /\[list(?:=(1|a))?\]([\s\S]*?)\[\/list\]/gi, (_, type, inner) => {
      const items = inner.split(/\[\*\]/i).map((item) => item.trim()).filter(Boolean);
      if (!items.length) return '';
      const tag = type ? 'ol' : 'ul';
      const mod = type ? ' bb-list--ordered' : '';
      return `<${tag} class="bb-list${mod}">${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
    });

    html = this.applyTag(html, /\[quote\]([\s\S]*?)\[\/quote\]/gi,
      '<blockquote class="bb-quote">$1</blockquote>');

    html = this.applyTag(html, /\[spoiler\]([\s\S]*?)\[\/spoiler\]/gi, (_, inner) =>
      `<div class="bb-spoiler">` +
        `<button type="button" class="bb-spoiler__toggle" aria-expanded="false">` +
          `<span class="bb-spoiler__chevron" aria-hidden="true">▸</span>` +
          `<span class="bb-spoiler__label">Спойлер — нажмите, чтобы раскрыть</span>` +
        `</button>` +
        `<div class="bb-spoiler__content" hidden>${inner}</div>` +
      `</div>`);

    html = html.replace(/\[img\]([\s\S]*?)\[\/img\]/gi, (_, url) => {
      const safe = this.safeUrl(url);
      return safe
        ? `<img class="bb-img" src="${safe}" alt="Изображение в статье" loading="lazy">`
        : '<span class="bb-broken">[некорректный URL изображения]</span>';
    });

    html = html.replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (_, url, text) => {
      const safe = this.safeUrl(url);
      return safe
        ? `<a class="bb-link" href="${safe}" target="_blank" rel="noopener noreferrer">${text || safe}</a>`
        : text;
    });

    html = html.replace(/\[url\]([\s\S]*?)\[\/url\]/gi, (_, url) => {
      const safe = this.safeUrl(url);
      return safe
        ? `<a class="bb-link" href="${safe}" target="_blank" rel="noopener noreferrer">${safe}</a>`
        : url;
    });

    html = this.applyTag(html, /\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>');
    html = this.applyTag(html, /\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>');
    html = this.applyTag(html, /\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>');
    html = this.applyTag(html, /\[s\]([\s\S]*?)\[\/s\]/gi, '<s>$1</s>');

    html = this.applyTag(html, /\[size=(\d{1,2})\]([\s\S]*?)\[\/size\]/gi, (_, size, text) => {
      const px = Math.min(32, Math.max(8, parseInt(size, 10)));
      return `<span style="font-size:${px}px">${text}</span>`;
    });

    html = this.applyTag(html, /\[color=(#[0-9a-f]{3,8}|[a-z]{3,20})\]([\s\S]*?)\[\/color\]/gi,
      '<span style="color:$1">$2</span>');

    html = html.replace(/\u0000CODE(\d+)\u0000/g, (_, index) => codeBlocks[+index]);

    html = html.replace(/\n/g, '<br>');
    html = html
      .replace(/<br>\s*(<(?:ul|ol|blockquote|div|pre)[\s>])/g, '$1')
      .replace(/(<\/(?:ul|ol|blockquote|div|pre)>)\s*<br>/g, '$1');

    return html;
  }

  /* ---------- Цветовые конвертации ---------- */

  hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h, s: max ? d / max : 0, v: max };
  }

  hsvToRgb(h, s, v) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return [f(5), f(3), f(1)].map((x) => Math.round(x * 255));
  }

  hexToHsv(hex) {
    return this.rgbToHsv(...this.hexToRgb(hex));
  }

  currentHex() {
    return this.rgbToHex(...this.hsvToRgb(this.hsv.h, this.hsv.s, this.hsv.v));
  }

  /* ---------- Попover'ы редактора ---------- */

  buildPopovers() {
    this.modal.querySelectorAll('.editor-popover').forEach((el) => el.remove());

    this.buildColorPicker();
    this.buildSizePicker();
    this.buildEmojiPicker();
    this.buildUrlPopover();

    Object.values(this.popovers).forEach((pop) => this.editorHost.appendChild(pop));
  }

  buildColorPicker() {
    const pop = document.createElement('div');
    pop.className = 'editor-popover color-picker';
    pop.dataset.colorPicker = '';
    pop.hidden = true;

    const presets = document.createElement('div');
    presets.className = 'color-picker__presets';
    this.presets.forEach((color) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-picker__preset';
      btn.dataset.preset = color;
      btn.style.backgroundColor = color;
      btn.title = color;
      btn.setAttribute('aria-label', `Цвет ${color}`);
      presets.appendChild(btn);
    });

    const resetRow = document.createElement('div');
    resetRow.className = 'color-picker__reset-row';
    resetRow.innerHTML = `
      <button type="button" class="color-picker__clear" data-cp-clear title="Убрать цвет" aria-label="Убрать цвет">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 20H8.5l-5-5a2 2 0 0 1 0-2.8l8.2-8.2a2 2 0 0 1 2.8 0l5.5 5.5a2 2 0 0 1 0 2.8L13 19"/>
          <path d="M9 8l7 7"/>
        </svg>
      </button>`;

    const area = document.createElement('div');
    area.className = 'color-picker__area';
    area.innerHTML = `
      <div class="color-picker__sv" data-cp-sv>
        <span class="color-picker__sv-marker" data-cp-sv-marker></span>
      </div>
      <div class="color-picker__hue" data-cp-hue>
        <span class="color-picker__hue-marker" data-cp-hue-marker></span>
      </div>`;

    const footer = document.createElement('div');
    footer.className = 'color-picker__footer';
    footer.innerHTML = `
      <label class="color-picker__hex">
        <span class="color-picker__hex-label">HEX Color</span>
        <input class="color-picker__hex-input" data-cp-hex type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-label="HEX цвет">
      </label>
      <button type="button" class="color-picker__ok" data-cp-ok>OK</button>`;

    pop.append(presets, resetRow, area, footer);

    this.cpSv = area.querySelector('[data-cp-sv]');
    this.cpSvMarker = area.querySelector('[data-cp-sv-marker]');
    this.cpHue = area.querySelector('[data-cp-hue]');
    this.cpHueMarker = area.querySelector('[data-cp-hue-marker]');
    this.cpHex = footer.querySelector('[data-cp-hex]');

    presets.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-preset]');
      if (!btn) return;
      this.hsv = this.hexToHsv(btn.dataset.preset);
      this.updateColorUI();
    });

    footer.querySelector('[data-cp-ok]').addEventListener('click', () => {
      this.wrapSelection(`[color=${this.currentHex()}]`, '[/color]', 'цветной текст');
      this.closePopovers();
    });

    resetRow.querySelector('[data-cp-clear]').addEventListener('click', () => {
      const { selectionStart: start, selectionEnd: end, value } = this.editor;
      const selected = value.slice(start, end);
      const match = selected.match(/^\[color=[^\]]+\]([\s\S]*?)\[\/color\]$/i);
      if (match) {
        this.editor.setRangeText(match[1], start, end, 'select');
        this.editor.focus();
      }
      this.closePopovers();
    });

    this.cpHex.addEventListener('input', () => {
      const raw = this.cpHex.value.trim();
      if (/^#?[0-9a-f]{3}$/i.test(raw) || /^#?[0-9a-f]{6}$/i.test(raw)) {
        this.hsv = this.hexToHsv(raw.startsWith('#') ? raw : `#${raw}`);
        this.updateColorUI();
        this.cpHex.classList.remove(this.stateClasses.isInvalid);
      }
    });

    this.cpHex.addEventListener('blur', () => {
      this.cpHex.value = this.currentHex();
      this.cpHex.classList.remove(this.stateClasses.isInvalid);
    });

    this.bindDrag(this.cpSv, (x, y) => {
      this.hsv = { ...this.hsv, s: x, v: 1 - y };
      this.updateColorUI();
    });

    this.bindDrag(this.cpHue, (x, y) => {
      this.hsv = { ...this.hsv, h: y * 360 };
      this.updateColorUI();
    });

    this.popovers.color = pop;
    this.updateColorUI();
  }

  buildSizePicker() {
    const pop = document.createElement('div');
    pop.className = 'editor-popover size-picker';
    pop.dataset.sizePicker = '';
    pop.hidden = true;

    this.sizes.forEach((size) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'size-picker__item';
      btn.dataset.size = size;
      btn.textContent = size;
      pop.appendChild(btn);
    });

    pop.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-size]');
      if (!btn) return;
      this.wrapSelection(`[size=${btn.dataset.size}]`, '[/size]', 'текст');
      this.closePopovers();
    });

    this.popovers.size = pop;
  }

  buildEmojiPicker() {
    const pop = document.createElement('div');
    pop.className = 'editor-popover emoji-picker';
    pop.dataset.emojiPicker = '';
    pop.hidden = true;

    this.emojis.forEach((emoji) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-picker__item';
      btn.textContent = emoji;
      btn.setAttribute('aria-label', `Вставить ${emoji}`);
      btn.addEventListener('click', () => this.insertPlain(emoji));
      pop.appendChild(btn);
    });

    this.popovers.emoji = pop;
  }

  buildUrlPopover() {
    const pop = document.createElement('div');
    pop.className = 'editor-popover url-popover';
    pop.dataset.urlPopover = '';
    pop.hidden = true;
    pop.innerHTML = `
      <span class="url-popover__label" data-url-label>URL изображения</span>
      <div class="url-popover__row">
        <input class="url-popover__input" data-url-input type="url" placeholder="https://..." spellcheck="false" autocomplete="off">
        <button type="button" class="url-popover__submit" data-url-submit>Вставить</button>
      </div>`;

    this.urlLabel = pop.querySelector('[data-url-label]');
    this.urlInput = pop.querySelector('[data-url-input]');

    const submit = () => {
      const url = this.urlInput.value.trim();
      if (!url) {
        this.urlInput.classList.add(this.stateClasses.isInvalid);
        setTimeout(() => this.urlInput.classList.remove(this.stateClasses.isInvalid), 600);
        this.urlInput.focus();
        return;
      }
      if (this.urlMode === 'image') {
        this.insertPlain(`[img]${url}[/img]`);
      } else {
        this.wrapSelection(`[url=${url}]`, '[/url]', 'текст ссылки');
      }
      this.closePopovers();
    };

    pop.querySelector('[data-url-submit]').addEventListener('click', submit);
    this.urlInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    });

    this.popovers.url = pop;
  }

  bindDrag(element, onMove) {
    const move = (event) => {
      const rect = element.getBoundingClientRect();
      const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width);
      const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
      onMove(x / rect.width, y / rect.height);
    };

    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      move(event);
    });

    element.addEventListener('pointermove', (event) => {
      if (element.hasPointerCapture(event.pointerId)) move(event);
    });
  }

  updateColorUI() {
    const { h, s, v } = this.hsv;
    this.cpSv.style.background =
      `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(${h} 100% 50%))`;
    this.cpSvMarker.style.left = `${s * 100}%`;
    this.cpSvMarker.style.top = `${(1 - v) * 100}%`;
    this.cpHueMarker.style.top = `${(h / 360) * 100}%`;
    if (document.activeElement !== this.cpHex) {
      this.cpHex.value = this.currentHex();
    }
  }

  openPopover = (name, anchor) => {
    const pop = this.popovers[name];
    if (!pop) return;

    const wasOpen = this.openedPopover === name;
    this.closePopovers();
    if (wasOpen) return;

    if (name === 'color') {
      const { selectionStart: start, selectionEnd: end, value } = this.editor;
      const match = value.slice(start, end).match(/^\[color=(#[0-9a-f]{3,6})\]/i);
      if (match) this.hsv = this.hexToHsv(match[1]);
      this.updateColorUI();
    }

    pop.hidden = false;

    const hostRect = this.editorHost.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    let left = anchorRect.left - hostRect.left;
    left = Math.max(8, Math.min(left, hostRect.width - pop.offsetWidth - 8));
    pop.style.left = `${left}px`;
    pop.style.top = `${anchorRect.bottom - hostRect.top + 6}px`;

    anchor.classList.add(this.stateClasses.isActive);
    this.openedPopover = name;
    this.activeTrigger = anchor;
  };

  openUrlPopover = (mode, anchor) => {
    this.urlMode = mode;
    this.urlLabel.textContent = mode === 'image' ? 'URL изображения' : 'URL ссылки';
    this.urlInput.value = '';
    this.openPopover('url', anchor);
    if (this.openedPopover === 'url') this.urlInput.focus();
  };

  closePopovers = () => {
    Object.values(this.popovers).forEach((pop) => { pop.hidden = true; });
    this.activeTrigger?.classList.remove(this.stateClasses.isActive);
    this.openedPopover = null;
    this.activeTrigger = null;
  };

  /* ---------- Работа с текстом ---------- */

  wrapSelection = (before, after = '', placeholder = 'текст') => {
    if (!this.editor) return;
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const selected = this.editor.value.slice(start, end) || placeholder;
    this.editor.setRangeText(before + selected + after, start, end, 'end');
    const contentStart = start + before.length;
    this.editor.focus();
    this.editor.setSelectionRange(contentStart, contentStart + selected.length);
  };

  insertPlain = (text) => {
    if (!this.editor) return;
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    this.editor.setRangeText(text, start, end, 'end');
    this.editor.focus();
  };

  insertList = (numbered) => {
    const tag = numbered ? '[list=1]' : '[list]';
    this.insertPlain(`${tag}\n[*]Пункт 1\n[*]Пункт 2\n[*]Пункт 3\n[/list]`);
  };

  clearFormatting = () => {
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const selected = this.editor.value.slice(start, end);
    if (!selected) return;
    const cleaned = selected.replace(/\[\/?(b|i|u|s|quote|code|spoiler|list|img|url|color|size)[^\]]*\]|\[\*\]/gi, '');
    this.editor.setRangeText(cleaned, start, end, 'select');
    this.editor.focus();
  };

  /* ---------- Публикация ---------- */

  stripBBCode(text) {
    return text
      .replace(/\[\/?[a-z]+(?:=[^\]]*)?\]|\[\*\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  getNextId() {
    const ids = [...(this.feedList?.querySelectorAll('[data-post-id]') || [])]
      .map((card) => Number(card.dataset.postId) || 0);
    return (ids.length ? Math.max(...ids) : 100) + 1;
  }

  formatDate(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
  }

  buildCard({ id, title, topic, content }) {
    const now = new Date();
    const excerpt = this.stripBBCode(content).slice(0, 180) || 'Тема создана без текста.';
    const safeTitle = this.escapeHtml(title);
    const safeTopic = this.escapeHtml(topic);
    const safeExcerpt = this.escapeHtml(excerpt);

    const card = document.createElement('article');
    card.className = 'post-card';
    card.dataset.postId = String(id);
    card.dataset.authorId = '0';
    card.dataset.following = 'false';
    card.dataset.topic = topic;
    card.innerHTML = `
      <div class="post-card__header">
        <div class="post-card__author">
          <a class="post-card__author-link" href="profile.html">
            <img class="post-card__avatar" src="assets/images/avatar-default.png" alt="Ваш аватар" width="22" height="22" />
            <span class="post-card__username">Вы</span>
          </a>
          <span class="post-card__topic">${safeTopic}</span>
        </div>
        <div class="post-card__meta">
          <time class="post-card__date" datetime="${now.toISOString()}">${this.formatDate(now)}</time>
        </div>
      </div>
      <div class="post-card__body">
        <h2 class="post-card__title">
          <a class="post-card__title-link" href="post.html?id=${id}">${safeTitle}</a>
        </h2>
        <p class="post-card__excerpt">${safeExcerpt}</p>
      </div>
      <div class="post-card__footer">
        <div class="post-card__actions">
          <button class="post-card__action" type="button" data-action="like" aria-pressed="false" aria-label="Нравится">
            <svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M9.92 21.08L13.45 21.07C15.95 21.07 17.21 21.07 18.2 20.42C19.2 19.78 19.7 18.63 20.73 16.34L20.93 15.92C22.06 13.38 22.63 12.11 22.03 11.19C21.45 10.29 20.06 10.29 17.27 10.29H16.47C15.23 10.29 14.62 10.29 14.32 9.94C14.02 9.61 14.1 8.92 14.28 7.54C14.42 6.37 14.4 5.07 13.87 4.17C13.4 3.38 12.45 3.07 11.57 2.97C10.81 2.87 10.43 2.83 10.1 3.11C9.77 3.39 9.74 3.91 9.69 4.92C9.66 5.46 9.59 6.04 9.43 6.57C9.23 7.3 8.8 8.19 8.45 8.87C8.25 9.19 8.09 9.53 7.97 9.89C7.91 10.13 7.91 10.39 7.91 10.93V19.08C7.91 20.02 7.91 20.49 8.21 20.78C8.5 21.08 8.97 21.08 9.91 21.08M5.12 20.42V10.89C5.12 10.75 5.11 10.65 5.1 10.59C5.08 10.51 5.03 10.43 4.97 10.37C4.91 10.31 4.83 10.26 4.75 10.24L4.45 10.23C3.85 10.23 3.55 10.23 3.3 10.29C2.96 10.38 2.64 10.56 2.39 10.81C2.14 11.06 1.96 11.38 1.87 11.72C1.81 11.97 1.81 12.27 1.81 12.88V18.43C1.81 19.03 1.81 19.33 1.87 19.58C1.96 19.92 2.14 20.24 2.39 20.49C2.64 20.74 2.96 20.92 3.3 21.01C3.68 21.08 4.07 21.1 4.46 21.08C4.61 21.08 4.68 21.08 4.75 21.06C4.83 21.04 4.91 20.99 4.97 20.93C5.03 20.87 5.08 20.79 5.1 20.71C5.12 20.64 5.12 20.57 5.12 20.41" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="post-card__action-count" data-likes-count>0</span>
          </button>
          <button class="post-card__action" type="button" data-action="comment" aria-label="Открыть комментарии">
            <svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14 19C17.771 19 19.657 19 20.828 17.828C21.999 16.656 22 14.771 22 11C22 7.229 22 5.343 20.828 4.172C19.656 3.001 17.771 3 14 3H10C6.229 3 4.343 3 3.172 4.172C2.001 5.344 2 7.229 2 11C2 14.771 2 16.657 3.172 17.828C3.825 18.482 4.7 18.771 6 18.898" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M14 19C12.764 19 11.402 19.5 10.159 20.145C8.161 21.182 7.162 21.701 6.67 21.37C6.178 21.039 6.271 20.015 6.458 17.966L6.5 17.5" stroke-width="1.5" stroke="currentColor" stroke-linecap="round"/>
            </svg>
            <span class="post-card__action-count" data-comments-count>0</span>
          </button>
          <button class="post-card__action" type="button" data-action="repost" aria-pressed="false" aria-label="Поделиться">
            <svg class="post-card__action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M8 18.5H12.5C15.787 18.5 17.431 18.5 18.538 17.592C18.74 17.425 18.925 17.24 19.092 17.038C20 15.93 20 14.288 20 11M16 5.5H11.5C8.213 5.5 6.569 5.5 5.462 6.408C5.26 6.574 5.074 6.76 4.908 6.962C4 8.07 4 9.712 4 13" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M13.5 2C13.5 2 17 4.578 17 5.5C17 6.422 13.5 9 13.5 9M10.5 15C10.5 15 7 17.578 7 18.5C7 19.422 10.5 22 10.5 22" stroke-width="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="post-card__action-count" data-reposts-count>0</span>
          </button>
        </div>
        <div class="post-card__stats">
          <span class="post-card__views" data-views-count>0 просмотров</span>
        </div>
      </div>`;
    return card;
  }

  insertPost({ title, topic, content }) {
    if (!this.feedList) return false;
    if (!title.trim()) return false;

    const id = this.getNextId();
    const card = this.buildCard({ id, title: title.trim(), topic: topic.trim(), content });
    this.feedList.prepend(card);

    document.dispatchEvent(new CustomEvent('feed:post-created', {
      detail: { id, topic: topic.trim() },
    }));

    if (!this.reduceMotion.matches) {
      card.animate(
        [
          { opacity: 0, transform: 'translateY(-8px)', boxShadow: '0 0 0 2px rgba(0, 186, 120, 0.55)' },
          { opacity: 1, transform: 'translateY(0)', boxShadow: '0 0 0 0 rgba(0, 186, 120, 0)' },
        ],
        { duration: 500, easing: 'ease-out' },
      );
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return true;
  }

  flashInvalid(field) {
    if (!field) return;
    field.focus();
    if (this.reduceMotion.matches) return;
    field.animate(
      [
        { boxShadow: '0 0 0 3px rgba(229, 57, 53, 0.4)' },
        { boxShadow: '0 0 0 0 rgba(229, 57, 53, 0)' },
      ],
      { duration: 600, easing: 'ease-out' },
    );
  }

  onPublishClick = (event) => {
    event.stopPropagation();
    const title = this.titleInput?.value ?? '';
    const topic = this.crumbSection?.textContent.trim() || 'Свои темы';
    const content = this.editor?.value ?? '';

    if (!title.trim()) {
      this.flashInvalid(this.titleInput);
      return;
    }
    if (this.insertPost({ title, topic, content })) {
      if (this.titleInput) this.titleInput.value = '';
      if (this.editor) this.editor.value = '';
      this.close();
    }
  };

  onOldFormSubmit = (event) => {
    event.preventDefault();
    const data = new FormData(this.oldForm);
    const title = String(data.get('title') ?? '');
    const selected = String(data.get('topic') ?? '');
    const topic = selected === '__custom__'
      ? String(data.get('customTopic') ?? '').trim()
      : selected;
    const content = String(data.get('content') ?? '');

    if (!topic) {
      this.flashInvalid(this.topicSelect);
      return;
    }
    if (!title.trim()) {
      this.flashInvalid(this.oldForm.querySelector('[name="title"]'));
      return;
    }
    if (this.insertPost({ title, topic, content })) {
      this.oldForm.reset();
      if (this.customField) this.customField.hidden = true;
      if (this.oldModal) this.oldModal.hidden = true;
      document.documentElement.classList.remove('is-lock');
      document.body.style.overflow = '';
    }
  };

  onTopicSelectChange = () => {
    if (!this.customField || !this.topicSelect) return;
    this.customField.hidden = this.topicSelect.value !== '__custom__';
    if (!this.customField.hidden) {
      this.customField.querySelector('input')?.focus();
    }
  };

  /* ---------- События редактора ---------- */

  onToolbarClick = (event) => {
    const btn = event.target.closest('[data-format]');
    if (!btn || !this.toolbar.contains(btn)) return;

    const format = btn.dataset.format;

    if (format === 'color') return this.openPopover('color', btn);
    if (format === 'size') return this.openPopover('size', btn);
    if (format === 'emoji') return this.openPopover('emoji', btn);
    if (format === 'image') return this.openUrlPopover('image', btn);
    if (format === 'link') return this.openUrlPopover('link', btn);

    const actions = {
      'bold': () => this.wrapSelection('[b]', '[/b]', 'жирный текст'),
      'italic': () => this.wrapSelection('[i]', '[/i]', 'курсив'),
      'strikethrough': () => this.wrapSelection('[s]', '[/s]', 'зачёркнутый'),
      'strike': () => this.wrapSelection('[s]', '[/s]', 'зачёркнутый'),
      'underline': () => this.wrapSelection('[u]', '[/u]', 'подчёркнутый'),
      'bullet-list': () => this.insertList(false),
      'numbered-list': () => this.insertList(true),
      'quote': () => this.wrapSelection('[quote]', '[/quote]', 'цитата'),
      'code': () => this.wrapSelection('[code]', '[/code]', 'код'),
      'spoiler': () => this.wrapSelection('[spoiler]', '[/spoiler]', 'скрытый текст'),
      'clear-format': this.clearFormatting,
      'undo': () => { this.editor.focus(); document.execCommand('undo'); },
      'redo': () => { this.editor.focus(); document.execCommand('redo'); },
    };

    actions[format]?.();
  };

  onEditorKeydown = (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const shortcuts = {
      b: () => this.wrapSelection('[b]', '[/b]', 'жирный текст'),
      i: () => this.wrapSelection('[i]', '[/i]', 'курсив'),
      u: () => this.wrapSelection('[u]', '[/u]', 'подчёркнутый'),
      s: () => this.wrapSelection('[s]', '[/s]', 'зачёркнутый'),
    };
    const action = shortcuts[event.key.toLowerCase()];
    if (action) {
      event.preventDefault();
      action();
    }
  };

  /* ---------- События ---------- */

  bindEvents() {
    document.addEventListener('click', (event) => {
      const openTrigger = event.target.closest('[data-open-modal="create-post"]');
      if (openTrigger) {
        event.preventDefault();
        this.open('picker');
        return;
      }

      if (!this.modal || this.modal.hidden) return;

      if (
        this.openedPopover &&
        !event.target.closest('.editor-popover') &&
        !event.target.closest('[data-format]')
      ) {
        this.closePopovers();
      }

      if (event.target.closest('[data-close-create-post]')) {
        this.close();
        return;
      }

      const sectionBtn = event.target.closest('[data-select-section]');
      if (sectionBtn) {
        this.selectSection(sectionBtn.dataset.selectSection);
        return;
      }

      if (event.target.closest('[data-back-to-picker]')) {
        this.closePreview();
        this.setStep('picker');
      }
    });

    this.searchInput?.addEventListener('input', (event) => {
      this.filterSections(event.target.value);
    });

    this.toolbar?.addEventListener('click', this.onToolbarClick);
    this.editor?.addEventListener('keydown', this.onEditorKeydown);

    this.previewTrigger?.addEventListener('click', (event) => {
      event.preventDefault();
      this.isPreview ? this.closePreview() : this.openPreview();
    });

    this.publishButton?.addEventListener('click', this.onPublishClick);
    this.oldForm?.addEventListener('submit', this.onOldFormSubmit);
    this.topicSelect?.addEventListener('change', this.onTopicSelectChange);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.modal || this.modal.hidden) return;
      if (this.openedPopover) {
        this.closePopovers();
        return;
      }
      if (this.isPreview) {
        this.closePreview();
        return;
      }
      this.close();
    });
  }
}

/* Автозапуск: работает даже без импорта в main.js.
   Повторный new CreatePostModal() вернёт тот же инстанс — без дублей слушателей. */
const boot = () => new CreatePostModal();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export default CreatePostModal;
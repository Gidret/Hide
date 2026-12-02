import { apiFetch, requireAuthOrPrompt } from '../../api.js';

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

    /* ---------- Форма и настройки ---------- */
    this.articleForm = this.modal.querySelector('[data-article-form]');
    this.tagsInput = this.modal.querySelector('#article-tags-input');
    this.rulesBtn = this.modal.querySelector('.article-composer__rules-btn');
    this.rulesTextEl = this.modal.querySelector('.article-composer__rules-text');
    this.defaultRulesHtml = this.rulesTextEl ? this.rulesTextEl.innerHTML : '';
    this.rulesExpanded = false;
    this.categoriesMap = new Map();
    this.selectedCategory = null;
    this.isSubmitting = false;

    this.scheduleToggle = this.modal.querySelector('[data-schedule-toggle]');
    this.scheduleInputsWrap = this.modal.querySelector('.article-composer__schedule-inputs');
    const schedInputs = this.scheduleInputsWrap?.querySelectorAll('input') || [];
    this.scheduleDateInput = schedInputs[0] || null;
    this.scheduleTimeInput = schedInputs[1] || null;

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

    this.ensureErrorBanner();
    this.syncScheduleInputs();
    this.loadCategories();
    this.bindEvents();
  }

  normalizeKey(str) {
    return String(str || '').trim().toLowerCase().replace(/ё/g, 'е');
  }

  ensureErrorBanner() {
    const actions = this.modal.querySelector('.article-composer__actions');
    if (!actions) return;
    this.errorEl = document.createElement('p');
    this.errorEl.className = 'article-composer__error';
    this.errorEl.setAttribute('role', 'alert');
    this.errorEl.hidden = true;
    this.errorEl.style.cssText = 'margin: 0; color: #ff6b6b; font-size: 13px; font-weight: 500;';
    actions.before(this.errorEl);
  }

  setFormError(msg) {
    if (!this.errorEl) return;
    if (!msg) {
      this.errorEl.textContent = '';
      this.errorEl.hidden = true;
      return;
    }
    this.errorEl.textContent = msg;
    this.errorEl.hidden = false;
  }

  async loadCategories() {
    const hydrate = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach((cat) => {
        this.categoriesMap.set(this.normalizeKey(cat.name), cat);
        this.categoriesMap.set(this.normalizeKey(cat.slug), cat);
      });
    };

    if (Array.isArray(window.__hideCategories) && window.__hideCategories.length) {
      hydrate(window.__hideCategories);
      return;
    }

    try {
      const data = await apiFetch('/api/categories');
      hydrate(data?.categories || []);
    } catch { /* ignore */ }
  }

  syncScheduleInputs() {
    if (!this.scheduleToggle) return;
    const enabled = this.scheduleToggle.checked;
    if (this.scheduleDateInput) this.scheduleDateInput.disabled = !enabled;
    if (this.scheduleTimeInput) this.scheduleTimeInput.disabled = !enabled;
    if (this.scheduleInputsWrap) {
      this.scheduleInputsWrap.style.opacity = enabled ? '1' : '0.5';
    }
  }

  initDefaultSchedule() {
    if (!this.scheduleDateInput || !this.scheduleTimeInput) return;
    const pad = (n) => String(n).padStart(2, '0');
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    this.scheduleDateInput.value = `${pad(tomorrow.getDate())}-${pad(tomorrow.getMonth() + 1)}-${tomorrow.getFullYear()}`;
    this.scheduleTimeInput.value = `${pad(tomorrow.getHours())} : ${pad(tomorrow.getMinutes())}`;
  }

  /* ---------- Шаги модалки ---------- */

  open(step = 'picker') {
    if (!requireAuthOrPrompt('post')) return;
    if (this.oldModal) this.oldModal.hidden = true;
    this.setFormError('');
    this.initDefaultSchedule();
    this.syncScheduleInputs();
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
    this.selectedCategory = this.categoriesMap.get(this.normalizeKey(sectionName)) || { name: sectionName, slug: sectionName };
    this.rulesExpanded = false;
    if (this.rulesBtn) this.rulesBtn.textContent = 'Правила раздела';
    if (this.rulesTextEl && this.defaultRulesHtml) {
      this.rulesTextEl.innerHTML = this.defaultRulesHtml;
      this.rulesSection = this.modal.querySelector('[data-rules-section]');
    }
    if (this.rulesSection) this.rulesSection.textContent = sectionName;
    this.setFormError('');
    this.closePreview();
    this.setStep('composer');
  }

  toggleRules = () => {
    if (!this.rulesTextEl) return;
    this.rulesExpanded = !this.rulesExpanded;
    if (this.rulesExpanded) {
      const sectionName = this.crumbSection?.textContent.trim() || 'раздела';
      const customRules = this.selectedCategory?.rules_text;
      this.rulesTextEl.textContent = customRules
        || `В разделе «${sectionName}» запрещены спам, оскорбления, флуд и публикация вредоносных материалов. Оформляйте заголовок информативно.`;
      if (this.rulesBtn) this.rulesBtn.textContent = 'Скрыть правила';
    } else {
      if (this.defaultRulesHtml) {
        this.rulesTextEl.innerHTML = this.defaultRulesHtml;
        this.rulesSection = this.modal.querySelector('[data-rules-section]');
        if (this.rulesSection && this.crumbSection) {
          this.rulesSection.textContent = this.crumbSection.textContent;
        }
      }
      if (this.rulesBtn) this.rulesBtn.textContent = 'Правила раздела';
    }
  };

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

  parseScheduleISO() {
    if (!this.scheduleToggle?.checked) return null;
    const rawDate = (this.scheduleDateInput?.value || '').trim();
    const rawTime = (this.scheduleTimeInput?.value || '').replace(/\s+/g, '');

    const dm = rawDate.match(/^(\d{2})[-.](\d{2})[-.](\d{4})$/) || rawDate.match(/^(\d{4})[-.](\d{2})[-.](\d{2})$/);
    const tm = rawTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!dm || !tm) {
      throw new Error('Укажите дату в формате ДД-ММ-ГГГГ и время ЧЧ:ММ');
    }

    let day; let month; let year;
    if (dm[1].length === 4) {
      year = Number(dm[1]); month = Number(dm[2]); day = Number(dm[3]);
    } else {
      day = Number(dm[1]); month = Number(dm[2]); year = Number(dm[3]);
    }
    const hour = Number(tm[1]);
    const minute = Number(tm[2]);
    const date = new Date(year, month - 1, day, hour, minute, 0, 0);
    if (Number.isNaN(date.getTime()) || date.getMonth() !== month - 1 || date.getDate() !== day) {
      throw new Error('Некорректная дата или время отложенной публикации');
    }
    if (date.getTime() <= Date.now() + 30000) {
      throw new Error('Время отложенной публикации должно быть в будущем');
    }
    return date.toISOString();
  }

  collectPayload() {
    const title = (this.titleInput?.value || '').trim();
    const content = (this.editor?.value || '').trim();
    const category = this.selectedCategory?.slug
      || this.selectedCategory?.name
      || this.crumbSection?.textContent.trim()
      || 'thematic-questions';

    const rawTags = this.tagsInput?.value || '';
    const tags = [...new Set(
      rawTags.split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    )].slice(0, 10);

    const checkboxes = [...(this.modal.querySelectorAll('.article-composer__settings input[type="checkbox"]') || [])];
    const getSetting = (attr, idx, fallback) => {
      const el = this.modal.querySelector(`.article-composer__settings input[data-setting="${attr}"]`) || checkboxes[idx];
      return el ? Boolean(el.checked) : fallback;
    };

    const scheduledAt = this.parseScheduleISO();

    return {
      category,
      title,
      content,
      tags,
      scheduled_at: scheduledAt,
      notify_subscribers: !getSetting('no-notify', 0, false),
      hide_contacts: getSetting('hide-contacts', 1, false),
      allow_personal_request: getSetting('allow-personal', 2, true),
      subscribe_thread: getSetting('subscribe', 3, true),
    };
  }

  onArticleSubmit = async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    if (this.isSubmitting) return;

    if (!requireAuthOrPrompt('post')) {
      this.close();
      return;
    }

    this.setFormError('');
    const title = (this.titleInput?.value || '').trim();
    const content = (this.editor?.value || '').trim();

    if (!title) {
      this.flashInvalid(this.titleInput);
      this.setFormError('Введите заголовок темы');
      return;
    }
    if (!content) {
      this.flashInvalid(this.editor);
      this.setFormError('Напишите текст статьи');
      return;
    }

    let payload;
    try {
      payload = this.collectPayload();
    } catch (err) {
      this.setFormError(err.message);
      return;
    }

    this.isSubmitting = true;
    const prevLabel = this.publishButton?.textContent;
    if (this.publishButton) {
      this.publishButton.disabled = true;
      this.publishButton.textContent = 'Публикация...';
    }

    try {
      const res = await apiFetch('/api/threads', {
        method: 'POST',
        body: payload,
      });

      if (this.titleInput) this.titleInput.value = '';
      if (this.editor) this.editor.value = '';
      if (this.tagsInput) this.tagsInput.value = '';
      if (this.scheduleToggle) {
        this.scheduleToggle.checked = false;
        this.syncScheduleInputs();
      }
      this.close();

      document.dispatchEvent(new CustomEvent('feed:post-created', {
        detail: { thread: res.thread },
      }));
      document.dispatchEvent(new CustomEvent('feed:refresh-meta'));
    } catch (err) {
      if (err.status === 401) {
        this.close();
        requireAuthOrPrompt('post');
      } else {
        this.setFormError(err.message || 'Не удалось создать тему');
      }
    } finally {
      this.isSubmitting = false;
      if (this.publishButton) {
        this.publishButton.disabled = false;
        if (prevLabel) this.publishButton.textContent = prevLabel;
      }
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

    this.rulesBtn?.addEventListener('click', this.toggleRules);
    this.scheduleToggle?.addEventListener('change', () => this.syncScheduleInputs());

    document.addEventListener('categories:loaded', () => this.loadCategories());

    this.articleForm?.addEventListener('submit', this.onArticleSubmit);
    this.publishButton?.addEventListener('click', (event) => {
      // Если кнопка type="submit" внутри articleForm — submit сам сработает;
      // вызываем напрямую только если кнопка вне формы или type="button".
      if (this.publishButton.type !== 'submit' || !this.articleForm) {
        this.onArticleSubmit(event);
      }
    });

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

export default CreatePostModal;
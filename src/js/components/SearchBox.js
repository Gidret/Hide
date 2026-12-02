class SearchBox {
  static instance = null;

  selectors = {
    input: '[data-feed-search]',
  };

  stateClasses = {
    isTyping: 'is-typing',
  };

  phrases = [
    'Найти статью...',
    'Гайд по Counter-Strike 2...',
    'Торговля скинами...',
    'Dota 2: патч 7.38...',
  ];

  caret = '▏';
  typeSpeed = 65;
  deleteSpeed = 28;
  blinkSpeed = 380;
  blinksBeforeDelete = 5;
  gapDelay = 450;

  constructor() {
    if (SearchBox.instance) return SearchBox.instance;
    SearchBox.instance = this;

    this.input = document.querySelector(this.selectors.input);
    if (!this.input) return;

    this.form = this.input.closest('form');
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.phraseIndex = 0;
    this.charIndex = 0;
    this.blinks = 0;
    this.phase = 'typing';
    this.timer = null;
    this.debounceTimer = null;
    this.isAnimating = false;

    const urlQuery = new URLSearchParams(window.location.search).get('q');
    if (urlQuery) {
      this.input.value = urlQuery;
    }

    this.bindEvents();
    this.syncTyping();
  }

  canAnimate() {
    return !this.reduceMotion.matches
      && !document.hidden
      && document.activeElement !== this.input
      && this.input.value.length === 0;
  }

  syncTyping = () => {
    if (this.canAnimate()) this.startTyping();
    else this.stopTyping();
  };

  startTyping() {
    if (this.isAnimating) return;
    this.isAnimating = true;
    this.input.classList.add(this.stateClasses.isTyping);
    this.tick();
  }

  stopTyping() {
    this.isAnimating = false;
    clearTimeout(this.timer);
    this.input.classList.remove(this.stateClasses.isTyping);
    this.input.placeholder = this.phrases[0];
    this.phraseIndex = 0;
    this.charIndex = 0;
    this.blinks = 0;
    this.phase = 'typing';
  }

  tick = () => {
    if (!this.isAnimating) return;
    if (!this.canAnimate()) {
      this.stopTyping();
      return;
    }

    const phrase = this.phrases[this.phraseIndex];
    let delay = this.typeSpeed;

    switch (this.phase) {
      case 'typing':
        this.charIndex += 1;
        delay = this.typeSpeed + Math.random() * 45;
        if (this.charIndex >= phrase.length) {
          this.phase = 'holding';
          this.blinks = 0;
          delay = this.blinkSpeed;
        }
        break;
      case 'holding':
        this.blinks += 1;
        delay = this.blinkSpeed;
        if (this.blinks >= this.blinksBeforeDelete) {
          this.phase = 'deleting';
          delay = this.deleteSpeed;
        }
        break;
      case 'deleting':
        this.charIndex -= 1;
        delay = this.deleteSpeed;
        if (this.charIndex <= 0) {
          this.charIndex = 0;
          this.phase = 'gap';
          this.phraseIndex = (this.phraseIndex + 1) % this.phrases.length;
          delay = this.gapDelay;
        }
        break;
      case 'gap':
        this.phase = 'typing';
        delay = this.typeSpeed;
        break;
    }

    const showCaret = this.phase === 'holding'
      ? this.blinks % 2 === 0
      : this.phase !== 'gap';

    this.input.placeholder = phrase.slice(0, this.charIndex) + (showCaret ? this.caret : '');
    this.timer = setTimeout(this.tick, delay);
  };

  emitSearch(immediate = false) {
    clearTimeout(this.debounceTimer);
    const dispatch = () => {
      const query = this.input.value.trim();
      document.dispatchEvent(new CustomEvent('feed:search', { detail: { query } }));
    };
    if (immediate) dispatch();
    else this.debounceTimer = setTimeout(dispatch, 260);
  }

  onInput = () => {
    this.syncTyping();
    this.emitSearch(false);
  };

  onFocus = () => this.stopTyping();
  onBlur = () => this.syncTyping();

  onKeydown = (event) => {
    if (event.key !== 'Escape') return;
    if (this.input.value) {
      event.stopPropagation();
      this.input.value = '';
      this.syncTyping();
      this.emitSearch(true);
    } else {
      this.input.blur();
    }
  };

  onSubmit = (event) => {
    event.preventDefault();
    this.emitSearch(true);
    this.input.blur();
  };

  bindEvents() {
    this.input.addEventListener('input', this.onInput);
    this.input.addEventListener('focus', this.onFocus);
    this.input.addEventListener('blur', this.onBlur);
    this.input.addEventListener('keydown', this.onKeydown);
    this.form?.addEventListener('submit', this.onSubmit);
    document.addEventListener('visibilitychange', this.syncTyping);
    this.reduceMotion.addEventListener?.('change', this.syncTyping);
  }
}

export default SearchBox;

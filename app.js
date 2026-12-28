'use strict';

(() => {
  const STORAGE_KEY = 'tw_breakfast_pos_buttons_v1';
  // Duration (ms) to display the full-screen GIF for one playthrough before fading out.
  // Adjust this value if your animated GIF has a different single-loop duration.
  const GIF_PLAY_DURATION_MS = 2400;
  const MIN_PRICE = 1;
  const MAX_PRICE = 9999;
  const MAX_BUTTONS_PER_CATEGORY = 24;
  const VALID_CATEGORIES = Object.freeze(['food', 'drink']);

  const DEFAULT_BUTTONS = Object.freeze({
    food: Object.freeze([30, 35, 50, 55]),
    drink: Object.freeze([20, 25]),
  });

  const CATEGORY_LABELS = Object.freeze({
    food: '餐點',
    drink: '飲料',
  });

  /** Application state */
  const state = {
    buttons: {
      food: [...DEFAULT_BUTTONS.food],
      drink: [...DEFAULT_BUTTONS.drink],
    },
    totalCount: 0,
    totalPrice: 0,
    selectedCategory: 'food',
    activeView: 'calculator',
  };

  /** Cached DOM references */
  const dom = {
    liveAnnouncer: document.getElementById('live-announcer'),
    calculatorView: document.getElementById('calculator-view'),
    editView: document.getElementById('edit-view'),
    editViewHeading: document.getElementById('edit-view-heading'),
    brandIconBtn: document.getElementById('brand-icon-btn'),
    brandIconImg: document.getElementById('brand-icon-img'),
    gifOverlay: document.getElementById('gif-overlay'),
    gifOverlayImg: document.getElementById('gif-overlay-img'),
    openEditBtn: document.getElementById('open-edit-btn'),
    closeEditBtn: document.getElementById('close-edit-btn'),
    totalCountEl: document.getElementById('total-count'),
    totalPriceEl: document.getElementById('total-price'),
    foodButtonsEl: document.getElementById('food-buttons'),
    drinkButtonsEl: document.getElementById('drink-buttons'),
    clearBtn: document.getElementById('clear-btn'),
    addForm: document.getElementById('add-button-form'),
    selectFoodBtn: document.getElementById('select-food-btn'),
    selectDrinkBtn: document.getElementById('select-drink-btn'),
    newPriceInput: document.getElementById('new-price-input'),
    formFeedback: document.getElementById('form-feedback'),
    editFoodList: document.getElementById('edit-food-list'),
    editDrinkList: document.getElementById('edit-drink-list'),
    resetDefaultsBtn: document.getElementById('reset-defaults-btn'),
    resetConfirmBox: document.getElementById('reset-confirm-box'),
    resetConfirmYes: document.getElementById('reset-confirm-yes'),
    resetConfirmCancel: document.getElementById('reset-confirm-cancel'),
  };

  let announcerTimerId = null;
  let ingotVariantIndex = 0;
  let gifOverlayAutoCloseId = null;
  let gifOverlayCloseFallbackId = null;
  let gifOverlayOpen = false;
  let gifOverlayClosing = false;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const REDUCED_MOTION_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MAX_CONCURRENT_BURSTS_PER_BTN = 6;
  const INGOT_VARIANTS = Object.freeze([
    'ingot-pop-v0',
    'ingot-pop-v1',
    'ingot-pop-v2',
  ]);
  const SPARKLE_RAYS = Object.freeze(['sparkle-r1', 'sparkle-r2', 'sparkle-r3']);
  const SPARKLE_STARS = Object.freeze([
    Object.freeze({ cls: 'sparkle-s1', small: true }),
    Object.freeze({ cls: 'sparkle-s2', small: false }),
    Object.freeze({ cls: 'sparkle-s3', small: true }),
  ]);
  let cachedIngotSvgTemplate = null;
  let cachedStarSvgTemplate = null;

  /**
   * Formats integer currency/counts for Traditional Chinese readability.
   * @param {number} value
   * @returns {string}
   */
  function formatNumber(value) {
    return value.toLocaleString('zh-TW');
  }

  /**
   * Validates and sanitizes an array of button prices from untrusted input
   * (such as localStorage JSON).
   * @param {unknown} rawList
   * @param {readonly number[]} fallback
   * @returns {number[]}
   */
  function sanitizePriceList(rawList, fallback) {
    if (!Array.isArray(rawList)) {
      return [...fallback];
    }

    const seen = new Set();
    const cleaned = [];

    for (const item of rawList) {
      if (
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= MIN_PRICE &&
        item <= MAX_PRICE &&
        !seen.has(item)
      ) {
        seen.add(item);
        cleaned.push(item);
        if (cleaned.length >= MAX_BUTTONS_PER_CATEGORY) {
          break;
        }
      }
    }

    cleaned.sort((a, b) => a - b);
    return cleaned;
  }

  /**
   * Loads persisted button configuration from localStorage with strict schema validation.
   * @returns {{food: number[], drink: number[]}}
   */
  function loadButtonConfig() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {
          food: [...DEFAULT_BUTTONS.food],
          drink: [...DEFAULT_BUTTONS.drink],
        };
      }

      const parsed = JSON.parse(raw);
      if (
        parsed === null ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        return {
          food: [...DEFAULT_BUTTONS.food],
          drink: [...DEFAULT_BUTTONS.drink],
        };
      }

      const hasFood = Object.prototype.hasOwnProperty.call(parsed, 'food');
      const hasDrink = Object.prototype.hasOwnProperty.call(parsed, 'drink');

      return {
        food: hasFood
          ? sanitizePriceList(parsed.food, DEFAULT_BUTTONS.food)
          : [...DEFAULT_BUTTONS.food],
        drink: hasDrink
          ? sanitizePriceList(parsed.drink, DEFAULT_BUTTONS.drink)
          : [...DEFAULT_BUTTONS.drink],
      };
    } catch {
      return {
        food: [...DEFAULT_BUTTONS.food],
        drink: [...DEFAULT_BUTTONS.drink],
      };
    }
  }

  /**
   * Saves the button configuration to localStorage.
   * Non-sensitive menu configuration only.
   */
  function saveButtonConfig() {
    try {
      const payload = JSON.stringify({
        version: 1,
        food: state.buttons.food,
        drink: state.buttons.drink,
      });
      window.localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // Storage may be unavailable in restricted private browsing modes; keep in-memory state.
    }
  }

  /**
   * Announces a status message via the pre-mounted ARIA live region without moving focus.
   * @param {string} message
   */
  function announce(message) {
    if (!dom.liveAnnouncer) {
      return;
    }
    if (announcerTimerId !== null) {
      window.clearTimeout(announcerTimerId);
    }
    dom.liveAnnouncer.textContent = '';
    announcerTimerId = window.setTimeout(() => {
      dom.liveAnnouncer.textContent = message;
      announcerTimerId = null;
    }, 30);
  }

  /**
   * Triggers a brief visual bump animation on summary values when reduced motion is not enabled.
   * @param {HTMLElement} el
   */
  function pulseSummaryElement(el) {
    el.classList.remove('is-bumped');
    // Force reflow so rapid consecutive taps re-trigger the animation cleanly.
    void el.offsetWidth;
    el.classList.add('is-bumped');
  }

  /**
   * Returns a lightweight clone of the warm glowing golden ingot (小元寶) SVG.
   * Built via safe DOM APIs without <defs> IDs so concurrent bursts remain valid.
   * @returns {Node}
   */
  function cloneGoldenIngotSvg() {
    if (!cachedIngotSvgTemplate) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 56 38');
      svg.setAttribute('class', 'ingot-svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');

      // Plump golden dome center
      const crown = document.createElementNS(SVG_NS, 'path');
      crown.setAttribute('d', 'M16 17C17.5 8 38.5 8 40 17Z');
      crown.setAttribute('fill', '#fce078');
      crown.setAttribute('stroke', '#bd8822');
      crown.setAttribute('stroke-width', '1.8');
      crown.setAttribute('stroke-linejoin', 'round');

      // Soft curved golden boat body
      const body = document.createElementNS(SVG_NS, 'path');
      body.setAttribute(
        'd',
        'M4.5 14C6.5 11.5 11 13.5 16 15.8C20 17.5 23.5 18.2 28 18.2C32.5 18.2 36 17.5 40 15.8C45 13.5 49.5 11.5 51.5 14C50 26.2 42 33 28 33C14 33 6 26.2 4.5 14Z'
      );
      body.setAttribute('fill', '#f4c652');
      body.setAttribute('stroke', '#bd8822');
      body.setAttribute('stroke-width', '1.8');
      body.setAttribute('stroke-linejoin', 'round');

      // Subtle warm golden shading along bottom curve
      const shade = document.createElementNS(SVG_NS, 'path');
      shade.setAttribute(
        'd',
        'M11 24.2C16 28.8 21.8 31 28 31C34.2 31 40 28.8 45 24.2C39.6 27.1 34 28.3 28 28.3C22 28.3 16.4 27.1 11 24.2Z'
      );
      shade.setAttribute('fill', '#dfa32c');

      // Delicate crown sheen
      const gleam = document.createElementNS(SVG_NS, 'path');
      gleam.setAttribute('d', 'M22 13C24.4 11.4 28.2 11 31.6 11.8');
      gleam.setAttribute('fill', 'none');
      gleam.setAttribute('stroke', '#fffbeb');
      gleam.setAttribute('stroke-width', '1.9');
      gleam.setAttribute('stroke-linecap', 'round');

      svg.appendChild(crown);
      svg.appendChild(body);
      svg.appendChild(shade);
      svg.appendChild(gleam);
      cachedIngotSvgTemplate = svg;
    }

    return cachedIngotSvgTemplate.cloneNode(true);
  }

  /**
   * Returns a lightweight clone of a crisp 4-point golden sparkle SVG.
   * @returns {Node}
   */
  function cloneSparkleStarSvg() {
    if (!cachedStarSvgTemplate) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('class', 'sparkle-svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');

      const star = document.createElementNS(SVG_NS, 'path');
      star.setAttribute(
        'd',
        'M8 0.8L9.9 6.1L15.2 8L9.9 9.9L8 15.2L6.1 9.9L0.8 8L6.1 6.1Z'
      );
      star.setAttribute('fill', '#e5b94c');

      svg.appendChild(star);
      cachedStarSvgTemplate = svg;
    }

    return cachedStarSvgTemplate.cloneNode(true);
  }

  /**
   * Spawns a single glowing golden ingot (小元寶) with delicate radiating rays
   * and 4-point golden stars without blocking rapid consecutive taps.
   * @param {HTMLButtonElement} btn
   */
  function spawnGoldenIngotBurst(btn) {
    if (REDUCED_MOTION_QUERY.matches) {
      return;
    }

    const activeBursts = btn.querySelectorAll('.ingot-burst');
    if (activeBursts.length >= MAX_CONCURRENT_BURSTS_PER_BTN) {
      activeBursts[0].remove();
    }

    const variantClass = INGOT_VARIANTS[ingotVariantIndex % INGOT_VARIANTS.length];
    ingotVariantIndex += 1;

    const burst = document.createElement('span');
    burst.className = 'ingot-burst';
    burst.setAttribute('aria-hidden', 'true');

    // 3 delicate golden burst rays radiating upward (\ | /)
    for (const rayClass of SPARKLE_RAYS) {
      const ray = document.createElement('span');
      ray.className = `sparkle-ray ${rayClass}`;
      burst.appendChild(ray);
    }

    // 3 crisp 4-point golden stars
    for (const starSpec of SPARKLE_STARS) {
      const star = document.createElement('span');
      star.className = starSpec.small
        ? `sparkle-star sparkle-star-sm ${starSpec.cls}`
        : `sparkle-star ${starSpec.cls}`;
      star.appendChild(cloneSparkleStarSvg());
      burst.appendChild(star);
    }

    // Single main golden ingot (小元寶)
    const ingot = document.createElement('span');
    ingot.className = `ingot-main ${variantClass}`;
    ingot.appendChild(cloneGoldenIngotSvg());
    burst.appendChild(ingot);

    btn.appendChild(burst);
    window.setTimeout(() => {
      burst.remove();
    }, 780);
  }

  /**
   * Triggers a brief tactile pressed state on a tapped button.
   * @param {HTMLButtonElement} btn
   */
  function flashTapFeedback(btn) {
    btn.classList.add('is-tapped');
    window.setTimeout(() => {
      btn.classList.remove('is-tapped');
    }, 120);
  }

  /** Updates the top two-value summary display. */
  function renderSummary(shouldPulse) {
    dom.totalCountEl.textContent = formatNumber(state.totalCount);
    dom.totalPriceEl.textContent = `$${formatNumber(state.totalPrice)}`;
    if (shouldPulse) {
      pulseSummaryElement(dom.totalCountEl);
      pulseSummaryElement(dom.totalPriceEl);
    }
  }

  /**
   * Builds a safe calculator price button using native DOM APIs only.
   * @param {'food' | 'drink'} category
   * @param {number} price
   * @returns {HTMLButtonElement}
   */
  function createPriceButton(category, price) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `price-btn price-btn-${category}`;
    btn.dataset.category = category;
    btn.dataset.price = String(price);

    const currencySpan = document.createElement('span');
    currencySpan.className = 'price-currency';
    currencySpan.textContent = '$';

    const amountSpan = document.createElement('span');
    amountSpan.className = 'price-amount';
    amountSpan.textContent = String(price);

    const srCategory = document.createElement('span');
    srCategory.className = 'sr-only';
    srCategory.textContent = `，${CATEGORY_LABELS[category]}`;

    btn.appendChild(currencySpan);
    btn.appendChild(amountSpan);
    btn.appendChild(srCategory);

    btn.addEventListener('click', () => {
      state.totalCount += 1;
      state.totalPrice += price;
      flashTapFeedback(btn);
      spawnGoldenIngotBurst(btn);
      renderSummary(true);
      announce(
        `已加入${CATEGORY_LABELS[category]} ${price} 元，目前總數 ${state.totalCount}，總價 ${state.totalPrice} 元`
      );
    });

    return btn;
  }

  /** Renders both Food and Drink button grids on the main calculator view. */
  function renderCalculatorButtons() {
    renderCategoryGrid(dom.foodButtonsEl, 'food', state.buttons.food);
    renderCategoryGrid(dom.drinkButtonsEl, 'drink', state.buttons.drink);
  }

  /**
   * Renders a single category grid in the calculator view.
   * @param {HTMLElement} container
   * @param {'food' | 'drink'} category
   * @param {number[]} prices
   */
  function renderCategoryGrid(container, category, prices) {
    const fragment = document.createDocumentFragment();

    if (prices.length === 0) {
      const note = document.createElement('p');
      note.className = 'empty-category-note';
      note.textContent = `尚未設定${CATEGORY_LABELS[category]}按鈕，請按右上角「編輯」新增`;
      fragment.appendChild(note);
    } else {
      for (const price of prices) {
        fragment.appendChild(createPriceButton(category, price));
      }
    }

    container.replaceChildren(fragment);
  }

  /**
   * Shows inline status or validation feedback in the Edit View.
   * @param {string} message
   * @param {'error' | 'success' | 'clear'} type
   */
  function setFormFeedback(message, type) {
    dom.formFeedback.className = 'form-feedback';
    dom.formFeedback.removeAttribute('role');
    dom.formFeedback.textContent = '';

    if (type === 'clear' || !message) {
      return;
    }

    if (type === 'error') {
      dom.formFeedback.classList.add('is-error');
      dom.formFeedback.setAttribute('role', 'alert');
    } else if (type === 'success') {
      dom.formFeedback.classList.add('is-success');
      dom.formFeedback.setAttribute('role', 'status');
    }

    dom.formFeedback.textContent = message;
  }

  /**
   * Renders the editable list for one category in the Edit View.
   * @param {HTMLElement} listEl
   * @param {'food' | 'drink'} category
   * @param {number[]} prices
   */
  function renderEditCategoryList(listEl, category, prices) {
    const fragment = document.createDocumentFragment();

    if (prices.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'edit-empty-item';
      emptyLi.textContent = '目前沒有按鈕';
      fragment.appendChild(emptyLi);
      listEl.replaceChildren(fragment);
      return;
    }

    prices.forEach((price, index) => {
      const li = document.createElement('li');
      li.className = 'edit-item';

      const priceBadge = document.createElement('span');
      priceBadge.className = `edit-item-price edit-item-price-${category}`;
      priceBadge.textContent = `$${price}`;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'delete-btn';
      deleteBtn.setAttribute(
        'aria-label',
        `刪除 ${CATEGORY_LABELS[category]} $${price}`
      );
      deleteBtn.textContent = '刪除';

      deleteBtn.addEventListener('click', () => {
        handleDeleteButton(category, price, index);
      });

      li.appendChild(priceBadge);
      li.appendChild(deleteBtn);
      fragment.appendChild(li);
    });

    listEl.replaceChildren(fragment);
  }

  /** Renders both editable button lists in the Edit View. */
  function renderEditLists() {
    renderEditCategoryList(dom.editFoodList, 'food', state.buttons.food);
    renderEditCategoryList(dom.editDrinkList, 'drink', state.buttons.drink);
  }

  /**
   * Deletes an existing price button and keeps focus on a logical control.
   * @param {'food' | 'drink'} category
   * @param {number} price
   * @param {number} deletedIndex
   */
  function handleDeleteButton(category, price, deletedIndex) {
    if (!VALID_CATEGORIES.includes(category)) {
      return;
    }
    state.buttons[category] = state.buttons[category].filter(
      (item) => item !== price
    );
    saveButtonConfig();
    renderCalculatorButtons();
    renderEditLists();

    const msg = `已刪除${CATEGORY_LABELS[category]} $${price}`;
    setFormFeedback(msg, 'success');
    announce(msg);

    const listEl = category === 'food' ? dom.editFoodList : dom.editDrinkList;
    const remainingDeleteBtns = listEl.querySelectorAll('.delete-btn');
    if (remainingDeleteBtns.length > 0) {
      const nextIndex = Math.min(deletedIndex, remainingDeleteBtns.length - 1);
      remainingDeleteBtns[nextIndex].focus();
    } else {
      dom.newPriceInput.focus();
    }
  }

  /**
   * Updates the selected category in the Edit View add-button form.
   * @param {'food' | 'drink'} category
   */
  function setSelectedCategory(category) {
    if (!VALID_CATEGORIES.includes(category)) {
      return;
    }
    state.selectedCategory = category;

    const isFood = category === 'food';
    dom.selectFoodBtn.classList.toggle('is-selected', isFood);
    dom.selectFoodBtn.setAttribute('aria-pressed', String(isFood));

    dom.selectDrinkBtn.classList.toggle('is-selected', !isFood);
    dom.selectDrinkBtn.setAttribute('aria-pressed', String(!isFood));
  }

  /**
   * Handles adding a new price button with strict integer allow-list validation.
   * @param {SubmitEvent} event
   */
  function handleAddButtonSubmit(event) {
    event.preventDefault();

    const rawValue = dom.newPriceInput.value.trim();
    if (rawValue === '') {
      setFormFeedback('請先輸入金額（例如 40）', 'error');
      dom.newPriceInput.focus();
      return;
    }

    if (!/^[0-9]{1,4}$/.test(rawValue)) {
      setFormFeedback(`請輸入 ${MIN_PRICE} 到 ${MAX_PRICE} 的正整數`, 'error');
      dom.newPriceInput.focus();
      return;
    }

    const price = Number.parseInt(rawValue, 10);
    if (!Number.isInteger(price) || price < MIN_PRICE || price > MAX_PRICE) {
      setFormFeedback(`金額須介於 ${MIN_PRICE} 到 ${MAX_PRICE} 元之間`, 'error');
      dom.newPriceInput.focus();
      return;
    }

    const category = state.selectedCategory;
    const list = state.buttons[category];

    if (list.includes(price)) {
      setFormFeedback(
        `${CATEGORY_LABELS[category]}已經有 $${price} 按鈕了`,
        'error'
      );
      dom.newPriceInput.focus();
      return;
    }

    if (list.length >= MAX_BUTTONS_PER_CATEGORY) {
      setFormFeedback(
        `${CATEGORY_LABELS[category]}最多可設定 ${MAX_BUTTONS_PER_CATEGORY} 個按鈕`,
        'error'
      );
      return;
    }

    list.push(price);
    list.sort((a, b) => a - b);
    saveButtonConfig();
    renderCalculatorButtons();
    renderEditLists();

    dom.newPriceInput.value = '';
    const msg = `已新增${CATEGORY_LABELS[category]} $${price}`;
    setFormFeedback(msg, 'success');
    announce(msg);
    dom.newPriceInput.focus();
  }

  /**
   * Clears active focus and any accidental text selection (fixes iPhone Safari blue focus box).
   */
  function blurAndClearSelection() {
    const active = document.activeElement;
    if (
      active &&
      active !== document.body &&
      typeof active.blur === 'function'
    ) {
      active.blur();
    }
    const selection = window.getSelection && window.getSelection();
    if (selection && typeof selection.removeAllRanges === 'function') {
      selection.removeAllRanges();
    }
  }

  /**
   * Locks or unlocks background views while the full-screen overlay is visible
   * or fading out so taps cannot fall through to underlying controls.
   * @param {boolean} isInert
   */
  function setBackgroundInert(isInert) {
    if (dom.calculatorView) {
      dom.calculatorView.inert = isInert;
    }
    if (dom.editView) {
      dom.editView.inert = isInert;
    }
  }

  /**
   * Builds a replay-friendly URL for the brand GIF/image so animated GIFs
   * restart cleanly from frame 1 when opened in full screen on HTTP/HTTPS.
   * @returns {string}
   */
  function getBrandMediaReplaySrc() {
    const baseSrc =
      (dom.brandIconImg && dom.brandIconImg.getAttribute('src')) ||
      'brand-icon.gif';
    if (
      window.location.protocol === 'http:' ||
      window.location.protocol === 'https:'
    ) {
      const separator = baseSrc.includes('?') ? '&' : '?';
      return `${baseSrc}${separator}play=${Date.now()}`;
    }
    return baseSrc;
  }

  /** Clears any active timers for the full-screen GIF overlay. */
  function clearGifOverlayTimers() {
    if (gifOverlayAutoCloseId !== null) {
      window.clearTimeout(gifOverlayAutoCloseId);
      gifOverlayAutoCloseId = null;
    }
    if (gifOverlayCloseFallbackId !== null) {
      window.clearTimeout(gifOverlayCloseFallbackId);
      gifOverlayCloseFallbackId = null;
    }
  }

  /**
   * Closes the full-screen GIF overlay with a smooth fade-out transition.
   * Keeps the overlay intercepting input until fade-out finishes, then hides it
   * completely without moving programmatic focus onto any element on the main page.
   */
  function closeGifOverlay() {
    if (!dom.gifOverlay || !gifOverlayOpen || gifOverlayClosing) {
      return;
    }
    clearGifOverlayTimers();
    gifOverlayClosing = true;
    blurAndClearSelection();
    // Force reflow so opacity transition starts cleanly even if tapped immediately after open.
    void dom.gifOverlay.offsetWidth;
    dom.gifOverlay.classList.add('is-closing');

    const onOverlayTransitionEnd = (event) => {
      if (event.target === dom.gifOverlay && event.propertyName === 'opacity') {
        finishClose();
      }
    };

    const finishClose = () => {
      if (!gifOverlayClosing) {
        return;
      }
      dom.gifOverlay.removeEventListener('transitionend', onOverlayTransitionEnd);
      clearGifOverlayTimers();
      gifOverlayClosing = false;
      gifOverlayOpen = false;
      dom.gifOverlay.classList.remove('is-open', 'is-closing');
      dom.gifOverlay.hidden = true;
      dom.gifOverlay.setAttribute('aria-hidden', 'true');
      setBackgroundInert(false);
      blurAndClearSelection();
      window.setTimeout(blurAndClearSelection, 0);
    };

    dom.gifOverlay.addEventListener('transitionend', onOverlayTransitionEnd);
    // Guaranteed fallback timer ensures the overlay can never get stuck on Safari.
    const fallbackMs = REDUCED_MOTION_QUERY.matches ? 220 : 380;
    gifOverlayCloseFallbackId = window.setTimeout(finishClose, fallbackMs);
  }

  /**
   * Opens the full-screen GIF overlay, restarts playback from frame 1,
   * and automatically transitions back after one play cycle.
   */
  function openGifOverlay() {
    if (!dom.gifOverlay || gifOverlayOpen) {
      return;
    }
    clearGifOverlayTimers();
    blurAndClearSelection();
    gifOverlayOpen = true;
    gifOverlayClosing = false;
    setBackgroundInert(true);

    // Force fresh playback from frame 1 for animated GIF assets.
    if (dom.gifOverlayImg) {
      dom.gifOverlayImg.removeAttribute('src');
      dom.gifOverlayImg.setAttribute('src', getBrandMediaReplaySrc());
    }

    dom.gifOverlay.hidden = false;
    dom.gifOverlay.classList.remove('is-closing');
    dom.gifOverlay.classList.add('is-open');
    dom.gifOverlay.setAttribute('aria-hidden', 'false');

    gifOverlayAutoCloseId = window.setTimeout(
      closeGifOverlay,
      GIF_PLAY_DURATION_MS
    );
  }

  /**
   * Handles pointer/touch/click dismissal on the splash overlay, preventing default
   * focus/selection and blocking tap fall-through onto underlying calculator buttons.
   * @param {Event} event
   */
  function handleGifOverlayDismiss(event) {
    event.preventDefault();
    event.stopPropagation();
    blurAndClearSelection();
    closeGifOverlay();
  }

  /** Resets the current order count and price to 0. */
  function handleClearTotals() {
    state.totalCount = 0;
    state.totalPrice = 0;
    flashTapFeedback(dom.clearBtn);
    renderSummary(true);
    announce('已清除，目前總數 0，總價 0 元');
  }

  /** Switches between Main Calculator View and Edit View with accessible focus transfer. */
  function openEditView() {
    state.activeView = 'edit';
    dom.calculatorView.hidden = true;
    dom.editView.hidden = false;
    setFormFeedback('', 'clear');
    hideResetConfirm();
    renderEditLists();
    dom.editViewHeading.focus();
  }

  function closeEditView() {
    state.activeView = 'calculator';
    dom.editView.hidden = true;
    dom.calculatorView.hidden = false;
    hideResetConfirm();
    renderCalculatorButtons();
    dom.openEditBtn.focus();
  }

  function showResetConfirm() {
    dom.resetDefaultsBtn.hidden = true;
    dom.resetConfirmBox.hidden = false;
    dom.resetConfirmCancel.focus();
  }

  function hideResetConfirm() {
    dom.resetConfirmBox.hidden = true;
    dom.resetDefaultsBtn.hidden = false;
  }

  function handleResetDefaults() {
    state.buttons.food = [...DEFAULT_BUTTONS.food];
    state.buttons.drink = [...DEFAULT_BUTTONS.drink];
    saveButtonConfig();
    renderCalculatorButtons();
    renderEditLists();
    hideResetConfirm();
    const msg = '已恢復預設的餐點與飲料價格按鈕';
    setFormFeedback(msg, 'success');
    announce(msg);
    dom.resetDefaultsBtn.focus();
  }

  /** Binds all static event listeners once at startup. */
  function bindEvents() {
    dom.clearBtn.addEventListener('click', handleClearTotals);
    dom.openEditBtn.addEventListener('click', openEditView);
    dom.closeEditBtn.addEventListener('click', closeEditView);

    if (dom.brandIconBtn) {
      dom.brandIconBtn.addEventListener('click', (event) => {
        event.preventDefault();
        blurAndClearSelection();
        openGifOverlay();
      });
    }

    if (dom.gifOverlay) {
      // Intercept pointerdown, touchend, and click so Safari never leaves a focus box
      // or lets a dismiss tap fall through to underlying calculator buttons.
      dom.gifOverlay.addEventListener('pointerdown', handleGifOverlayDismiss);
      dom.gifOverlay.addEventListener('touchend', handleGifOverlayDismiss, {
        passive: false,
      });
      dom.gifOverlay.addEventListener('click', handleGifOverlayDismiss);
    }

    dom.selectFoodBtn.addEventListener('click', () =>
      setSelectedCategory('food')
    );
    dom.selectDrinkBtn.addEventListener('click', () =>
      setSelectedCategory('drink')
    );

    // Strip non-digit characters on input so elderly users cannot accidentally type symbols
    dom.newPriceInput.addEventListener('input', () => {
      const cleaned = dom.newPriceInput.value.replace(/[^0-9]/g, '');
      if (dom.newPriceInput.value !== cleaned) {
        dom.newPriceInput.value = cleaned;
      }
      if (dom.formFeedback.classList.contains('is-error')) {
        setFormFeedback('', 'clear');
      }
    });

    dom.addForm.addEventListener('submit', handleAddButtonSubmit);

    dom.resetDefaultsBtn.addEventListener('click', showResetConfirm);
    dom.resetConfirmCancel.addEventListener('click', () => {
      hideResetConfirm();
      dom.resetDefaultsBtn.focus();
    });
    dom.resetConfirmYes.addEventListener('click', handleResetDefaults);

    window.addEventListener('pageshow', (event) => {
      if (event.persisted && gifOverlayOpen) {
        clearGifOverlayTimers();
        gifOverlayClosing = false;
        gifOverlayOpen = false;
        dom.gifOverlay.classList.remove('is-open', 'is-closing');
        dom.gifOverlay.hidden = true;
        dom.gifOverlay.setAttribute('aria-hidden', 'true');
        setBackgroundInert(false);
        blurAndClearSelection();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (gifOverlayOpen) {
        event.preventDefault();
        event.stopPropagation();
        blurAndClearSelection();
        closeGifOverlay();
        return;
      }
      if (state.activeView === 'edit') {
        if (!dom.resetConfirmBox.hidden) {
          hideResetConfirm();
          dom.resetDefaultsBtn.focus();
        } else {
          closeEditView();
        }
      }
    });
  }

  /** Initializes application state and initial render. */
  function init() {
    state.buttons = loadButtonConfig();
    setSelectedCategory('food');
    renderSummary(false);
    renderCalculatorButtons();
    bindEvents();
    openGifOverlay();
  }

  init();
})();

'use strict';

// =========================
// Configuration & Presets
// =========================
const MAX_RANGE = 999;
const MAX_COUNT = 50;

const PRESETS = {
    viking: { mainTotal: 48, mainCount: 6, bonusTotal: 5, bonusCount: 1 },
    eurojackpot: { mainTotal: 50, mainCount: 5, bonusTotal: 12, bonusCount: 2 },
    lotto649: { mainTotal: 49, mainCount: 6, bonusTotal: 5, bonusCount: 0 }
};

const SETTINGS = {
    MAIN_TOTAL: 48,
    MAIN_COUNT: 6,
    BONUS_TOTAL: 5,
    BONUS_COUNT: 1,
    ODD_COUNT: 3,
    EVEN_COUNT: 3,
    FLASH_TIMEOUT_MS: 3200,
    MAX_ATTEMPTS: 5000
};

let activePreset = 'viking';
let elements = {};

function cacheDOM() {
    elements = {
        form: document.getElementById('numbersForm'),
        numbersBalls: document.getElementById('numbersBalls'),
        bonusWrap: document.getElementById('bonusWrap'),
        bonusBalls: document.getElementById('bonusBalls'),
        generateButton: document.getElementById('generateButton'),
        resetButton: document.getElementById('resetButton'),
        toggleSettingsButton: document.getElementById('toggleSettingsButton'),
        settingsPanel: document.getElementById('settingsPanel'),
        noConsecutiveCheckbox: document.getElementById('noConsecutiveNumbersCheckbox'),
        oddEvenCheckbox: document.getElementById('enforceOddEvenCheckbox'),
        mainCountInput: document.getElementById('mainCountInput'),
        mainTotalInput: document.getElementById('mainTotalInput'),
        bonusCountInput: document.getElementById('bonusCountInput'),
        bonusTotalInput: document.getElementById('bonusTotalInput'),
        flashContainer: document.getElementById('flashContainer'),
        settingsSummary: document.getElementById('settingsSummary'),
        presetButtons: document.querySelectorAll('.preset-button[data-preset]')
    };
}

// =========================
// Utilities
// =========================
const isEven = (n) => n % 2 === 0;
const isOdd = (n) => !isEven(n);
const generateRandom = (max) => Math.floor(Math.random() * max) + 1;
const countMatching = (arr, fn) => arr.filter(fn).length;

function isConsecutive(num, set) {
    return set.includes(num - 1) || set.includes(num + 1);
}

function showFlash(msg, type = 'info', timeout = SETTINGS.FLASH_TIMEOUT_MS) {
    if (!elements.flashContainer) return;

    const div = document.createElement('div');
    div.className = `flash ${type}`;
    div.textContent = msg;
    elements.flashContainer.appendChild(div);

    setTimeout(() => {
        div.classList.add('removing');
        setTimeout(() => div.remove(), 260);
    }, timeout);
}

function updateSummary() {
    const parts = [
        `${SETTINGS.MAIN_COUNT} from 1–${SETTINGS.MAIN_TOTAL}`,
        SETTINGS.BONUS_COUNT > 0
            ? `${SETTINGS.BONUS_COUNT} bonus from 1–${SETTINGS.BONUS_TOTAL}`
            : null
    ].filter(Boolean);

    elements.settingsSummary.textContent = parts.join(' · ');
}

function updatePresetHighlight() {
    elements.presetButtons.forEach((btn) => {
        const isActive = btn.dataset.preset === activePreset;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });
}

function applyPreset(presetKey) {
    const preset = PRESETS[presetKey];
    if (!preset) return;

    activePreset = presetKey;
    elements.mainTotalInput.value = String(preset.mainTotal);
    elements.mainCountInput.value = String(preset.mainCount);
    elements.bonusTotalInput.value = String(preset.bonusTotal);
    elements.bonusCountInput.value = String(preset.bonusCount);

    updatePresetHighlight();
    generate();
}

function resetFormToDefaults() {
    elements.oddEvenCheckbox.checked = true;
    elements.noConsecutiveCheckbox.checked = true;
    applyPreset('viking');
    showFlash('Settings reset to defaults');
}

// =========================
// Core Logic
// =========================
function isValidMainNumber(num, selected) {
    if (selected.includes(num)) return false;

    if (elements.oddEvenCheckbox.checked) {
        if (isEven(num) && countMatching(selected, isEven) >= SETTINGS.EVEN_COUNT) return false;
        if (isOdd(num) && countMatching(selected, isOdd) >= SETTINGS.ODD_COUNT) return false;
    }

    if (elements.noConsecutiveCheckbox.checked && isConsecutive(num, selected)) {
        return false;
    }

    return true;
}

function generateMainNumbers() {
    if (SETTINGS.MAIN_COUNT === SETTINGS.MAIN_TOTAL) {
        showFlash('All available numbers selected — constraints skipped.');
        return Array.from({ length: SETTINGS.MAIN_TOTAL }, (_, i) => i + 1);
    }

    const result = [];
    let attempts = 0;

    while (result.length < SETTINGS.MAIN_COUNT && attempts < SETTINGS.MAX_ATTEMPTS) {
        const num = generateRandom(SETTINGS.MAIN_TOTAL);
        if (isValidMainNumber(num, result)) result.push(num);
        attempts++;
    }

    if (result.length < SETTINGS.MAIN_COUNT) {
        showFlash("Couldn't generate enough valid numbers — try relaxing rules.", 'warning');
    }

    return result.sort((a, b) => a - b);
}

function generateBonusNumbers() {
    if (SETTINGS.BONUS_COUNT <= 0) return [];

    if (SETTINGS.BONUS_COUNT === SETTINGS.BONUS_TOTAL) {
        return Array.from({ length: SETTINGS.BONUS_TOTAL }, (_, i) => i + 1);
    }

    const result = [];
    while (result.length < SETTINGS.BONUS_COUNT) {
        const num = generateRandom(SETTINGS.BONUS_TOTAL);
        if (!result.includes(num)) result.push(num);
    }

    return result.sort((a, b) => a - b);
}

// =========================
// Input Validation
// =========================
function parseAndValidateInput(inputEl, defaultValue, min = 1, max = MAX_RANGE, label = 'value') {
    let value = parseInt(inputEl.value, 10);

    if (Number.isNaN(value) || value < min) {
        value = defaultValue;
        inputEl.value = String(defaultValue);
        showFlash(`Invalid ${label} — set to ${defaultValue}.`, 'warning');
    } else if (value > max) {
        value = max;
        inputEl.value = String(max);
        showFlash(`Too many ${label} — limited to ${max}.`, 'warning');
    } else {
        inputEl.value = String(value);
    }

    return value;
}

function sanitizeInputs() {
    elements.flashContainer.textContent = '';

    SETTINGS.MAIN_TOTAL = parseAndValidateInput(elements.mainTotalInput, 48, 1, MAX_RANGE, 'main range');
    SETTINGS.MAIN_COUNT = parseAndValidateInput(
        elements.mainCountInput,
        Math.min(6, SETTINGS.MAIN_TOTAL),
        1,
        Math.min(MAX_COUNT, SETTINGS.MAIN_TOTAL),
        'main numbers'
    );
    SETTINGS.BONUS_TOTAL = parseAndValidateInput(elements.bonusTotalInput, 5, 1, MAX_RANGE, 'bonus range');
    SETTINGS.BONUS_COUNT = parseAndValidateInput(
        elements.bonusCountInput,
        1,
        0,
        Math.min(MAX_COUNT, SETTINGS.BONUS_TOTAL),
        'bonus numbers'
    );

    SETTINGS.ODD_COUNT = Math.floor(SETTINGS.MAIN_COUNT / 2);
    SETTINGS.EVEN_COUNT = SETTINGS.MAIN_COUNT - SETTINGS.ODD_COUNT;

    const maxAvoidable = Math.floor((SETTINGS.MAIN_TOTAL + 1) / 2);
    if (elements.noConsecutiveCheckbox.checked && SETTINGS.MAIN_COUNT > maxAvoidable) {
        elements.noConsecutiveCheckbox.checked = false;
        showFlash('Too many numbers to avoid consecutives — allowing consecutives.');
    }
}

// =========================
// Rendering
// =========================
function renderBalls(container, numbers, isBonus) {
    container.textContent = '';
    numbers.forEach((num, idx) => {
        const ball = document.createElement('span');
        ball.className = isBonus ? 'ball ball--bonus' : 'ball';
        ball.style.animationDelay = `${idx * 35}ms`;
        ball.textContent = String(num);
        container.appendChild(ball);
    });
}

function updateDisplay(main, bonus) {
    renderBalls(elements.numbersBalls, main, false);

    if (bonus.length > 0) {
        elements.bonusWrap.hidden = false;
        renderBalls(elements.bonusBalls, bonus, true);
    } else {
        elements.bonusWrap.hidden = true;
        elements.bonusBalls.textContent = '';
    }

    updateSummary();
}

function generate() {
    sanitizeInputs();
    const main = generateMainNumbers();
    const bonus = generateBonusNumbers();
    updateDisplay(main, bonus);
}

// =========================
// Init
// =========================
document.addEventListener('DOMContentLoaded', () => {
    cacheDOM();

    elements.form.addEventListener('submit', (e) => {
        e.preventDefault();
        generate();
    });

    elements.generateButton.addEventListener('click', generate);
    elements.resetButton.addEventListener('click', resetFormToDefaults);

    elements.toggleSettingsButton.addEventListener('click', () => {
        const isOpen = !elements.settingsPanel.hidden;
        elements.settingsPanel.hidden = isOpen;
        elements.toggleSettingsButton.setAttribute('aria-expanded', String(!isOpen));
        elements.toggleSettingsButton.textContent = isOpen
            ? 'Custom rules & ranges'
            : 'Hide custom rules';
    });

    elements.presetButtons.forEach((btn) => {
        btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    [
        elements.mainTotalInput,
        elements.mainCountInput,
        elements.bonusTotalInput,
        elements.bonusCountInput
    ].forEach((input) => {
        input.addEventListener('input', () => {
            activePreset = null;
            updatePresetHighlight();
        });
        input.addEventListener('focus', () => {
            requestAnimationFrame(() => input.select());
        });
    });

    updatePresetHighlight();
    generate();
});

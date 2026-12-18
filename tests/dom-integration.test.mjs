import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoDir = path.resolve(import.meta.dirname, "..");
const html = fs.readFileSync(path.join(repoDir, "index.html"), "utf8");
const coreJs = fs.readFileSync(path.join(repoDir, "game-core.js"), "utf8");
const effectsJs = fs.readFileSync(path.join(repoDir, "effects.js"), "utf8");
const indexJs = fs.readFileSync(path.join(repoDir, "index.js"), "utf8");

function bootApp({ storageData = { rpsCountdown: "false" }, randomSeq = [0] } = {}) {
  const storageMap = new Map(Object.entries(storageData));
  let randIdx = 0;
  let nextTimerId = 1;
  const timers = new Map();

  function fakeSetTimeout(fn, delay) {
    const id = nextTimerId++;
    timers.set(id, { fn, delay });
    return id;
  }

  function fakeClearTimeout(id) {
    timers.delete(id);
  }

  function stepTimers(count = 1) {
    for (let i = 0; i < count; i++) {
      const first = timers.entries().next();
      if (first.done) break;
      const [id, entry] = first.value;
      timers.delete(id);
      entry.fn();
    }
  }

  function makeEl(id, classes = []) {
    const listeners = {};
    const classSet = new Set(classes);
    const attrs = { id };
    return {
      id,
      innerText: "",
      textContent: "",
      value: "",
      checked: false,
      disabled: false,
      dataset: {},
      style: {},
      classList: {
        add: (...cls) => cls.forEach((c) => classSet.add(c)),
        remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
        toggle: (c, force) => {
          if (force === undefined) {
            if (classSet.has(c)) classSet.delete(c);
            else classSet.add(c);
          } else if (force) classSet.add(c);
          else classSet.delete(c);
        },
        contains: (c) => classSet.has(c),
      },
      getAttribute(attr) {
        return attr in attrs ? attrs[attr] : null;
      },
      setAttribute(attr, val) {
        attrs[attr] = String(val);
      },
      addEventListener(evt, fn) {
        listeners[evt] = listeners[evt] || [];
        listeners[evt].push(fn);
      },
      click() {
        for (const fn of listeners["click"] || []) {
          fn({ target: this, currentTarget: this });
        }
      },
      dispatch(evt, extra = {}) {
        for (const fn of listeners[evt] || []) {
          fn({ target: this, currentTarget: this, preventDefault: () => {}, ...extra });
        }
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      appendChild: () => {},
    };
  }

  const modePills = ["classic", "bo3", "bo5", "bo10", "challenge"].map((mode) => {
    const el = makeEl(`mode-${mode}`, mode === "classic" ? ["mode-pill", "active"] : ["mode-pill"]);
    el.setAttribute("data-mode", mode);
    return el;
  });

  const avatarOptions = ["⚡", "🦊", "🐉", "👾", "🛡️", "👑"].map((av) => {
    const el = makeEl(`av-${av}`, ["avatar-option"]);
    el.setAttribute("data-avatar", av);
    return el;
  });

  const elements = {
    rock: makeEl("rock", ["choice"]),
    paper: makeEl("paper", ["choice"]),
    scissors: makeEl("scissors", ["choice"]),
    choices: makeEl("choices", ["choices"]),
    "game-container": makeEl("game-container", ["game-container"]),
    msg: makeEl("msg"),
    "user-score": makeEl("user-score"),
    "computer-score": makeEl("computer-score"),
    round: makeEl("round"),
    "best-score": makeEl("best-score"),
    "reset-btn": makeEl("reset-btn"),
    "new-match-btn": makeEl("new-match-btn", ["primary-btn", "hidden"]),
    "theme-select": makeEl("theme-select"),
    "fullscreen-btn": makeEl("fullscreen-btn"),
    "sound-toggle": makeEl("sound-toggle"),
    "countdown-toggle": makeEl("countdown-toggle"),
    "mode-hint": makeEl("mode-hint"),
    "ai-select": makeEl("ai-select"),
    "arena-countdown": makeEl("arena-countdown"),
    "player-arena-slot": makeEl("player-arena-slot"),
    "ai-arena-slot": makeEl("ai-arena-slot"),
    "player-pick-emoji": makeEl("player-pick-emoji"),
    "player-pick-label": makeEl("player-pick-label"),
    "ai-pick-emoji": makeEl("ai-pick-emoji"),
    "ai-pick-label": makeEl("ai-pick-label"),
    "confetti-canvas": makeEl("confetti-canvas"),
    "current-streak": makeEl("current-streak"),
    "toast-banner": makeEl("toast-banner", ["toast-banner", "hidden"]),
    "profile-btn": makeEl("profile-btn"),
    "profile-avatar": makeEl("profile-avatar"),
    "profile-name": makeEl("profile-name"),
    "stats-btn": makeEl("stats-btn"),
    "settings-btn": makeEl("settings-btn"),
    "stats-modal": makeEl("stats-modal", ["modal-backdrop", "hidden"]),
    "settings-modal": makeEl("settings-modal", ["modal-backdrop", "hidden"]),
    "stat-total": makeEl("stat-total"),
    "stat-wins": makeEl("stat-wins"),
    "stat-losses": makeEl("stat-losses"),
    "stat-draws": makeEl("stat-draws"),
    "stat-winrate": makeEl("stat-winrate"),
    "stat-streak": makeEl("stat-streak"),
    "stat-best-streak": makeEl("stat-best-streak"),
    "daily-title": makeEl("daily-title"),
    "daily-desc": makeEl("daily-desc"),
    "daily-status-badge": makeEl("daily-status-badge"),
    "daily-progress-fill": makeEl("daily-progress-fill"),
    "achievements-grid": makeEl("achievements-grid"),
    "history-list": makeEl("history-list"),
    "profile-name-input": makeEl("profile-name-input"),
    "setting-sound": makeEl("setting-sound"),
    "setting-countdown": makeEl("setting-countdown"),
    "setting-shortcuts": makeEl("setting-shortcuts"),
    "clear-stats-btn": makeEl("clear-stats-btn"),
  };

  const docListeners = {};
  const document = {
    documentElement: makeEl("html"),
    body: makeEl("body"),
    fullscreenElement: null,
    exitFullscreen: async () => {
      document.fullscreenElement = null;
    },
    querySelectorAll(sel) {
      if (sel === ".choice") return [elements.rock, elements.paper, elements.scissors];
      if (sel === ".mode-pill") return modePills;
      if (sel === ".avatar-option") return avatarOptions;
      if (sel === "[data-close-modal]") return [];
      return [];
    },
    querySelector(sel) {
      if (sel === ".choices") return elements.choices;
      if (sel === ".game-container") return elements["game-container"];
      if (sel.startsWith("#")) {
        const id = sel.slice(1);
        return elements[id] || null;
      }
      return null;
    },
    getElementById(id) {
      return elements[id] || null;
    },
    createElement: (tag) => makeEl(tag),
    addEventListener(evt, fn) {
      docListeners[evt] = docListeners[evt] || [];
      docListeners[evt].push(fn);
    },
    dispatch(evt, extra = {}) {
      for (const fn of docListeners[evt] || []) {
        fn({ target: document.body, preventDefault: () => {}, ...extra });
      }
    },
  };

  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };

  const mathProxy = Object.create(Math);
  mathProxy.random = () => {
    const val = randomSeq[randIdx % randomSeq.length];
    randIdx++;
    return val;
  };

  const windowObj = {
    localStorage,
    document,
    Math: mathProxy,
    addEventListener: () => {},
  };

  const context = vm.createContext({
    window: windowObj,
    globalThis: windowObj,
    document,
    localStorage,
    Math: mathProxy,
    console,
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
  });

  vm.runInContext(coreJs, context);
  vm.runInContext(effectsJs, context);
  vm.runInContext(indexJs, context);

  return {
    elements,
    modePills,
    avatarOptions,
    document,
    storageMap,
    stepTimers,
    pendingTimerCount: () => timers.size,
    setRandom(seq) {
      randomSeq = Array.isArray(seq) ? seq : [seq];
      randIdx = 0;
    },
  };
}

test("HTML loads game-core.js before index.js and keeps all baseline IDs", () => {
  const coreIdx = html.indexOf("game-core.js");
  const mainIdx = html.indexOf("index.js");
  assert.ok(coreIdx > -1 && mainIdx > coreIdx);
  for (const id of ["round", "rock", "paper", "scissors", "user-score", "computer-score", "best-score", "msg", "reset-btn"]) {
    assert.ok(html.includes(`id="${id}"`), `Missing id="${id}"`);
  }
});

test("DOM integration verifies all 9 outcomes, scoring, and reset", () => {
  const cases = [
    ["rock", 0.0, 0, 0, /Draw/],
    ["rock", 0.4, 0, 1, /Lose/],
    ["rock", 0.8, 1, 0, /Win/],
    ["paper", 0.0, 1, 0, /Win/],
    ["paper", 0.4, 0, 0, /Draw/],
    ["paper", 0.8, 0, 1, /Lose/],
    ["scissors", 0.0, 0, 1, /Lose/],
    ["scissors", 0.4, 1, 0, /Win/],
    ["scissors", 0.8, 0, 0, /Draw/],
  ];

  for (const [move, rand, expUser, expComp, msgRegex] of cases) {
    const app = bootApp({ randomSeq: [rand] });
    app.elements[move].click();
    assert.equal(app.elements.round.innerText, 1);
    assert.equal(Number(app.elements["user-score"].innerText || 0), expUser);
    assert.equal(Number(app.elements["computer-score"].innerText || 0), expComp);
    assert.match(app.elements.msg.innerText, msgRegex);
  }
});

test("DOM integration handles corrupted rpsBestScore gracefully and preserves valid score on reset", () => {
  const badApp = bootApp({ storageData: { rpsBestScore: "corrupt", rpsCountdown: "false" }, randomSeq: [0.8] });
  assert.equal(badApp.elements["best-score"].innerText, 0);
  badApp.elements.rock.click();
  assert.equal(badApp.elements["best-score"].innerText, 1);
  assert.equal(badApp.storageMap.get("rpsBestScore"), "1");

  badApp.elements["reset-btn"].click();
  assert.equal(badApp.elements["user-score"].innerText, 0);
  assert.equal(badApp.elements["computer-score"].innerText, 0);
  assert.equal(badApp.elements.round.innerText, 0);
  assert.equal(badApp.elements.msg.innerText, "Choose your move!");
  assert.equal(badApp.elements["best-score"].innerText, 1);
});

test("Stage 2 theme selector persists theme and keyboard shortcuts trigger play", () => {
  const app = bootApp({ storageData: { rpsTheme: "synthwave", rpsCountdown: "false" }, randomSeq: [0.8] });
  assert.equal(app.document.documentElement.getAttribute("data-theme"), "synthwave");
  assert.equal(app.elements["theme-select"].value, "synthwave");

  app.elements["theme-select"].value = "emerald";
  app.elements["theme-select"].dispatch("change");
  assert.equal(app.document.documentElement.getAttribute("data-theme"), "emerald");
  assert.equal(app.storageMap.get("rpsTheme"), "emerald");

  app.document.dispatch("keydown", { key: "r", target: { tagName: "BODY" } });
  assert.equal(app.elements.round.innerText, 1);
  assert.equal(app.elements["user-score"].innerText, 1);
});

test("Stage 3 Best of 3 mode locks after 2 wins and unlocks on Play Again", () => {
  const app = bootApp({ randomSeq: [0.8] }); // computer picks scissors
  const bo3Btn = app.modePills.find((p) => p.getAttribute("data-mode") === "bo3");
  bo3Btn.click();
  assert.equal(app.elements["mode-hint"].innerText, "First to 2 Wins");

  app.elements.rock.click(); // 1-0
  assert.equal(app.elements.choices.classList.contains("choices-locked"), false);
  app.elements.rock.click(); // 2-0 -> match ends
  assert.equal(app.elements["user-score"].innerText, 2);
  assert.equal(app.elements.choices.classList.contains("choices-locked"), true);
  assert.equal(app.elements["new-match-btn"].classList.contains("hidden"), false);
  assert.match(app.elements.msg.innerText, /Match Victory/);

  // Extra click while locked must NOT increment score or round
  app.elements.rock.click();
  assert.equal(app.elements.round.innerText, 2);
  assert.equal(app.elements["user-score"].innerText, 2);

  // Play Again resets match and unlocks choices
  app.elements["new-match-btn"].click();
  assert.equal(app.elements.round.innerText, 0);
  assert.equal(app.elements["user-score"].innerText, 0);
  assert.equal(app.elements.choices.classList.contains("choices-locked"), false);
  assert.equal(app.elements["new-match-btn"].classList.contains("hidden"), true);
});

test("Stage 3 Challenge mode tracks lives and Hard AI counters repeated player moves", () => {
  const app = bootApp({ randomSeq: [0.05] }); // rng < 0.8 triggers Hard AI counter
  const challengeBtn = app.modePills.find((p) => p.getAttribute("data-mode") === "challenge");
  challengeBtn.click();
  assert.match(app.elements["mode-hint"].innerText, /Lives: 3\/3/);

  app.elements["ai-select"].value = "hard";
  app.elements["ai-select"].dispatch("change");

  app.elements.rock.click(); // round 1: history empty -> random 0.05 -> rock (draw)
  assert.equal(app.elements.round.innerText, 1);

  app.elements.rock.click(); // round 2: Hard AI counters rock with paper -> player loses
  assert.equal(app.elements["computer-score"].innerText, 1);
  assert.match(app.elements["mode-hint"].innerText, /Lives: 2\/3/);
});

test("Stage 4 countdown runs 3-2-1, blocks rapid duplicate clicks, and cancels on reset", () => {
  const app = bootApp({ storageData: {}, randomSeq: [0.8] }); // countdown defaults to ON
  app.elements.rock.click();
  assert.equal(app.elements["arena-countdown"].innerText, "3");
  assert.equal(app.elements.round.innerText, ""); // not resolved yet

  // Rapid clicks during countdown must NOT trigger a second round
  app.elements.paper.click();
  app.elements.scissors.click();
  assert.equal(app.elements["player-pick-label"].innerText, "Rock");

  app.stepTimers(1); // 2
  assert.equal(app.elements["arena-countdown"].innerText, "2");
  app.stepTimers(1); // 1
  assert.equal(app.elements["arena-countdown"].innerText, "1");
  app.stepTimers(1); // resolve!
  assert.equal(app.elements.round.innerText, 1);
  assert.equal(app.elements["user-score"].innerText, 1);
  assert.equal(app.elements["arena-countdown"].innerText, "VS");

  // Reset mid-countdown cancels pending round cleanly
  app.elements.paper.click();
  assert.equal(app.elements["arena-countdown"].innerText, "3");
  app.elements["reset-btn"].click();
  app.stepTimers(5);
  assert.equal(app.elements.round.innerText, 0);
  assert.equal(app.elements["user-score"].innerText, 0);
});

test("Stage 4 sound mute toggle and countdown toggle persist settings", () => {
  const app = bootApp({ storageData: {}, randomSeq: [0.8] });
  app.elements["sound-toggle"].click();
  assert.equal(app.storageMap.get("rpsMuted"), "true");
  assert.match(app.elements["sound-toggle"].innerText, /Muted/);

  app.elements["countdown-toggle"].click();
  assert.equal(app.storageMap.get("rpsCountdown"), "false");
  assert.match(app.elements["countdown-toggle"].innerText, /Instant/);
});

test("Stage 5 stats, profile, and two-step clear stats persist accurately", () => {
  const app = bootApp({ storageData: { rpsCountdown: "false", rpsStats: "{bad-json" }, randomSeq: [0.8] });

  // Corrupted stats JSON recovers gracefully to 0
  assert.equal(app.elements["stat-total"].innerText, 0);

  // Play 2 wins -> stats and streak update
  app.elements.rock.click();
  app.elements.rock.click();
  assert.equal(app.elements["stat-total"].innerText, 2);
  assert.equal(app.elements["stat-wins"].innerText, 2);
  assert.equal(app.elements["stat-winrate"].innerText, "100%");
  assert.equal(app.elements["current-streak"].innerText, 2);

  // Profile name & avatar update
  app.elements["profile-name-input"].value = "Nova";
  app.elements["profile-name-input"].dispatch("input");
  app.avatarOptions[2].click(); // 🐉
  assert.equal(app.elements["profile-name"].innerText, "Nova");
  assert.equal(app.elements["profile-avatar"].innerText, "🐉");

  // Two-step clear stats confirmation
  app.elements["clear-stats-btn"].click();
  assert.match(app.elements["clear-stats-btn"].innerText, /Confirm Reset/);
  assert.equal(app.elements["stat-total"].innerText, 2);
  app.elements["clear-stats-btn"].click();
  assert.equal(app.elements["stat-total"].innerText, 0);
  assert.equal(app.elements["current-streak"].innerText, 0);
});

test("Review guard: Ctrl+R and shortcuts behind open modal are ignored; Escape closes modal", () => {
  const app = bootApp({ storageData: { rpsCountdown: "false" }, randomSeq: [0.8] });

  // Ctrl+R (browser reload) must not trigger a move
  app.document.dispatch("keydown", { key: "r", ctrlKey: true, target: { tagName: "BODY" } });
  assert.equal(app.elements.round.innerText, "");

  // Open Stats modal -> pressing 'r' must not trigger a move; Escape closes it
  app.elements["stats-btn"].click();
  assert.equal(app.elements["stats-modal"].classList.contains("hidden"), false);
  app.document.dispatch("keydown", { key: "r", target: { tagName: "BODY" } });
  assert.equal(app.elements.round.innerText, "");

  app.document.dispatch("keydown", { key: "Escape", target: { tagName: "BODY" } });
  assert.equal(app.elements["stats-modal"].classList.contains("hidden"), true);
});

test("UI regression guard: modal, toolbar, and theme CSS selectors exist and modals start hidden", () => {
  const css = fs.readFileSync(path.join(repoDir, "index.css"), "utf8");
  for (const selector of [
    ".modal-backdrop",
    ".modal-panel",
    ".modal-close",
    ".stats-grid",
    ".daily-card",
    ".achievements-grid",
    ".history-list",
    ".avatar-option",
    ".toggle-row",
    ".danger-btn",
    ".icon-btn",
    ".theme-picker",
    ".hidden",
    "--bg-modal",
  ]) {
    assert.ok(css.includes(selector), `Expected CSS rule/variable ${selector} in index.css`);
  }

  assert.match(html, /id="stats-modal" class="modal-backdrop hidden"/);
  assert.match(html, /id="settings-modal" class="modal-backdrop hidden"/);
  assert.match(html, /href="index\.css\?v=2\.2\.0"/);
});

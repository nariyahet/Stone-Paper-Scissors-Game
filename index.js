const Core = window.RPSCore;
const Effects = window.RPSEffects || {
  setMuted: () => {},
  isMuted: () => false,
  playClick: () => {},
  playTick: () => {},
  playWin: () => {},
  playLose: () => {},
  playDraw: () => {},
  playVictory: () => {},
  launchConfetti: () => {},
};

const MOVE_META = {
  rock: { emoji: "🪨", label: "Rock" },
  paper: { emoji: "📄", label: "Paper" },
  scissors: { emoji: "✂️", label: "Scissors" },
};

const safeStorage = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
})();

let userScore = 0;
let computerScore = 0;
let round = 0;
let matchFinished = false;
let isResolving = false;
let countdownTimer = null;
let fxResetTimer = null;
let playerHistory = [];
let roundHistory = [];

let bestScore = Core.safeReadInt(safeStorage, "rpsBestScore", 0);
let currentMode = (() => {
  try {
    const saved = safeStorage && safeStorage.getItem("rpsMode");
    return saved && Core.GAME_MODES[saved] ? saved : "classic";
  } catch {
    return "classic";
  }
})();
let currentDifficulty = (() => {
  try {
    const saved = safeStorage && safeStorage.getItem("rpsDifficulty");
    return saved && Core.AI_DIFFICULTIES.includes(saved) ? saved : "medium";
  } catch {
    return "medium";
  }
})();
let isMuted = (() => {
  try {
    return Boolean(safeStorage && safeStorage.getItem("rpsMuted") === "true");
  } catch {
    return false;
  }
})();
let countdownEnabled = (() => {
  try {
    return !(safeStorage && safeStorage.getItem("rpsCountdown") === "false");
  } catch {
    return true;
  }
})();
let shortcutsEnabled = (() => {
  try {
    return !(safeStorage && safeStorage.getItem("rpsShortcuts") === "false");
  } catch {
    return true;
  }
})();

let stats = Core.normalizeStats(Core.safeReadJSON(safeStorage, "rpsStats", null));
let dailyProgress = Core.normalizeDailyProgress(
  Core.safeReadJSON(safeStorage, "rpsDaily", null),
  Core.getDateKey()
);
let profile = (() => {
  const saved = Core.safeReadJSON(safeStorage, "rpsProfile", null);
  const avatars = ["⚡", "🦊", "🐉", "👾", "🛡️", "👑"];
  const name =
    saved && typeof saved.name === "string" && saved.name.trim()
      ? saved.name.trim().slice(0, 20)
      : "Player 1";
  const avatar = saved && avatars.includes(saved.avatar) ? saved.avatar : "⚡";
  return { name, avatar };
})();
let toastTimer = null;
let clearStatsArmed = false;

const gameContainer = document.querySelector(".game-container");
const choicesContainer = document.querySelector(".choices");
const choices = document.querySelectorAll(".choice");

const msg = document.querySelector("#msg");

const userScoreDisplay = document.querySelector("#user-score");

const computerScoreDisplay = document.querySelector("#computer-score");

const roundDisplay = document.querySelector("#round");

const bestScoreDisplay = document.querySelector("#best-score");

const resetButton = document.querySelector("#reset-btn");
const newMatchButton = document.querySelector("#new-match-btn");
const themeSelect = document.querySelector("#theme-select");
const fullscreenBtn = document.querySelector("#fullscreen-btn");
const soundToggleBtn = document.querySelector("#sound-toggle");
const countdownToggleBtn = document.querySelector("#countdown-toggle");
const modeButtons = document.querySelectorAll(".mode-pill");
const modeHintDisplay = document.querySelector("#mode-hint");
const aiSelect = document.querySelector("#ai-select");
const arenaCountdown = document.querySelector("#arena-countdown");
const playerArenaSlot = document.querySelector("#player-arena-slot");
const aiArenaSlot = document.querySelector("#ai-arena-slot");
const playerPickEmoji = document.querySelector("#player-pick-emoji");
const playerPickLabel = document.querySelector("#player-pick-label");
const aiPickEmoji = document.querySelector("#ai-pick-emoji");
const aiPickLabel = document.querySelector("#ai-pick-label");
const confettiCanvas = document.querySelector("#confetti-canvas");
const currentStreakDisplay = document.querySelector("#current-streak");
const toastBanner = document.querySelector("#toast-banner");

const profileBtn = document.querySelector("#profile-btn");
const profileAvatarDisplay = document.querySelector("#profile-avatar");
const profileNameDisplay = document.querySelector("#profile-name");
const statsBtn = document.querySelector("#stats-btn");
const settingsBtn = document.querySelector("#settings-btn");
const statsModal = document.querySelector("#stats-modal");
const settingsModal = document.querySelector("#settings-modal");
const modalCloseButtons = document.querySelectorAll("[data-close-modal]");

const statTotalEl = document.querySelector("#stat-total");
const statWinsEl = document.querySelector("#stat-wins");
const statLossesEl = document.querySelector("#stat-losses");
const statDrawsEl = document.querySelector("#stat-draws");
const statWinrateEl = document.querySelector("#stat-winrate");
const statStreakEl = document.querySelector("#stat-streak");
const statBestStreakEl = document.querySelector("#stat-best-streak");
const dailyTitleEl = document.querySelector("#daily-title");
const dailyDescEl = document.querySelector("#daily-desc");
const dailyStatusBadge = document.querySelector("#daily-status-badge");
const dailyProgressFill = document.querySelector("#daily-progress-fill");
const achievementsGrid = document.querySelector("#achievements-grid");
const historyList = document.querySelector("#history-list");

const profileNameInput = document.querySelector("#profile-name-input");
const avatarOptions = document.querySelectorAll(".avatar-option");
const settingSoundInput = document.querySelector("#setting-sound");
const settingCountdownInput = document.querySelector("#setting-countdown");
const settingShortcutsInput = document.querySelector("#setting-shortcuts");
const clearStatsBtn = document.querySelector("#clear-stats-btn");

const VALID_THEMES = ["cyber", "synthwave", "emerald", "crimson"];

const applyTheme = (themeName) => {
  const safeTheme = VALID_THEMES.includes(themeName) ? themeName : "cyber";
  document.documentElement.setAttribute("data-theme", safeTheme);
  if (themeSelect) themeSelect.value = safeTheme;
  Core.safeWrite(safeStorage, "rpsTheme", safeTheme);
};

const savedTheme = (() => {
  try {
    return (safeStorage && safeStorage.getItem("rpsTheme")) || "cyber";
  } catch {
    return "cyber";
  }
})();
applyTheme(savedTheme);

if (themeSelect) {
  themeSelect.addEventListener("change", (event) => {
    applyTheme(event.target.value);
  });
}

if (fullscreenBtn) {
  const updateFullscreenLabel = () => {
    const isFs = Boolean(document.fullscreenElement);
    fullscreenBtn.innerText = isFs ? "✕ Exit Fullscreen" : "⛶ Fullscreen";
  };

  fullscreenBtn.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted contexts
    }
    updateFullscreenLabel();
  });

  document.addEventListener("fullscreenchange", updateFullscreenLabel);
}

const syncAudioUI = () => {
  Effects.setMuted(isMuted);
  if (soundToggleBtn) {
    soundToggleBtn.innerText = isMuted ? "🔇 Muted" : "🔊 Sound On";
    soundToggleBtn.setAttribute("aria-pressed", String(isMuted));
  }
  if (settingSoundInput) {
    settingSoundInput.checked = !isMuted;
  }
};

const syncCountdownUI = () => {
  if (countdownToggleBtn) {
    countdownToggleBtn.innerText = countdownEnabled ? "⏱️ 3-2-1 On" : "⚡ Instant";
    countdownToggleBtn.setAttribute("aria-pressed", String(countdownEnabled));
  }
  if (settingCountdownInput) {
    settingCountdownInput.checked = countdownEnabled;
  }
};

const syncProfileUI = () => {
  if (profileAvatarDisplay) profileAvatarDisplay.innerText = profile.avatar;
  if (profileNameDisplay) profileNameDisplay.innerText = profile.name;
  if (profileNameInput) profileNameInput.value = profile.name;
  avatarOptions.forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-avatar") === profile.avatar);
  });
};

const syncStatsUI = () => {
  if (currentStreakDisplay) currentStreakDisplay.innerText = stats.currentStreak;
  if (statTotalEl) statTotalEl.innerText = stats.totalGames;
  if (statWinsEl) statWinsEl.innerText = stats.wins;
  if (statLossesEl) statLossesEl.innerText = stats.losses;
  if (statDrawsEl) statDrawsEl.innerText = stats.draws;
  if (statWinrateEl) statWinrateEl.innerText = `${Core.computeWinRate(stats)}%`;
  if (statStreakEl) statStreakEl.innerText = stats.currentStreak;
  if (statBestStreakEl) statBestStreakEl.innerText = stats.bestStreak;

  const dateKey = Core.getDateKey();
  dailyProgress = Core.normalizeDailyProgress(dailyProgress, dateKey);
  const challenge = Core.getDailyChallenge(dateKey);
  const val = Math.min(dailyProgress[challenge.metric] || 0, challenge.target);
  const pct = Math.round((val / challenge.target) * 100);
  const done = val >= challenge.target;

  if (dailyTitleEl) dailyTitleEl.innerText = challenge.title;
  if (dailyDescEl) dailyDescEl.innerText = challenge.desc;
  if (dailyStatusBadge) {
    dailyStatusBadge.innerText = done ? "Completed ✓" : `${val} / ${challenge.target}`;
    dailyStatusBadge.classList.toggle("completed", done);
  }
  if (dailyProgressFill) {
    dailyProgressFill.style.width = `${pct}%`;
  }

  if (achievementsGrid) {
    achievementsGrid.textContent = "";
    const unlockedSet = new Set(stats.unlockedAchievements);
    Core.ACHIEVEMENTS.forEach((badge) => {
      const card = document.createElement("div");
      card.className = unlockedSet.has(badge.id) ? "badge-card unlocked" : "badge-card";
      const icon = document.createElement("span");
      icon.className = "badge-icon";
      icon.textContent = badge.icon;
      const info = document.createElement("div");
      info.className = "badge-info";
      const title = document.createElement("strong");
      title.textContent = badge.title;
      const desc = document.createElement("span");
      desc.textContent = badge.desc;
      info.appendChild(title);
      info.appendChild(desc);
      card.appendChild(icon);
      card.appendChild(info);
      achievementsGrid.appendChild(card);
    });
  }

  if (historyList) {
    historyList.textContent = "";
    if (stats.history.length === 0) {
      const empty = document.createElement("p");
      empty.className = "daily-desc";
      empty.textContent = "No rounds played yet. Choose a move to begin!";
      historyList.appendChild(empty);
    } else {
      stats.history.slice(0, 15).forEach((entry) => {
        const row = document.createElement("div");
        row.className = "history-item";
        const moveText = document.createElement("span");
        const uEmoji = MOVE_META[entry.userChoice] ? MOVE_META[entry.userChoice].emoji : entry.userChoice;
        const cEmoji = MOVE_META[entry.computerChoice] ? MOVE_META[entry.computerChoice].emoji : entry.computerChoice;
        moveText.textContent = `${uEmoji} vs ${cEmoji} • ${entry.mode.toUpperCase()} (${entry.difficulty})`;
        const outcomeSpan = document.createElement("span");
        outcomeSpan.className = `history-outcome ${entry.outcome}`;
        outcomeSpan.textContent = entry.outcome;
        row.appendChild(moveText);
        row.appendChild(outcomeSpan);
        historyList.appendChild(row);
      });
    }
  }
};

const showToast = (text) => {
  if (!toastBanner) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastBanner.innerText = text;
  toastBanner.classList.remove("hidden");
  toastTimer = setTimeout(() => {
    toastBanner.classList.add("hidden");
  }, 3200);
};

const openModal = (modalEl) => {
  if (!modalEl) return;
  syncStatsUI();
  syncProfileUI();
  modalEl.classList.remove("hidden");
};

const closeModal = (modalEl) => {
  if (!modalEl) return;
  modalEl.classList.add("hidden");
  clearStatsArmed = false;
  if (clearStatsBtn) clearStatsBtn.innerText = "Clear Lifetime Stats";
};

syncAudioUI();
syncCountdownUI();
syncProfileUI();
syncStatsUI();
if (settingShortcutsInput) settingShortcutsInput.checked = shortcutsEnabled;

if (soundToggleBtn) {
  soundToggleBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    Core.safeWrite(safeStorage, "rpsMuted", String(isMuted));
    syncAudioUI();
    if (!isMuted) Effects.playClick();
  });
}

if (countdownToggleBtn) {
  countdownToggleBtn.addEventListener("click", () => {
    countdownEnabled = !countdownEnabled;
    Core.safeWrite(safeStorage, "rpsCountdown", String(countdownEnabled));
    syncCountdownUI();
    Effects.playClick();
  });
}

bestScoreDisplay.innerText = bestScore;

const updateModeHint = () => {
  if (!modeHintDisplay) return;
  const mode = Core.GAME_MODES[currentMode] || Core.GAME_MODES.classic;
  if (mode.id === "challenge") {
    const livesLeft = Math.max(0, mode.maxLosses - computerScore);
    modeHintDisplay.innerText = `Lives: ${livesLeft}/${mode.maxLosses} • Goal: ${mode.targetWins}`;
  } else {
    modeHintDisplay.innerText = mode.hint;
  }
};

const syncModeUI = () => {
  modeButtons.forEach((btn) => {
    const btnMode = btn.getAttribute("data-mode");
    btn.classList.toggle("active", btnMode === currentMode);
  });
  updateModeHint();
};

if (aiSelect) {
  aiSelect.value = currentDifficulty;
  aiSelect.addEventListener("change", (event) => {
    const nextDiff = event.target.value;
    currentDifficulty = Core.AI_DIFFICULTIES.includes(nextDiff) ? nextDiff : "medium";
    Core.safeWrite(safeStorage, "rpsDifficulty", currentDifficulty);
  });
}

// Computer Choice

const computerChoice = () =>
  Core.pickComputerChoice({
    difficulty: currentDifficulty,
    playerHistory,
    roundHistory,
    mode: currentMode,
    userScore,
    rng: Math.random,
  });

// Status Class Helper

const setMsgStatus = (statusClass) => {
  msg.classList.remove("msg-win", "msg-lose", "msg-draw");
  if (statusClass) {
    msg.classList.add(statusClass);
  }
};

const setMatchLock = (locked) => {
  matchFinished = locked;
  if (choicesContainer) {
    choicesContainer.classList.toggle("choices-locked", locked);
  }
  if (newMatchButton) {
    newMatchButton.classList.toggle("hidden", !locked);
  }
};

const clearTimers = () => {
  if (countdownTimer) {
    clearTimeout(countdownTimer);
    countdownTimer = null;
  }
  if (fxResetTimer) {
    clearTimeout(fxResetTimer);
    fxResetTimer = null;
  }
};

const resetArenaVisuals = () => {
  choices.forEach((c) => c.classList.remove("is-selected"));
  if (playerArenaSlot) {
    playerArenaSlot.classList.remove("is-winner", "is-loser", "is-draw");
  }
  if (aiArenaSlot) {
    aiArenaSlot.classList.remove("is-winner", "is-loser", "is-draw", "is-thinking");
  }
  if (arenaCountdown) {
    arenaCountdown.innerText = "VS";
    arenaCountdown.classList.remove("countdown-pop");
  }
  if (gameContainer) {
    gameContainer.classList.remove("fx-win", "fx-lose", "fx-draw");
  }
};

const triggerContainerFx = (fxClass) => {
  if (!gameContainer) return;
  gameContainer.classList.remove("fx-win", "fx-lose", "fx-draw");
  if (fxClass) {
    gameContainer.classList.add(fxClass);
    fxResetTimer = setTimeout(() => {
      gameContainer.classList.remove("fx-win", "fx-lose", "fx-draw");
    }, 500);
  }
};

// Draw

const drawGame = () => {
  msg.innerText = Core.formatOutcomeMessage("draw");
  setMsgStatus("msg-draw");
};

// Winner

const showWinner = (userWin, userChoice, computer) => {
  let beatBest = false;
  if (userWin) {
    userScore++;

    userScoreDisplay.innerText = userScore;

    msg.innerText = Core.formatOutcomeMessage("win", userChoice, computer);
    setMsgStatus("msg-win");

    if (userScore > bestScore) {
      bestScore = userScore;

      bestScoreDisplay.innerText = bestScore;

      Core.safeWrite(safeStorage, "rpsBestScore", String(bestScore));
      beatBest = true;
    }
  } else {
    computerScore++;

    computerScoreDisplay.innerText = computerScore;

    msg.innerText = Core.formatOutcomeMessage("lose", userChoice, computer);
    setMsgStatus("msg-lose");
  }
  return beatBest;
};

// Resolve Round

const resolveRound = (userChoice) => {
  const computer = computerChoice();

  round++;

  roundDisplay.innerText = round;

  const outcome = Core.determineOutcome(userChoice, computer);

  playerHistory.push(userChoice);
  roundHistory.push({ round, userChoice, computerChoice: computer, outcome });
  if (playerHistory.length > 50) playerHistory.shift();
  if (roundHistory.length > 50) roundHistory.shift();

  if (aiArenaSlot) aiArenaSlot.classList.remove("is-thinking");
  if (arenaCountdown) {
    arenaCountdown.innerText = "VS";
    arenaCountdown.classList.remove("countdown-pop");
  }
  if (aiPickEmoji && MOVE_META[computer]) {
    aiPickEmoji.innerText = MOVE_META[computer].emoji;
  }
  if (aiPickLabel && MOVE_META[computer]) {
    aiPickLabel.innerText = MOVE_META[computer].label;
  }

  let beatBest = false;
  if (outcome === "draw") {
    drawGame();
    if (playerArenaSlot) playerArenaSlot.classList.add("is-draw");
    if (aiArenaSlot) aiArenaSlot.classList.add("is-draw");
    triggerContainerFx("fx-draw");
    Effects.playDraw();
  } else {
    beatBest = showWinner(outcome === "win", userChoice, computer);
    if (outcome === "win") {
      if (playerArenaSlot) playerArenaSlot.classList.add("is-winner");
      if (aiArenaSlot) aiArenaSlot.classList.add("is-loser");
      triggerContainerFx("fx-win");
      Effects.playWin();
    } else {
      if (playerArenaSlot) playerArenaSlot.classList.add("is-loser");
      if (aiArenaSlot) aiArenaSlot.classList.add("is-winner");
      triggerContainerFx("fx-lose");
      Effects.playLose();
    }
  }

  updateModeHint();

  const matchState = Core.evaluateMatchState(currentMode, userScore, computerScore);
  const matchWon = Boolean(matchState.finished && matchState.winner === "user");

  const prevDailyDone = (() => {
    const dk = Core.getDateKey();
    const ch = Core.getDailyChallenge(dk);
    return (dailyProgress[ch.metric] || 0) >= ch.target;
  })();

  const roundStatRes = Core.recordRoundStats(stats, {
    mode: currentMode,
    difficulty: currentDifficulty,
    userChoice,
    computerChoice: computer,
    outcome,
  });
  stats = roundStatRes.stats;
  let unlockedQueue = [...roundStatRes.newlyUnlocked];

  if (matchWon) {
    const matchStatRes = Core.recordMatchWinStats(stats, currentMode);
    stats = matchStatRes.stats;
    unlockedQueue = unlockedQueue.concat(matchStatRes.newlyUnlocked);
  }

  const dailyRes = Core.updateDailyProgress(dailyProgress, {
    dateKey: Core.getDateKey(),
    outcome,
    difficulty: currentDifficulty,
    userChoice,
    matchWon,
  });
  dailyProgress = dailyRes.progress;

  Core.safeWrite(safeStorage, "rpsStats", stats);
  Core.safeWrite(safeStorage, "rpsDaily", dailyProgress);
  syncStatsUI();

  if (unlockedQueue.length > 0) {
    const titles = unlockedQueue.map((b) => b.title).join(", ");
    showToast(`🏅 Achievement Unlocked: ${titles}!`);
  } else if (!prevDailyDone && dailyRes.completed) {
    showToast(`🎯 Daily Challenge Completed: ${dailyRes.challenge.title}!`);
  }

  if (matchState.finished) {
    setMatchLock(true);
    if (matchState.winner === "user") {
      msg.innerText = `🏆 Match Victory! You won ${matchState.mode.label} (${userScore}-${computerScore})`;
      setMsgStatus("msg-win");
      Effects.playVictory();
      Effects.launchConfetti(confettiCanvas, 90);
    } else {
      msg.innerText = `💀 Match Over! Computer won ${matchState.mode.label} (${userScore}-${computerScore})`;
      setMsgStatus("msg-lose");
    }
  } else if (beatBest && bestScore >= 3) {
    Effects.launchConfetti(confettiCanvas, 45);
  }

  isResolving = false;
};

// Play Game

const playGame = (userChoice) => {
  if (matchFinished || isResolving || !Core.isValidChoice(userChoice)) return;

  clearTimers();
  resetArenaVisuals();

  const chosenEl = document.querySelector(`#${userChoice}`);
  if (chosenEl) chosenEl.classList.add("is-selected");

  if (playerPickEmoji && MOVE_META[userChoice]) {
    playerPickEmoji.innerText = MOVE_META[userChoice].emoji;
  }
  if (playerPickLabel && MOVE_META[userChoice]) {
    playerPickLabel.innerText = MOVE_META[userChoice].label;
  }

  if (!countdownEnabled) {
    resolveRound(userChoice);
    return;
  }

  isResolving = true;
  if (aiArenaSlot) aiArenaSlot.classList.add("is-thinking");
  if (aiPickLabel) aiPickLabel.innerText = "Thinking...";

  const spinEmojis = ["🪨", "📄", "✂️"];
  let step = 3;

  const runCountdownStep = () => {
    if (step > 0) {
      if (arenaCountdown) {
        arenaCountdown.innerText = String(step);
        arenaCountdown.classList.add("countdown-pop");
      }
      if (aiPickEmoji) {
        aiPickEmoji.innerText = spinEmojis[(3 - step) % spinEmojis.length];
      }
      msg.innerText = `Battle starts in ${step}...`;
      setMsgStatus(null);
      Effects.playTick(step);
      step--;
      countdownTimer = setTimeout(runCountdownStep, 230);
    } else {
      countdownTimer = null;
      resolveRound(userChoice);
    }
  };

  Effects.playClick();
  runCountdownStep();
};

const resetMatch = () => {
  clearTimers();
  isResolving = false;
  userScore = 0;
  computerScore = 0;
  round = 0;
  playerHistory = [];
  roundHistory = [];

  userScoreDisplay.innerText = 0;

  computerScoreDisplay.innerText = 0;

  roundDisplay.innerText = 0;

  msg.innerText = "Choose your move!";
  setMsgStatus(null);
  setMatchLock(false);
  resetArenaVisuals();
  if (playerPickEmoji) playerPickEmoji.innerText = "❔";
  if (playerPickLabel) playerPickLabel.innerText = "Ready";
  if (aiPickEmoji) aiPickEmoji.innerText = "🤖";
  if (aiPickLabel) aiPickLabel.innerText = "Waiting";
  updateModeHint();
};

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const selectedMode = btn.getAttribute("data-mode");
    if (!Core.GAME_MODES[selectedMode] || selectedMode === currentMode) return;
    currentMode = selectedMode;
    Core.safeWrite(safeStorage, "rpsMode", currentMode);
    syncModeUI();
    resetMatch();
  });
});

syncModeUI();

// Click & Keyboard Events

choices.forEach((choice) => {
  choice.addEventListener("click", () => {
    const userChoice = choice.getAttribute("id");
    playGame(userChoice);
  });

  choice.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      playGame(choice.getAttribute("id"));
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal(statsModal);
    closeModal(settingsModal);
    return;
  }
  if (!shortcutsEnabled || event.ctrlKey || event.metaKey || event.altKey) return;
  const modalOpen =
    (statsModal && !statsModal.classList.contains("hidden")) ||
    (settingsModal && !settingsModal.classList.contains("hidden"));
  if (modalOpen) return;
  const tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select") return;
  const key = (event.key || "").toLowerCase();
  if (key === "r" || key === "1") playGame("rock");
  else if (key === "p" || key === "2") playGame("paper");
  else if (key === "s" || key === "3") playGame("scissors");
});

// Modal, Profile, and Settings Listeners

if (statsBtn) statsBtn.addEventListener("click", () => openModal(statsModal));
if (settingsBtn) settingsBtn.addEventListener("click", () => openModal(settingsModal));
if (profileBtn) profileBtn.addEventListener("click", () => openModal(settingsModal));

modalCloseButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-close-modal");
    closeModal(document.getElementById(targetId));
  });
});

[statsModal, settingsModal].forEach((modalEl) => {
  if (!modalEl) return;
  modalEl.addEventListener("click", (event) => {
    if (event.target === modalEl) closeModal(modalEl);
  });
});

if (profileNameInput) {
  profileNameInput.addEventListener("input", (event) => {
    const trimmed = String(event.target.value || "").trim().slice(0, 20);
    profile.name = trimmed || "Player 1";
    Core.safeWrite(safeStorage, "rpsProfile", profile);
    if (profileNameDisplay) profileNameDisplay.innerText = profile.name;
  });
}

avatarOptions.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextAvatar = btn.getAttribute("data-avatar");
    if (!nextAvatar) return;
    profile.avatar = nextAvatar;
    Core.safeWrite(safeStorage, "rpsProfile", profile);
    syncProfileUI();
  });
});

if (settingSoundInput) {
  settingSoundInput.addEventListener("change", (event) => {
    isMuted = !event.target.checked;
    Core.safeWrite(safeStorage, "rpsMuted", String(isMuted));
    syncAudioUI();
  });
}

if (settingCountdownInput) {
  settingCountdownInput.addEventListener("change", (event) => {
    countdownEnabled = Boolean(event.target.checked);
    Core.safeWrite(safeStorage, "rpsCountdown", String(countdownEnabled));
    syncCountdownUI();
  });
}

if (settingShortcutsInput) {
  settingShortcutsInput.addEventListener("change", (event) => {
    shortcutsEnabled = Boolean(event.target.checked);
    Core.safeWrite(safeStorage, "rpsShortcuts", String(shortcutsEnabled));
  });
}

if (clearStatsBtn) {
  clearStatsBtn.addEventListener("click", () => {
    if (!clearStatsArmed) {
      clearStatsArmed = true;
      clearStatsBtn.innerText = "Click Again to Confirm Reset";
      return;
    }
    stats = Core.createDefaultStats();
    dailyProgress = Core.createDailyProgress(Core.getDateKey());
    Core.safeWrite(localStorage, "rpsStats", stats);
    Core.safeWrite(localStorage, "rpsDaily", dailyProgress);
    clearStatsArmed = false;
    clearStatsBtn.innerText = "Clear Lifetime Stats";
    syncStatsUI();
    showToast("Lifetime stats cleared.");
  });
}

// Reset Game

resetButton.addEventListener("click", resetMatch);
if (newMatchButton) {
  newMatchButton.addEventListener("click", resetMatch);
}

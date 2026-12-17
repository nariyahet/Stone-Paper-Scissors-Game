(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.RPSCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CHOICES = ["rock", "paper", "scissors"];
  const BEATS = {
    rock: "scissors",
    paper: "rock",
    scissors: "paper",
  };
  const COUNTER = {
    rock: "paper",
    paper: "scissors",
    scissors: "rock",
  };

  const GAME_MODES = {
    classic: { id: "classic", label: "Classic", targetWins: null, maxLosses: null, hint: "Endless Arena" },
    bo3: { id: "bo3", label: "Best of 3", targetWins: 2, maxLosses: null, hint: "First to 2 Wins" },
    bo5: { id: "bo5", label: "Best of 5", targetWins: 3, maxLosses: null, hint: "First to 3 Wins" },
    bo10: { id: "bo10", label: "Best of 10", targetWins: 6, maxLosses: null, hint: "First to 6 Wins" },
    challenge: { id: "challenge", label: "Challenge", targetWins: 5, maxLosses: 3, hint: "Win 5 before 3 Losses" },
  };

  const AI_DIFFICULTIES = ["easy", "medium", "hard", "adaptive"];

  const ACHIEVEMENTS = [
    { id: "first_win", title: "First Blood", desc: "Win your first round", icon: "🏅" },
    { id: "streak_3", title: "Hat Trick", desc: "Reach a 3-win streak", icon: "🔥" },
    { id: "streak_5", title: "Unstoppable", desc: "Reach a 5-win streak", icon: "⚡" },
    { id: "veteran_25", title: "Arena Veteran", desc: "Play 25 total rounds", icon: "🎖️" },
    { id: "tactician", title: "AI Slayer", desc: "Defeat Hard or Adaptive AI", icon: "🧠" },
    { id: "champion", title: "Match Champion", desc: "Win a Best-of or Challenge match", icon: "🏆" },
    { id: "challenger", title: "Gauntlet Survivor", desc: "Clear Challenge Mode", icon: "👑" },
  ];

  const DAILY_TEMPLATES = [
    { id: "daily_wins_5", title: "Daily Victor", desc: "Win 5 rounds today", target: 5, metric: "wins" },
    { id: "daily_streak_3", title: "Hot Hand", desc: "Reach a 3-win streak today", target: 3, metric: "bestStreak" },
    { id: "daily_hard_2", title: "Giant Killer", desc: "Win 2 rounds vs Hard or Adaptive AI", target: 2, metric: "hardWins" },
    { id: "daily_match_1", title: "Series Winner", desc: "Win 1 Best-of or Challenge match today", target: 1, metric: "matchesWon" },
    { id: "daily_rock_3", title: "Stone Breaker", desc: "Win 3 rounds using Rock today", target: 3, metric: "rockWins" },
  ];

  function createDefaultStats() {
    return {
      totalGames: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0,
      hardOrAdaptiveWins: 0,
      matchesWon: 0,
      challengeCleared: 0,
      unlockedAchievements: [],
      history: [],
    };
  }

  function normalizeStats(raw) {
    const base = createDefaultStats();
    if (!raw || typeof raw !== "object") return base;
    const toInt = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
    return {
      totalGames: toInt(raw.totalGames),
      wins: toInt(raw.wins),
      losses: toInt(raw.losses),
      draws: toInt(raw.draws),
      currentStreak: toInt(raw.currentStreak),
      bestStreak: toInt(raw.bestStreak),
      hardOrAdaptiveWins: toInt(raw.hardOrAdaptiveWins),
      matchesWon: toInt(raw.matchesWon),
      challengeCleared: toInt(raw.challengeCleared),
      unlockedAchievements: Array.isArray(raw.unlockedAchievements)
        ? raw.unlockedAchievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id))
        : [],
      history: Array.isArray(raw.history) ? raw.history.slice(0, 25) : [],
    };
  }

  function computeWinRate(stats) {
    if (!stats || !stats.totalGames) return 0;
    return Math.round((stats.wins / stats.totalGames) * 100);
  }

  function evaluateAchievements(stats) {
    const s = normalizeStats(stats);
    const unlocked = new Set(s.unlockedAchievements);
    const newlyUnlocked = [];
    const checks = {
      first_win: s.wins >= 1,
      streak_3: s.bestStreak >= 3,
      streak_5: s.bestStreak >= 5,
      veteran_25: s.totalGames >= 25,
      tactician: s.hardOrAdaptiveWins >= 1,
      champion: s.matchesWon >= 1,
      challenger: s.challengeCleared >= 1,
    };

    for (const badge of ACHIEVEMENTS) {
      if (checks[badge.id] && !unlocked.has(badge.id)) {
        unlocked.add(badge.id);
        newlyUnlocked.push(badge);
      }
    }

    s.unlockedAchievements = Array.from(unlocked);
    return { stats: s, newlyUnlocked };
  }

  function recordRoundStats(stats, { mode, difficulty, userChoice, computerChoice, outcome, timestamp }) {
    const s = normalizeStats(stats);
    s.totalGames += 1;

    if (outcome === "win") {
      s.wins += 1;
      s.currentStreak += 1;
      if (s.currentStreak > s.bestStreak) s.bestStreak = s.currentStreak;
      if (difficulty === "hard" || difficulty === "adaptive") {
        s.hardOrAdaptiveWins += 1;
      }
    } else if (outcome === "lose") {
      s.losses += 1;
      s.currentStreak = 0;
    } else {
      s.draws += 1;
    }

    s.history.unshift({
      mode: mode || "classic",
      difficulty: difficulty || "medium",
      userChoice,
      computerChoice,
      outcome,
      timestamp: timestamp || Date.now(),
    });
    if (s.history.length > 25) s.history.length = 25;

    return evaluateAchievements(s);
  }

  function recordMatchWinStats(stats, modeId) {
    const s = normalizeStats(stats);
    s.matchesWon += 1;
    if (modeId === "challenge") {
      s.challengeCleared += 1;
    }
    return evaluateAchievements(s);
  }

  function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDailyChallenge(dateKey = getDateKey()) {
    let hash = 0;
    for (let i = 0; i < dateKey.length; i++) {
      hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
    }
    const template = DAILY_TEMPLATES[hash % DAILY_TEMPLATES.length];
    return { ...template, dateKey };
  }

  function createDailyProgress(dateKey = getDateKey()) {
    return {
      dateKey,
      wins: 0,
      bestStreak: 0,
      currentStreak: 0,
      hardWins: 0,
      matchesWon: 0,
      rockWins: 0,
    };
  }

  function normalizeDailyProgress(raw, dateKey = getDateKey()) {
    if (!raw || typeof raw !== "object" || raw.dateKey !== dateKey) {
      return createDailyProgress(dateKey);
    }
    const toInt = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
    return {
      dateKey,
      wins: toInt(raw.wins),
      bestStreak: toInt(raw.bestStreak),
      currentStreak: toInt(raw.currentStreak),
      hardWins: toInt(raw.hardWins),
      matchesWon: toInt(raw.matchesWon),
      rockWins: toInt(raw.rockWins),
    };
  }

  function updateDailyProgress(raw, { dateKey = getDateKey(), outcome, difficulty, userChoice, matchWon = false }) {
    const progress = normalizeDailyProgress(raw, dateKey);
    if (outcome === "win") {
      progress.wins += 1;
      progress.currentStreak += 1;
      if (progress.currentStreak > progress.bestStreak) {
        progress.bestStreak = progress.currentStreak;
      }
      if (difficulty === "hard" || difficulty === "adaptive") {
        progress.hardWins += 1;
      }
      if (userChoice === "rock") {
        progress.rockWins += 1;
      }
    } else if (outcome === "lose") {
      progress.currentStreak = 0;
    }
    if (matchWon) {
      progress.matchesWon += 1;
    }
    const challenge = getDailyChallenge(dateKey);
    const currentValue = progress[challenge.metric] || 0;
    const completed = currentValue >= challenge.target;
    return { progress, challenge, currentValue: Math.min(currentValue, challenge.target), completed };
  }

  /**
   * Safely parses a non-negative integer from storage, returning fallback on invalid data.
   */
  function safeReadInt(storage, key, fallback = 0) {
    try {
      if (!storage || typeof storage.getItem !== "function") return fallback;
      const raw = storage.getItem(key);
      if (raw === null || raw === undefined || raw === "") return fallback;
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isFinite(parsed) || parsed < 0) return fallback;
      return parsed;
    } catch {
      return fallback;
    }
  }

  /**
   * Safely reads and parses JSON from storage, returning fallback on invalid or missing data.
   */
  function safeReadJSON(storage, key, fallback) {
    try {
      if (!storage || typeof storage.getItem !== "function") return fallback;
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  /**
   * Safely writes a string or JSON-serializable value to storage.
   */
  function safeWrite(storage, key, value) {
    try {
      if (!storage || typeof storage.setItem !== "function") return false;
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      storage.setItem(key, serialized);
      return true;
    } catch {
      return false;
    }
  }

  function isValidChoice(choice) {
    return CHOICES.includes(choice);
  }

  function determineOutcome(userChoice, computerChoice) {
    if (!isValidChoice(userChoice) || !isValidChoice(computerChoice)) {
      throw new Error(`Invalid move(s): ${userChoice} vs ${computerChoice}`);
    }
    if (userChoice === computerChoice) return "draw";
    return BEATS[userChoice] === computerChoice ? "win" : "lose";
  }

  function pickRandomChoice(rng = Math.random) {
    const idx = Math.floor(rng() * CHOICES.length);
    return CHOICES[Math.min(Math.max(idx, 0), CHOICES.length - 1)];
  }

  /**
   * Picks the move with the highest score from a count map; breaks ties with rng.
   */
  function pickTopMove(scores, rng = Math.random) {
    let maxVal = -Infinity;
    let leaders = [];
    for (const move of CHOICES) {
      const val = scores[move] || 0;
      if (val > maxVal) {
        maxVal = val;
        leaders = [move];
      } else if (val === maxVal) {
        leaders.push(move);
      }
    }
    if (leaders.length === 1) return leaders[0];
    const idx = Math.floor(rng() * leaders.length);
    return leaders[Math.min(Math.max(idx, 0), leaders.length - 1)];
  }

  /**
   * Computes AI move based on selected difficulty and player move history.
   */
  function pickComputerChoice({
    difficulty = "medium",
    playerHistory = [],
    roundHistory = [],
    mode = "classic",
    userScore = 0,
    rng = Math.random,
  } = {}) {
    let activeDifficulty = AI_DIFFICULTIES.includes(difficulty) ? difficulty : "medium";

    // Challenge mode escalates AI intensity as the player progresses
    if (mode === "challenge" && activeDifficulty === "medium") {
      if (userScore >= 3) activeDifficulty = "adaptive";
      else if (userScore >= 1) activeDifficulty = "hard";
    }

    if (activeDifficulty === "medium" || playerHistory.length === 0) {
      return pickRandomChoice(rng);
    }

    if (activeDifficulty === "easy") {
      // Easy AI telegraphs / favors moves that lose to the player's last move
      const lastMove = playerHistory[playerHistory.length - 1];
      if (isValidChoice(lastMove) && rng() < 0.48) {
        return BEATS[lastMove];
      }
      return pickRandomChoice(rng);
    }

    if (activeDifficulty === "hard") {
      // Hard AI tracks weighted recent frequency and counters dominant moves
      const recent = playerHistory.slice(-8);
      const counts = { rock: 0, paper: 0, scissors: 0 };
      recent.forEach((move, idx) => {
        if (isValidChoice(move)) {
          counts[move] += 1 + idx * 0.15;
        }
      });

      // If player repeated the same move twice, strongly anticipate either repeat or standard shift
      if (recent.length >= 2 && recent[recent.length - 1] === recent[recent.length - 2]) {
        const repeated = recent[recent.length - 1];
        if (rng() < 0.8) {
          return COUNTER[repeated];
        }
      }

      if (rng() < 0.78) {
        const likelyMove = pickTopMove(counts, rng);
        return COUNTER[likelyMove];
      }
      return pickRandomChoice(rng);
    }

    // Adaptive AI: Markov 1st-order transitions + outcome-conditioned shift bias
    const transitionScores = { rock: 0, paper: 0, scissors: 0 };
    const lastMove = playerHistory[playerHistory.length - 1];

    for (let i = 0; i < playerHistory.length - 1; i++) {
      if (playerHistory[i] === lastMove && isValidChoice(playerHistory[i + 1])) {
        const recencyWeight = 1 + i * 0.2;
        transitionScores[playerHistory[i + 1]] += recencyWeight;
      }
    }

    // Also incorporate recent frequency with smaller weight so sparse transitions still adapt
    const recent = playerHistory.slice(-6);
    recent.forEach((move, idx) => {
      if (isValidChoice(move)) {
        transitionScores[move] += 0.35 + idx * 0.08;
      }
    });

    // Incorporate win-stay / lose-shift signal if roundHistory is available
    if (roundHistory.length > 0) {
      const lastRound = roundHistory[roundHistory.length - 1];
      if (lastRound && lastRound.outcome === "win" && isValidChoice(lastRound.userChoice)) {
        transitionScores[lastRound.userChoice] += 0.6;
      } else if (lastRound && lastRound.outcome === "lose" && isValidChoice(lastRound.computerChoice)) {
        transitionScores[COUNTER[lastRound.computerChoice]] += 0.5;
      }
    }

    if (playerHistory.length >= 2 && rng() < 0.88) {
      const predicted = pickTopMove(transitionScores, rng);
      return COUNTER[predicted];
    }

    return pickRandomChoice(rng);
  }

  /**
   * Evaluates whether a match has concluded for the given mode and current scores.
   */
  function evaluateMatchState(modeId, userScore, computerScore) {
    const mode = GAME_MODES[modeId] || GAME_MODES.classic;
    if (mode.id === "classic") {
      return { finished: false, winner: null, mode };
    }
    if (mode.id === "challenge") {
      if (userScore >= mode.targetWins) {
        return { finished: true, winner: "user", mode };
      }
      if (computerScore >= mode.maxLosses) {
        return { finished: true, winner: "computer", mode };
      }
      return { finished: false, winner: null, mode };
    }
    if (userScore >= mode.targetWins) {
      return { finished: true, winner: "user", mode };
    }
    if (computerScore >= mode.targetWins) {
      return { finished: true, winner: "computer", mode };
    }
    return { finished: false, winner: null, mode };
  }

  function formatOutcomeMessage(outcome, userChoice, computerChoice) {
    if (outcome === "draw") {
      return "🤝 Game Draw! Play Again.";
    }
    if (outcome === "win") {
      return `🎉 You Win! ${userChoice} beats ${computerChoice}`;
    }
    return `😢 You Lose! ${computerChoice} beats ${userChoice}`;
  }

  return {
    CHOICES,
    BEATS,
    COUNTER,
    GAME_MODES,
    AI_DIFFICULTIES,
    ACHIEVEMENTS,
    DAILY_TEMPLATES,
    safeReadInt,
    safeReadJSON,
    safeWrite,
    isValidChoice,
    determineOutcome,
    pickRandomChoice,
    pickComputerChoice,
    evaluateMatchState,
    formatOutcomeMessage,
    createDefaultStats,
    normalizeStats,
    computeWinRate,
    evaluateAchievements,
    recordRoundStats,
    recordMatchWinStats,
    getDateKey,
    getDailyChallenge,
    createDailyProgress,
    normalizeDailyProgress,
    updateDailyProgress,
  };
});

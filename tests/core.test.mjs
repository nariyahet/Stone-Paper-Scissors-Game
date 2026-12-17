import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Core = require("../game-core.js");

test("determineOutcome handles all 9 Rock/Paper/Scissors combinations accurately", () => {
  assert.equal(Core.determineOutcome("rock", "rock"), "draw");
  assert.equal(Core.determineOutcome("rock", "paper"), "lose");
  assert.equal(Core.determineOutcome("rock", "scissors"), "win");

  assert.equal(Core.determineOutcome("paper", "rock"), "win");
  assert.equal(Core.determineOutcome("paper", "paper"), "draw");
  assert.equal(Core.determineOutcome("paper", "scissors"), "lose");

  assert.equal(Core.determineOutcome("scissors", "rock"), "lose");
  assert.equal(Core.determineOutcome("scissors", "paper"), "win");
  assert.equal(Core.determineOutcome("scissors", "scissors"), "draw");
});

test("determineOutcome rejects invalid moves", () => {
  assert.throws(() => Core.determineOutcome("lizard", "rock"));
  assert.throws(() => Core.determineOutcome("rock", ""));
});

test("safeReadInt handles missing, negative, and corrupt storage values", () => {
  const mkStorage = (map) => ({
    getItem: (k) => (k in map ? map[k] : null),
  });

  assert.equal(Core.safeReadInt(mkStorage({}), "rpsBestScore", 0), 0);
  assert.equal(Core.safeReadInt(mkStorage({ rpsBestScore: "12" }), "rpsBestScore", 0), 12);
  assert.equal(Core.safeReadInt(mkStorage({ rpsBestScore: "abc" }), "rpsBestScore", 0), 0);
  assert.equal(Core.safeReadInt(mkStorage({ rpsBestScore: "-5" }), "rpsBestScore", 0), 0);
  assert.equal(Core.safeReadInt(mkStorage({ rpsBestScore: "NaN" }), "rpsBestScore", 0), 0);
  assert.equal(Core.safeReadInt(null, "rpsBestScore", 7), 7);
});

test("safeReadJSON and safeWrite handle invalid JSON and failing storage", () => {
  const badStorage = {
    getItem: () => "{not-valid-json",
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.deepEqual(Core.safeReadJSON(badStorage, "k", { ok: true }), { ok: true });
  assert.equal(Core.safeWrite(badStorage, "k", { a: 1 }), false);
});

test("evaluateMatchState enforces Classic, Bo3, Bo5, Bo10, and Challenge rules", () => {
  assert.equal(Core.evaluateMatchState("classic", 100, 99).finished, false);

  assert.equal(Core.evaluateMatchState("bo3", 1, 1).finished, false);
  assert.deepEqual(Core.evaluateMatchState("bo3", 2, 1).winner, "user");
  assert.deepEqual(Core.evaluateMatchState("bo3", 0, 2).winner, "computer");

  assert.equal(Core.evaluateMatchState("bo5", 2, 2).finished, false);
  assert.equal(Core.evaluateMatchState("bo5", 3, 2).winner, "user");

  assert.equal(Core.evaluateMatchState("bo10", 5, 5).finished, false);
  assert.equal(Core.evaluateMatchState("bo10", 6, 4).winner, "user");

  assert.equal(Core.evaluateMatchState("challenge", 4, 2).finished, false);
  assert.equal(Core.evaluateMatchState("challenge", 5, 2).winner, "user");
  assert.equal(Core.evaluateMatchState("challenge", 4, 3).winner, "computer");
});

test("AI difficulties exhibit distinct deterministic behavior", () => {
  // Easy AI with low rng picks move that loses to player's last move (rock -> scissors)
  assert.equal(
    Core.pickComputerChoice({
      difficulty: "easy",
      playerHistory: ["rock"],
      rng: () => 0.1,
    }),
    "scissors"
  );

  // Medium AI behaves as uniform random
  assert.equal(
    Core.pickComputerChoice({
      difficulty: "medium",
      playerHistory: ["rock", "rock", "rock"],
      rng: () => 0.0,
    }),
    "rock"
  );

  // Hard AI counters dominant move (lots of rock -> picks paper)
  assert.equal(
    Core.pickComputerChoice({
      difficulty: "hard",
      playerHistory: ["rock", "rock", "rock", "paper"],
      rng: () => 0.1,
    }),
    "paper"
  );

  // Adaptive AI predicts sequential transition (rock -> scissors repeated -> predicts scissors -> picks rock)
  assert.equal(
    Core.pickComputerChoice({
      difficulty: "adaptive",
      playerHistory: ["rock", "scissors", "rock", "scissors", "rock"],
      roundHistory: [{ userChoice: "rock", computerChoice: "paper", outcome: "lose" }],
      rng: () => 0.1,
    }),
    "rock"
  );
});

test("Stage 5 stats, win rate, streaks, and achievement unlocking are accurate", () => {
  let stats = Core.createDefaultStats();
  assert.equal(Core.computeWinRate(stats), 0);

  for (let i = 0; i < 3; i++) {
    const res = Core.recordRoundStats(stats, {
      mode: "classic",
      difficulty: "hard",
      userChoice: "rock",
      computerChoice: "scissors",
      outcome: "win",
    });
    stats = res.stats;
  }

  assert.equal(stats.totalGames, 3);
  assert.equal(stats.wins, 3);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.bestStreak, 3);
  assert.equal(Core.computeWinRate(stats), 100);
  assert.ok(stats.unlockedAchievements.includes("first_win"));
  assert.ok(stats.unlockedAchievements.includes("streak_3"));
  assert.ok(stats.unlockedAchievements.includes("tactician"));

  // Draw preserves currentStreak; loss resets currentStreak but keeps bestStreak
  stats = Core.recordRoundStats(stats, {
    mode: "classic",
    difficulty: "medium",
    userChoice: "paper",
    computerChoice: "paper",
    outcome: "draw",
  }).stats;
  assert.equal(stats.currentStreak, 3);

  stats = Core.recordRoundStats(stats, {
    mode: "classic",
    difficulty: "medium",
    userChoice: "rock",
    computerChoice: "paper",
    outcome: "lose",
  }).stats;
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.bestStreak, 3);
  assert.equal(Core.computeWinRate(stats), 60);

  stats = Core.recordMatchWinStats(stats, "challenge").stats;
  assert.ok(stats.unlockedAchievements.includes("champion"));
  assert.ok(stats.unlockedAchievements.includes("challenger"));
});

test("Stage 5 daily challenge deterministically tracks progress and resets on new date", () => {
  const ch1 = Core.getDailyChallenge("2026-12-17");
  const ch2 = Core.getDailyChallenge("2026-12-17");
  assert.deepEqual(ch1, ch2);

  let prog = Core.createDailyProgress("2026-12-17");
  for (let i = 0; i < 5; i++) {
    const res = Core.updateDailyProgress(prog, {
      dateKey: "2026-12-17",
      outcome: "win",
      difficulty: "hard",
      userChoice: "rock",
      matchWon: true,
    });
    prog = res.progress;
  }
  const finalCheck = Core.updateDailyProgress(prog, {
    dateKey: "2026-12-17",
    outcome: "draw",
    difficulty: "medium",
    userChoice: "paper",
    matchWon: false,
  });
  assert.equal(finalCheck.completed, true);

  // Rolling over to next calendar day resets progress cleanly
  const nextDay = Core.normalizeDailyProgress(prog, "2026-12-18");
  assert.equal(nextDay.wins, 0);
  assert.equal(nextDay.dateKey, "2026-12-18");
});

import { fmtClock, msOf } from "./utils.js";

export const GAME_MIN = 30;
/** Points removed each time a player leaves the browser tab while answering. */
export const PENALTY_PTS = 5;
export const LETTERS = ["A", "B", "C", "D", "E", "F"];
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = LETTERS.length;
/** "order" answers and solutions are stored as the items joined by this separator. */
export const ARROW = " → ";

/** Field of question `n` in a player's answers and in a grading document. */
export const qKey = (n) => "q" + n;

export const answerText = (q, a) => q.type === "choice"
  ? (typeof a === "number" && q.options?.[a] != null ? `${LETTERS[a]}) ${q.options[a]}` : "")
  : String(a ?? "").trim();

export const answeredCount = (questions, answers) => questions.filter((q) => answerText(q, answers?.[qKey(q.n)])).length;
export const totalPoints = (questions) => questions.reduce((s, q) => s + (q.pts || 0), 0);

/** Effective game state, using the local clock against the stored end time. */
export const gameEnded = (game, now = Date.now()) => !!game && (game.status === "ended" || (game.status === "running" && now >= msOf(game.endsAt)));
export const gameRunning = (game, now = Date.now()) => game?.status === "running" && !gameEnded(game, now);
/** "running" | "ended" | "waiting" */
export const phaseOf = (game) => gameRunning(game) ? "running" : gameEnded(game) ? "ended" : "waiting";

const PHASE_LABELS = { running: "Partita in corso", ended: "Partita conclusa", waiting: "In attesa di avvio" };
export const phaseLabel = (game) => PHASE_LABELS[phaseOf(game)];

/**
 * Players may still save answers for 60 s after the end (see firestore.rules), so per-answer results
 * and solutions are published only after this delay; the extra 30 s absorb clock drift.
 * Once every player has submitted nobody can change answers any more, so results open right away.
 */
const REVEAL_DELAY_MS = 90_000;
export const resultsOpen = (game, players = [], now = Date.now()) => gameEnded(game, now)
  && (now >= msOf(game.endsAt) + REVEAL_DELAY_MS || [...players].every((p) => p?.status === "submitted"));

export function timerText(game, now = Date.now()) {
  if (!game || game.status === "waiting") return fmtClock(GAME_MIN * 60000);
  return gameEnded(game, now) ? "00:00" : fmtClock(msOf(game.endsAt) - now);
}

import { fmtClock, msOf } from "./utils.js";
import { GAME_MIN, LETTERS } from "./variables.js";
import { ENDED, RUNNING, WAITING } from "./game-phase.js";

/** "order" answers and solutions are stored as the items joined by this separator. */
export const ARROW = " → ";

/** Field of question `n` in a player's answers and in a grading document. */
export const qKey = (n) => "q" + n;

export const choiceText = (options, index) => `${LETTERS[index]}) ${options[index]}`;

export function answerText(question, answer) {
  if (question.type !== "choice") return String(answer ?? "").trim();
  if (typeof answer !== "number" || question.options?.[answer] == null) return "";
  return choiceText(question.options, answer);
}

export const answeredCount = (questions, answers) => questions.filter((q) => answerText(q, answers?.[qKey(q.n)])).length;
export const totalPoints = (questions) => questions.reduce((s, q) => s + (q.pts || 0), 0);

export const gameEnded = (game, now = Date.now()) => !!game && (game.status === ENDED || (game.status === RUNNING && now >= msOf(game.endsAt)));
export const gameRunning = (game, now = Date.now()) => game?.status === RUNNING && !gameEnded(game, now);

export const phaseOf = (game) => gameRunning(game) ? RUNNING : gameEnded(game) ? ENDED : WAITING;

const PHASE_LABELS = { [RUNNING]: "Partita in corso", [ENDED]: "Partita conclusa", [WAITING]: "In attesa di avvio" };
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
  if (!game || game.status === WAITING) return fmtClock(GAME_MIN * 60000);
  return gameEnded(game, now) ? "00:00" : fmtClock(msOf(game.endsAt) - now);
}

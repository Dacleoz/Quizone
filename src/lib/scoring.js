// Scoring shared by every screen that shows points. Pure functions: callers pass questions, solutions,
// players and grading. Only the host page can read the solutions, so in practice it computes the rows
// (shown live on its own screens) and publishes them to games/{code}/public/board for the players.
import { ARROW, answeredCount, choiceText, qKey } from "./game.js";
import { PENALTY_PTS } from "./variables.js";
import { WAITING } from "./game-phase.js";
import { msOf, norm, plural } from "./utils.js";

const solutionFor = (solutions, n) => solutions?.find(solution => solution.n === n);

function autoCheck(question, answer, solution) {
  if (!solution) return false;
  if (question.type === "choice") return answer === solution.correct;
  if (question.type === "order") return answer === solution.order.join(ARROW);
  const text = norm(answer);
  if (!text) return false;
  const words = ` ${text} `;
  return solution.groups.every(group => group.any.some(word => words.includes(` ${norm(word)} `)));
}

export function solutionText(q, solutions) {
  const s = solutionFor(solutions, q.n);
  if (!s) return "?";
  if (q.type === "order") return s.order.join(ARROW);
  return q.type === "choice" ? choiceText(q.options, s.correct) : s.solution;
}

export function scoreOf(questions, solutions, player, grading = {}) {
  const per = questions.map((q) => {
    const key = qKey(q.n);
    const a = player.answers?.[key];
    const auto = autoCheck(q, a, solutionFor(solutions, q.n));
    const ov = grading[key];
    return { q, a, auto, ov, ok: typeof ov === "boolean" ? ov : auto };
  });
  const correct = per.filter(answer => answer.ok);
  const earned = correct.reduce((points, answer) => points + answer.q.pts, 0);
  const penalties = player.penalties || 0;
  return { per, right: correct.length, penalties, pts: earned - penalties * PENALTY_PTS };
}

/** "N collegati" / "N hanno inviato" counts shown with every leaderboard. */
export const rowStats = (rows) => ({
  connected: plural(rows.length, "collegato", "collegati"),
  sent: plural(rows.filter((r) => r.state === "final").length, "ha inviato", "hanno inviato"),
});

function finalRow(row, player, score, game, end, now) {
  const finishedAt = msOf(player.submittedAt) || msOf(game.endsAt) || now;
  return {
    ...row,
    state: "final",
    pts: score.pts,
    right: score.right,
    penalties: score.penalties,
    finishedAt,
    elapsedSec: Math.round((finishedAt - msOf(game.startedAt)) / 1000),
    ok: end ? score.per.map(answer => answer.ok) : null,
  };
}

/**
 * Leaderboard rows: final scores first (by points, then finish time), then players still answering.
 * `end` decides when unsubmitted answers count as final: the host sees it at the end time,
 * the public board only once resultsOpen(): everyone submitted, or the save tolerance has passed.
 */
export function computeRows({ game, questions, solutions, players, grading }, end) {
  const now = Date.now();
  const waiting = !game || game.status === WAITING;
  const finals = [];
  const active = [];
  for (const [uid, player] of players) {
    if (!player?.name) continue;
    const row = { uid, name: player.name, answered: answeredCount(questions, player.answers) };
    if (player.status === "submitted" || end) {
      const score = scoreOf(questions, solutions, player, grading.get(uid));
      finals.push(finalRow(row, player, score, game, end, now));
    } else {
      active.push({ ...row, state: waiting ? "waiting" : "playing" });
    }
  }
  finals.sort((a, b) => b.pts - a.pts || a.finishedAt - b.finishedAt);
  active.sort((a, b) => b.answered - a.answered || a.name.localeCompare(b.name));
  return [...finals, ...active];
}

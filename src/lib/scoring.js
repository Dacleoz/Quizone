// Scoring shared by every screen that shows points. Pure functions: callers pass questions, solutions,
// players and grading. Only the host page can read the solutions, so in practice it computes the rows
// (shown live on its own screens) and publishes them to games/{code}/public/board for the players.
import { ARROW, LETTERS, PENALTY_PTS, answeredCount, qKey } from "./game.js";
import { msOf, norm, plural } from "./utils.js";

const solFor = (solutions, n) => solutions?.find((s) => s.n === n);

function autoCheck(q, a, s) {
  if (!s) return false;
  if (q.type === "choice") return a === s.correct;
  if (q.type === "order") return a === s.order.join(ARROW);
  const t = ` ${norm(a)} `;
  // Every group ({ any: [...] }) must match at least one of its accepted words.
  return !!t.trim() && s.groups.every((g) => g.any.some((w) => t.includes(` ${norm(w)} `)));
}

export function solutionText(q, solutions) {
  const s = solFor(solutions, q.n);
  if (!s) return "?";
  if (q.type === "order") return s.order.join(ARROW);
  return q.type === "choice" ? `${LETTERS[s.correct]}) ${q.options[s.correct]}` : s.solution;
}

export function scoreOf(questions, solutions, p, grading = {}) {
  const per = questions.map((q) => {
    const a = p.answers?.[qKey(q.n)];
    const auto = autoCheck(q, a, solFor(solutions, q.n));
    const ov = grading[qKey(q.n)];
    return { q, a, auto, ov, ok: typeof ov === "boolean" ? ov : auto };
  });
  const right = per.filter((x) => x.ok);
  const penalties = p.penalties || 0;
  return { per, right: right.length, penalties, pts: right.reduce((s, x) => s + x.q.pts, 0) - penalties * PENALTY_PTS };
}

/** "N collegati" / "N hanno inviato" counts shown with every leaderboard. */
export const rowStats = (rows) => ({
  connected: plural(rows.length, "collegato", "collegati"),
  sent: plural(rows.filter((r) => r.state === "final").length, "ha inviato", "hanno inviato"),
});

/**
 * Leaderboard rows: final scores first (by points, then finish time), then players still answering.
 * `end` decides when unsubmitted answers count as final: the host sees it at the end time,
 * the public board only once resultsOpen(): everyone submitted, or the save tolerance has passed.
 */
export function computeRows({ game, questions, solutions, players, grading }, end) {
  const now = Date.now();
  const waiting = !game || game.status === "waiting";
  const list = [...players].filter(([, p]) => p?.name).map(([uid, p]) => {
    const row = { uid, name: p.name, answered: answeredCount(questions, p.answers) };
    if (p.status !== "submitted" && !end) return { ...row, state: waiting ? "waiting" : "playing" };
    const sc = scoreOf(questions, solutions, p, grading.get(uid));
    const finishedAt = msOf(p.submittedAt) || msOf(game.endsAt) || now;
    return { ...row, state: "final", pts: sc.pts, right: sc.right, penalties: sc.penalties, finishedAt, elapsedSec: Math.round((finishedAt - msOf(game.startedAt)) / 1000), ok: end ? sc.per.map((x) => x.ok) : null };
  });
  const finals = list.filter((r) => r.state === "final").sort((a, b) => b.pts - a.pts || a.finishedAt - b.finishedAt);
  const others = list.filter((r) => r.state !== "final").sort((a, b) => b.answered - a.answered || a.name.localeCompare(b.name));
  return [...finals, ...others];
}

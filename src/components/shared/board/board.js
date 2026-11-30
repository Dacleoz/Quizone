import template from "./board.html?raw";
import { html } from "../../../lib/render.js";
import { gameRunning, phaseLabel, totalPoints } from "../../../lib/game.js";
import { rowStats } from "../../../lib/scoring.js";
import { fmtTime } from "../../../lib/utils.js";

/** Click on the winner's name (data-act="winner" data-name): trophy animation, loaded on demand. */
export const winner = ({ name }) => import("../winner/winner.js").then((m) => m.default(name));

/** Leaderboard used by the public ranking (?v=ranking) and by the host's Classifica screen. */
export default ({ code, game, questions, rows, solutions = [], uid = null, openKeys }) => {
  const finals = rows.filter((r) => r.state === "final");
  const others = rows.filter((r) => r.state !== "final");
  return html(template, {
    code,
    count: questions.length,
    total: totalPoints(questions),
    phase: phaseLabel(game),
    ...rowStats(rows),
    empty: !rows.length && {
      title: "Ancora nessun concorrente",
      text: "Chi entra con il proprio nome compare qui subito, con l'avanzamento delle risposte.",
    },
    finals: finals.map((r, i) => ({ ...r, mine: r.uid === uid, rank: i + 1, first: i === 0, rankCls: i < 3 ? "r" + (i + 1) : "", time: fmtTime(r.finishedAt) })),
    othersTitle: `${gameRunning(game) ? "Stanno rispondendo" : "In sala d'attesa"} · ${others.length}`,
    others: others.map((r) => ({
      ...r, mine: r.uid === uid, waiting: r.state === "waiting",
      bar: questions.map((_, i) => ({ on: i < r.answered })),
    })),
    solutions: solutions.map((text, i) => ({ n: questions[i]?.n, text })),
    solutionsOpen: openKeys.has("solutions"),
    boardOpen: openKeys.has("board"),
  });
};

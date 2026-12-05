import template from "./game-panel.html?raw";
import { html } from "../../../lib/render.js";
import { phaseLabel, phaseOf } from "../../../lib/game.js";
import { RUNNING, WAITING } from "../../../lib/game-phase.js";
import { fmtTime, msOf } from "../../../lib/utils.js";
import { rowStats } from "../../../lib/scoring.js";
import { H } from "../state.js";

export default (rows) => {
  const phase = phaseOf(H.game);
  return html(template, {
    ...H,
    running: phase === RUNNING,
    waiting: phase === WAITING,
    cantStart: H.busy || !H.gameSolutions,
    phase: phaseLabel(H.game),
    endsAt: fmtTime(msOf(H.game.endsAt)),
    ...rowStats(rows),
  });
};

import template from "./games.html?raw";
import { html } from "../../../lib/render.js";
import { phaseOf } from "../../../lib/game.js";
import { ENDED, RUNNING, WAITING } from "../../../lib/game-phase.js";
import { H } from "../state.js";

const LABELS = { [RUNNING]: "in corso", [ENDED]: "conclusa", [WAITING]: "in attesa" };

export default () => html(template, {
  ...H,
  games: H.games.map((g) => ({ id: g.id, current: g.id === H.code, quiz: g.quizTitle, label: LABELS[phaseOf(g)] })),
});

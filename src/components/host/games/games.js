import template from "./games.html?raw";
import { html } from "../../../lib/render.js";
import { gameEnded } from "../../../lib/game.js";
import { H } from "../state.js";

const labels = { running: "in corso", ended: "conclusa", waiting: "in attesa" };

export default () => html(template, {
  ...H,
  games: H.games.map((g) => ({ id: g.id, current: g.id === H.code, quiz: g.quizTitle, label: gameEnded(g) ? labels.ended : labels[g.status] || labels.waiting })),
});

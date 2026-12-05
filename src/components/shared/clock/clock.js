import template from "./clock.html?raw";
import { html } from "../../../lib/render.js";
import { gameEnded, phaseOf, timerText } from "../../../lib/game.js";
import { RUNNING, WAITING } from "../../../lib/game-phase.js";
import { msOf } from "../../../lib/utils.js";
import { rowStats } from "../../../lib/scoring.js";

const $clock = document.getElementById("clock");
let labelFor = () => "";

/** Sticky clock bar, shown while a game runs or after it ended. `label(ended)` gives its caption; `rows`, if given, adds the connected/sent counts. */
export function renderClock(game, label, rows) {
  $clock.hidden = phaseOf(game) === WAITING;
  if ($clock.hidden) return;
  labelFor = label;
  $clock.innerHTML = html(template, { meta: rows && rowStats(rows) });
  tickClock(game);
}

/** Refresh every [data-timer] on the page and the clock colours. Called once a second. */
export function tickClock(game) {
  const now = Date.now(), ended = gameEnded(game, now);
  const text = timerText(game, now);
  document.querySelectorAll("[data-timer]").forEach((el) => { el.textContent = text; });
  const lbl = $clock.querySelector("[data-clock-lbl]");
  if (lbl) lbl.textContent = labelFor(ended);
  const left = game?.status === RUNNING ? msOf(game.endsAt) - now : Infinity;
  $clock.classList.toggle("warn", !ended && left <= 5 * 60000);
  $clock.classList.toggle("over", ended);
}

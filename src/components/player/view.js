import Sortable from "sortablejs";
import { mount, trackOpen } from "../../lib/render.js";
import { GAME_MIN } from "../../lib/variables.js";
import { saveOrder } from "./actions.js";
import { renderClock, tickClock } from "../shared/clock/clock.js";
import { P, Q, rows, playPhase } from "./state.js";
import message from "./message/message.js";
import codeForm from "./code-form/code-form.js";
import nameForm from "./name-form/name-form.js";
import lobby from "./lobby/lobby.js";
import question from "./question/question.js";
import review from "./review/review.js";
import results from "./results/results.js";
import board from "../shared/board/board.js";

const $view = document.getElementById("view");
const $subtitle = document.getElementById("subtitle");
const openKeys = new Set();
trackOpen(openKeys); // keep the leaderboard dropdowns open across re-renders
const ranking = () => board({ code: P.code, game: P.game, questions: Q(), rows: rows(), solutions: P.reveal?.solutions, uid: P.uid, openKeys });
const screens = { nocode: codeForm, notfound: codeForm, name: nameForm, lobby, question, review, results };
const preserveOnUpdate = new Set(["name", "question", "review", "nocode", "notfound"]);
let mountedKey;

function renderChrome() {
  // leaderboard (projector link ?v=ranking): game info, no clock; players: the opposite
  if (P.view === "board") $subtitle.textContent = P.status === "ready" ? `Partita ${P.code} · ${GAME_MIN} minuti` : "";
  else renderClock(P.game, (ended) => (ended ? "Tempo scaduto" : "Tempo rimasto"));
}

export function renderView(live = false) {
  const phase = playPhase();
  const key = phase === "question" ? `question:${P.idx}` : phase;
  if (live && P.view === "play" && mountedKey === key && preserveOnUpdate.has(phase)) return;
  mountedKey = key;
  const screen = P.view === "board" && P.status === "ready" ? ranking : screens[phase] || message;
  mount($view, screen(phase));
  const list = $view.querySelector("[data-sortable]");
  if (list) Sortable.create(list, { animation: 150, onEnd: () => saveOrder(list) });
  tickClock(P.game);
}

export function render(live = false) {
  renderChrome();
  renderView(live);
}

export const setSaved = (text) => { const el = $view.querySelector("[data-saved]"); if (el) el.textContent = text; };

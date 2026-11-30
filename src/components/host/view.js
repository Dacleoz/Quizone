import { html, mount } from "../../lib/render.js";
import { renderClock, tickClock } from "../shared/clock/clock.js";
import { H, Q, route, userEmail } from "./state.js";
import { computeRows, solutionText } from "./scoring.js";
import accountTpl from "./account/account.html?raw";
import navTpl from "./nav/nav.html?raw";
import deleteTpl from "./delete-game/delete-game.html?raw";
import login from "./login/login.js";
import games from "./games/games.js";
import share, { drawQr } from "./share/share.js";
import gamePanel from "./game-panel/game-panel.js";
import grading from "./grading/grading.js";
import quizzes from "./quizzes/quizzes.js";
import quizEditor from "./quiz-editor/quiz-editor.js";
import ranking from "./ranking.js";
import instructions from "./instructions/instructions.js";

const $view = document.getElementById("view");
const $account = document.getElementById("account");
const $nav = document.getElementById("nav");
const $song = document.getElementById("song");

function dashboard() {
  if (!H.game) return games();
  const rows = computeRows();
  return [
    games(),
    share(),
    gamePanel(rows),
    grading(rows),
    html("{{> solutions}}", {
      solutions: Q().map((q) => ({ n: q.n, text: solutionText(q) })),
      solutionsOpen: H.openKeys.has("solutions"),
    }),
    html(deleteTpl, H),
  ].join("");
}

const SCREENS = { "": dashboard, questionari: quizzes, editor: quizEditor, classifica: ranking, istruzioni: instructions };
const NAV = [["", "Partite"], ["questionari", "Questionari"], ["classifica", "Classifica"], ["istruzioni", "Istruzioni"]];

/**
 * `live` = called for new Firestore data. The editor (open draft) and Istruzioni do not show live data,
 * so they are not re-mounted then: typing is never interrupted and the music keeps playing.
 */
export function renderView(live = false) {
  if (!H.authReady) return;
  if (!H.isHost) return mount($view, login());
  const { screen } = route();
  if (live && (H.draft || screen === "istruzioni")) return;
  mount($view, (SCREENS[screen] || dashboard)());
  drawQr($view);
  tickClock(H.game);
}

/** Whole page. Header, nav and music change only on navigation or sign-in, so live updates skip them. */
export function render(live = false) {
  if (!live) {
    const { section } = route();
    $account.innerHTML = html(accountTpl, { email: userEmail() });
    $nav.innerHTML = H.isHost ? html(navTpl, { items: NAV.map(([s, label]) => ({ s, label, current: s === section })) }) : "";
    if (H.isHost && section === "istruzioni") $song.play().catch(() => {}); else $song.pause();
  }
  renderClock(H.isHost && H.game, () => `Partita ${H.code}`, computeRows());
  renderView(live);
}

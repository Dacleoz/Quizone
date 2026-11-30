import { html } from "../../lib/render.js";
import board from "../shared/board/board.js";
import { H, Q } from "./state.js";
import { publicRows, publicSolutions } from "./scoring.js";

/** Classifica screen: the same leaderboard the players see, computed live on this page. */
export default () => H.game
  ? board({ code: H.code, game: H.game, questions: Q(), rows: publicRows(), solutions: publicSolutions(), openKeys: H.openKeys })
  : html('<section class="card">{{> emptyState}}</section>', { title: "Nessuna partita aperta", text: "Scegli o crea una partita in Partite: la sua classifica compare qui." });

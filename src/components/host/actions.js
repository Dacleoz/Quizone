import { winner } from "../shared/board/board.js";
import { authActions } from "./login/actions.js";
import { gameActions } from "./games/actions.js";
import { quizActions } from "./quiz-editor/actions.js";

export const actions = {
  ...authActions,
  ...gameActions,
  ...quizActions,
  winner,
  copy: ({ link }, btn) => navigator.clipboard.writeText(link).then(() => {
    const label = btn.textContent;
    btn.textContent = "Link copiato";
    setTimeout(() => { btn.textContent = label; }, 1800);
  }, () => getSelection().selectAllChildren(document.querySelector(".linkbox"))),
};

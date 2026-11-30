import template from "./quizzes.html?raw";
import { html } from "../../../lib/render.js";
import { totalPoints } from "../../../lib/game.js";
import { plural } from "../../../lib/utils.js";
import { H } from "../state.js";

export default () => html(template, {
  ...H,
  empty: !H.quizzes?.length && { title: "Nessun questionario", text: "Crea il primo questionario o importa un file .json come quiz-example.json." },
  quizzes: (H.quizzes || []).map(({ id, title, list = [] }) => ({
    id, title,
    count: plural(list.length, "domanda", "domande"),
    pts: plural(totalPoints(list), "punto", "punti"),
  })),
});

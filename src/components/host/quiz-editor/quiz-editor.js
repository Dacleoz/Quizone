import template from "./quiz-editor.html?raw";
import { html } from "../../../lib/render.js";
import { LETTERS, MAX_OPTIONS, MIN_OPTIONS } from "../../../lib/variables.js";
import { plural } from "../../../lib/utils.js";
import { H, route } from "../state.js";

const TYPES = [["open", "Risposta aperta"], ["choice", "Scelta multipla"], ["order", "Ordinamento"]];

/** Draft question: every type's fields are kept, so switching type loses nothing; validate() keeps only the right ones. */
export const blank = (type, q = {}) => structuredClone({
  pts: 1, text: "", hint: "", solution: "", groups: [], options: Array(MIN_OPTIONS).fill(""), correct: 0, items: [], ...q, type,
});

/** Editable copy of a questionnaire ("nuovo" = empty one), or null while the list is loading / when not found. */
function openDraft(id) {
  if (id === "nuovo") return { title: "", list: [blank("open")] };
  const quiz = H.quizzes?.find((x) => x.id === id);
  return quiz && { title: quiz.title, list: quiz.list.map((q) => blank(q.type, q)) };
}

const lines = (v, sep) => v.split(sep).map((x) => x.trim());

/** Update the draft from an input with data-edit (data-i = question, data-o = option). The caller re-renders if needed. */
export function editField(t) {
  const { edit: f, i, o } = t.dataset, v = t.value;
  if (f === "title") return void (H.draft.title = v);
  const q = H.draft.list[i];
  if (f === "groups") q.groups = lines(v, "\n").map((line) => ({ any: lines(line, ",") }));
  else if (f === "items") q.items = lines(v, "\n");
  else if (f === "option") q.options[o] = v;
  else if (f === "correct") q.correct = Number(o);
  else q[f] = v; // type, pts, text, hint, solution
}

export default () => {
  const { id } = route();
  H.draft ??= openDraft(id);
  const list = H.draft?.list || [];
  return html(template, {
    ...H,
    loading: !H.quizzes,
    notFound: !!H.quizzes && { title: "Questionario non trovato", text: "Forse è stato eliminato. Torna all'elenco dei questionari." },
    heading: id === "nuovo" ? "Nuovo questionario" : "Modifica questionario",
    summary: plural(list.length, "domanda", "domande"),
    questions: list.map((q, i) => ({
      q, i, n: i + 1, first: i === 0, last: i === list.length - 1,
      isOpen: q.type === "open", isChoice: q.type === "choice", isOrder: q.type === "order",
      types: TYPES.map(([value, label]) => ({ value, label, selected: value === q.type })),
      groupsText: q.groups.map((g) => g.any.join(", ")).join("\n"),
      itemsText: q.items.join("\n"),
      options: q.options.map((value, o) => ({ o, value, letter: LETTERS[o], checked: o === q.correct })),
      canAdd: q.options.length < MAX_OPTIONS, canDel: q.options.length > MIN_OPTIONS,
    })),
  });
};

import { addDoc, deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { quizzesRef } from "../data.js";
import { fail, readQuizFile, validate } from "../quiz.js";
import { run } from "../run-action.js";
import { goTo, H, route } from "../state.js";
import { renderView } from "../view.js";
import { blank } from "./quiz-editor.js";

const editDraft = (edit) => (data) => {
  edit(H.draft.list, data);
  renderView();
};

export const importFile = (file) => run(async () => {
  const { title, list } = await readQuizFile(file);
  await addDoc(quizzesRef(), { title, list, updatedAt: serverTimestamp() });
}, "Questionario importato.");

export const quizActions = {
  saveQuiz: () => run(async () => {
    const { id } = route();
    const title = H.draft.title.trim();
    if (!title) fail("Dai un titolo al questionario.");
    const data = { title, list: validate(H.draft.list), updatedAt: serverTimestamp() };
    if (id === "nuovo") await addDoc(quizzesRef(), data);
    else await setDoc(doc(quizzesRef(), id), data);
    goTo("#questionari");
  }, "Questionario salvato."),
  deleteQuiz: ({ id, title }) => confirm(`Eliminare il questionario "${title}"? Le partite già create non cambiano.`)
    && run(() => deleteDoc(doc(quizzesRef(), id)), "Questionario eliminato."),
  addQ: editDraft((list, { type }) => list.push(blank(type))),
  delQ: editDraft((list, { i }) => list.splice(i, 1)),
  moveQ: editDraft((list, { i, d }) => {
    const target = Number(i) + Number(d);
    [list[i], list[target]] = [list[target], list[i]];
  }),
  addOpt: editDraft((list, { i }) => list[i].options.push("")),
  delOpt: editDraft((list, { i, o }) => {
    const q = list[i];
    q.options.splice(o, 1);
    if (q.correct >= q.options.length || q.correct > o) q.correct = Math.max(0, q.correct - 1);
  }),
};

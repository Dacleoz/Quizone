// Questionnaire model: the list of quiz-example.json (questions with their solutions),
// except that open-answer `groups` are stored as [{ any: [...] }] because Firestore rejects nested arrays.
import { MAX_OPTIONS, MIN_OPTIONS } from "../../lib/game.js";

/** Error whose message is shown as-is to the host. */
export class UserError extends Error {}
export const fail = (msg) => { throw new UserError(msg); };

const MAX_Q = 30; // firestore.rules accepts answers q1..q30
const clean = (list) => (list || []).map((x) => String(x).trim()).filter(Boolean);

/** Number the questions, keep only the fields of each type and check them. Accepts groups as arrays or { any }. */
export function validate(list) {
  if (!Array.isArray(list) || !list.length) fail("Il questionario non contiene domande.");
  if (list.length > MAX_Q) fail(`Al massimo ${MAX_Q} domande.`);
  return list.map((q, i) => {
    const where = `Domanda ${i + 1}: `;
    const hint = String(q.hint ?? "").trim();
    const base = { n: i + 1, pts: Number(q.pts), type: q.type, text: String(q.text ?? "").trim(), ...(hint && { hint }) };
    if (!base.text) fail(where + "scrivi il testo.");
    if (!Number.isInteger(base.pts) || base.pts < 0) fail(where + "i punti devono essere un numero intero.");

    if (q.type === "choice") {
      const options = (q.options || []).map((o) => String(o).trim());
      if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS || options.some((o) => !o)) {
        fail(where + `servono da ${MIN_OPTIONS} a ${MAX_OPTIONS} opzioni, tutte compilate.`);
      }
      if (!Number.isInteger(q.correct) || options[q.correct] == null) fail(where + "indica l'opzione corretta.");
      return { ...base, options, correct: q.correct };
    }
    if (q.type === "open") {
      const groups = (q.groups || []).map((g) => ({ any: clean(Array.isArray(g) ? g : g.any) })).filter((g) => g.any.length);
      if (!groups.length) fail(where + "scrivi almeno una risposta accettata.");
      return { ...base, solution: q.solution?.trim() || groups.map((g) => g.any[0]).join(", "), groups };
    }
    if (q.type === "order") {
      const items = clean(q.items);
      if (items.length < 2 || new Set(items).size !== items.length) fail(where + "servono almeno due elementi diversi, nell'ordine giusto.");
      return { ...base, items };
    }
    fail(where + 'il tipo deve essere "open", "choice" o "order".');
  });
}

/** Random order that is never the correct one (players see this, the solution keeps `items`). */
function shuffle(items) {
  const a = [...items];
  while (a.every((x, i) => x === items[i])) a.sort(() => Math.random() - 0.5);
  return a;
}

const publicQuestion = ({ n, pts, type, text, options, hint, items }) => ({
  n, pts, type, text,
  ...(options && { options }),
  ...(hint && { hint }),
  ...(items && { items: shuffle(items) }),
});

const solution = ({ n, type, correct, items, solution, groups }) =>
  type === "choice" ? { n, type, correct }
  : type === "order" ? { n, type, order: items }
  : { n, type, solution, groups };

/** Split a questionnaire into the public questions and the secret solutions copied into a game. */
export const toGame = (list) => ({ questions: list.map(publicQuestion), solutions: list.map(solution) });

/** Read a quiz .json file: { title, list } ready to be saved as a new questionnaire. */
export async function readQuizFile(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { fail("Il file non è un JSON valido."); }
  if (!Array.isArray(data?.questions)) fail('Il file non contiene un elenco "questions".');
  return { title: String(data.title || file.name.replace(/\.json$/i, "")), list: validate(data.questions) };
}

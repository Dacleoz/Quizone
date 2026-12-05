// Questionnaire model: the list of quiz-example.json (questions with their solutions),
// except that open-answer `groups` are stored as [{ any: [...] }] because Firestore rejects nested arrays.
import { MAX_OPTIONS, MIN_OPTIONS } from "../../lib/variables.js";

/** Error whose message is shown as-is to the host. */
export class UserError extends Error {}
export const fail = (msg) => { throw new UserError(msg); };

const MAX_Q = 30; // firestore.rules accepts answers q1..q30
const clean = (list) => (list || []).map((x) => String(x).trim()).filter(Boolean);

function choiceFields(question, where) {
  const options = (question.options || []).map(option => String(option).trim());
  if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS || options.some(option => !option)) {
    fail(where + `servono da ${MIN_OPTIONS} a ${MAX_OPTIONS} opzioni, tutte compilate.`);
  }
  const { correct } = question;
  if (!Number.isInteger(correct) || options[correct] == null) fail(where + "indica l'opzione corretta.");
  return { options, correct };
}

function openFields(question, where) {
  const groups = (question.groups || [])
    .map(group => ({ any: clean(Array.isArray(group) ? group : group.any) }))
    .filter(group => group.any.length);
  if (!groups.length) fail(where + "scrivi almeno una risposta accettata.");
  const solution = question.solution?.trim() || groups.map(group => group.any[0]).join(", ");
  return { solution, groups };
}

function orderFields(question, where) {
  const items = clean(question.items);
  if (items.length < 2 || new Set(items).size !== items.length) {
    fail(where + "servono almeno due elementi diversi, nell'ordine giusto.");
  }
  return { items };
}

function validateQuestion(question, index) {
  const n = index + 1;
  const where = `Domanda ${n}: `;
  const hint = String(question.hint ?? "").trim();
  const pts = Number(question.pts);
  const type = question.type;
  const text = String(question.text ?? "").trim();
  if (!text) fail(where + "scrivi il testo.");
  if (!Number.isInteger(pts) || pts < 0) fail(where + "i punti devono essere un numero intero.");

  const base = { n, pts, type, text, ...(hint && { hint }) };
  switch (type) {
    case "choice": return { ...base, ...choiceFields(question, where) };
    case "open": return { ...base, ...openFields(question, where) };
    case "order": return { ...base, ...orderFields(question, where) };
    default: fail(where + 'il tipo deve essere "open", "choice" o "order".');
  }
}

/** Number the questions and keep only the fields specific to each type. */
export function validate(list) {
  if (!Array.isArray(list) || !list.length) fail("Il questionario non contiene domande.");
  if (list.length > MAX_Q) fail(`Al massimo ${MAX_Q} domande.`);
  return list.map(validateQuestion);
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

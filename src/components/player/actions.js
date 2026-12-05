import { setDoc, updateDoc, serverTimestamp, increment } from "firebase/firestore";
import { getPlayer } from "../../lib/game-query.js";
import { ARROW, answeredCount, qKey } from "../../lib/game.js";
import { PENALTY_PTS } from "../../lib/variables.js";
import { norm, saveLocal } from "../../lib/utils.js";
import { P, Q, rows, ended, running, nameKey } from "./state.js";
import { render, renderView, setSaved } from "./view.js";

const meRef = () => getPlayer(P.code, P.uid);
const answersPatch = () => ({ answers: { ...P.answers }, answered: answeredCount(Q(), P.answers) });

export function penalize() {
  updateDoc(meRef(), { penalties: increment(1) }).catch(() => {});
  const dlg = document.getElementById("penalty");
  dlg.querySelector("[data-penalty]").textContent = PENALTY_PTS;
  if (!dlg.open) dlg.showModal();
}

export function friendly(e, fallback) {
  if (e?.code === "permission-denied") return "Operazione non consentita: la partita potrebbe essere già finita.";
  if (e?.code === "unavailable") return "Connessione assente. Riprova tra poco.";
  return fallback;
}

/* ---------- autosave: one write at a time, retried while the game runs ---------- */
let saveTimer, saving = false, savePending = false;

function scheduleSave() {
  clearTimeout(saveTimer);
  setSaved("Salvataggio…");
  saveTimer = setTimeout(flushSave, 1200);
}

async function flushSave() {
  clearTimeout(saveTimer);
  if (P.me?.status !== "playing" || !running()) return;
  if (saving) { savePending = true; return; }
  saving = true;
  try { await updateDoc(meRef(), answersPatch()); setSaved("Risposte salvate"); }
  catch { setSaved("Non salvato, riprovo…"); savePending = running(); }
  saving = false;
  if (savePending) { savePending = false; setTimeout(flushSave, 1000); }
}

export async function submit(auto) {
  if (P.me?.status !== "playing" || (P.busy && !auto)) return;
  if (!auto && ended()) return render();
  clearTimeout(saveTimer);
  P.busy = true; P.error = "";
  if (!auto) renderView();
  for (let i = 0; saving && i < 50; i++) await new Promise((r) => setTimeout(r, 100));
  try { await updateDoc(meRef(), { ...answersPatch(), status: "submitted", submittedAt: serverTimestamp() }); }
  catch (e) { if (!auto) P.error = friendly(e, "Invio non riuscito. Controlla la connessione e riprova."); }
  P.busy = false; render();
}

async function join() {
  if (P.busy) return;
  const name = P.name.trim();
  P.error = !name ? "Scrivi un nome per entrare in classifica."
    : rows().some((r) => r.uid !== P.uid && norm(r.name) === norm(name)) ? "Questo nome è già in gara: scegline un altro." : "";
  if (P.error) return renderView();
  saveLocal(nameKey(), name);
  P.busy = true; renderView();
  try { await setDoc(meRef(), { name, status: "playing", answers: {}, answered: 0, joinedAt: serverTimestamp() }); }
  catch (e) { P.error = friendly(e, "Non è stato possibile entrare. Riprova."); }
  P.busy = false; render();
}

/** Answer to the current question, saved shortly after; ignored once the game is over. */
export function setAnswer(value) {
  if (!running()) return;
  P.answers[qKey(Q()[P.idx].n)] = value;
  scheduleSave();
}

/** "order" question: the answer is the dragged list, joined by ARROW. */
export const saveOrder = (list) => setAnswer([...list.children].map((li) => li.textContent).join(ARROW));

/* ---------- navigation ---------- */
function showStep() {
  renderView();
  window.scrollTo({ top: 0 });
}

function goToQuestion(index) {
  Object.assign(P, { step: "q", idx: index, error: "" });
  showStep();
}

export function next() {
  if (P.idx !== Q().length - 1) return goToQuestion(P.idx + 1);
  Object.assign(P, { step: "review", error: "" });
  flushSave();
  showStep();
}

export const actions = {
  join,
  next,
  submit: () => submit(false),
  prev: () => goToQuestion(Math.max(0, P.idx - 1)),
  goto: ({ i }) => goToQuestion(Number(i)),
  choose: ({ i }, el) => {
    if (!running()) return;
    setAnswer(Number(i));
    el.parentElement.querySelectorAll(".opt").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
  },
};

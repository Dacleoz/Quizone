import { onIdTokenChanged } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../lib/firebase.js";
import "../../lib/xmas.js";
import { delegate, trackOpen } from "../../lib/render.js";
import { tickClock } from "../shared/clock/clock.js";
import { H } from "./state.js";
import { editField } from "./quiz-editor/quiz-editor.js";
import { render, renderView } from "./view.js";
import { startHost, stopHost, checkEnded } from "./data.js";
import { actions } from "./actions.js";
import { importFile } from "./quiz-editor/actions.js";

delegate(actions);
trackOpen(H.openKeys);
document.addEventListener("change", ({ target: t }) => {
  if (t.dataset.input === "quiz" && t.files[0]) importFile(t.files[0]);
});
document.addEventListener("input", ({ target: t }) => {
  if (!t.dataset.edit) return;
  editField(t);
  if (t.dataset.edit === "type") renderView(); // the fields depend on the question type
});
// Navigazione tra le schermate (#questionari, #classifica, #istruzioni) nella stessa pagina,
// così il calcolo dei punteggi non si interrompe mai.
addEventListener("hashchange", () => {
  Object.assign(H, { draft: null, error: "", info: "" });
  H.openKeys.delete("board"); // la classifica si apre sempre chiusa
  render();
  scrollTo({ top: 0 });
});

setInterval(() => { tickClock(H.game); checkEnded(); }, 1000);

/** Conduttore = account non anonimo con un documento in hosts/{uid}; al primo accesso lo crea (registrazione). */
async function ensureHost(user) {
  const ref = doc(db, "hosts", user.uid);
  if (!(await getDoc(ref)).exists()) await setDoc(ref, { email: user.email || "", createdAt: serverTimestamp() });
}

let seen = null;
onIdTokenChanged(auth, async (user) => {
  // Email non ancora confermata: rilegge l'account (dopo il clic sul link basta ricaricare) e aggiorna il token per le regole.
  if (user && !user.isAnonymous && !user.emailVerified) {
    await user.reload().then(() => user.emailVerified && user.getIdToken(true)).catch(() => {});
  }
  const key = user ? `${user.uid}|${user.emailVerified}` : "";
  if (key === seen) return;
  seen = key;
  const host = user && !user.isAnonymous && user.emailVerified && (await ensureHost(user).then(() => true, () => false));
  if (user !== auth.currentUser) return; // l'account è cambiato durante la lettura
  Object.assign(H, { user, isHost: !!host, authReady: true });
  host ? startHost() : stopHost();
  render();
});

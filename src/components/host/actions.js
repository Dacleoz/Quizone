import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, sendEmailVerification, signOut } from "firebase/auth";
import { doc, collection, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { auth, db } from "../../lib/firebase.js";
import { GAME_MIN, qKey } from "../../lib/game.js";
import { msOf } from "../../lib/utils.js";
import { H, route } from "./state.js";
import { render, renderView } from "./view.js";
import { selectGame, quizzesRef } from "./data.js";
import { winner } from "../shared/board/board.js";
import { UserError, fail, validate, toGame, readQuizFile } from "./quiz.js";
import { blank } from "./quiz-editor/quiz-editor.js";

/** Run a write with busy/error/info handling. */
async function run(fn, okMsg = "") {
  if (H.busy) return;
  Object.assign(H, { busy: true, error: "", info: "" });
  renderView();
  try { await fn(); H.info = okMsg; }
  catch (e) { H.error = e instanceof UserError ? e.message : `Operazione non riuscita (${e?.code || e?.message || "errore"}).`; }
  H.busy = false; render();
}

/** Change screen after an action without a hashchange event, which would clear the result message. */
function goTo(hash) {
  H.draft = null;
  history.replaceState(null, "", hash || location.pathname);
}

/** Structural change to the questionnaire being edited, then re-render the editor. */
const editDraft = (fn) => (data) => { fn(H.draft.list, data); renderView(); };

function newCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint32Array(5))].map((x) => chars[x % chars.length]).join("");
}

const gameRef = () => doc(db, "games", H.code);
const minutesFromNow = (min, from = Date.now()) => Timestamp.fromMillis(from + min * 60000);

const AUTH_ERRORS = {
  "auth/invalid-email": "L'indirizzo email non è valido.",
  "auth/invalid-credential": "Email o password non corrette.",
  "auth/wrong-password": "Email o password non corrette.",
  "auth/user-not-found": "Email o password non corrette.",
  "auth/too-many-requests": "Troppi tentativi: riprova tra qualche minuto.",
  "auth/email-already-in-use": "Esiste già un account con questa email: accedi, anche con Google.",
  "auth/weak-password": "La password deve avere almeno 6 caratteri.",
  "auth/operation-not-allowed": "Questo tipo di accesso non è attivo nel progetto Firebase.",
  "auth/popup-blocked": "Il browser ha bloccato la finestra di Google: consenti i popup e riprova.",
  "auth/account-exists-with-different-credential": "Esiste già un account con questa email: accedi con email e password.",
};
const AUTH_IGNORED = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];

/** Run a Firebase Auth call, turning its errors into messages for the host. */
async function authRun(fn, fallback) {
  try { await fn(); }
  catch (e) {
    if (AUTH_IGNORED.includes(e.code)) return;
    throw new UserError(AUTH_ERRORS[e.code] || `${fallback} (${e.code || e.message}).`);
  }
}

const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: "select_account" });

export const importFile = (file) => run(async () => {
  const { title, list } = await readQuizFile(file);
  await addDoc(quizzesRef(), { title, list, updatedAt: serverTimestamp() });
}, "Questionario importato.");

export const actions = {
  login: (_, form) => run(() => authRun(
    () => signInWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value),
    "Accesso non riuscito")),
  signup: (_, form) => run(() => {
    const { email, password, confirm } = form.elements;
    if (password.value !== confirm.value) throw new UserError("Le due password non coincidono.");
    return authRun(async () => sendEmailVerification((await createUserWithEmailAndPassword(auth, email.value.trim(), password.value)).user), "Registrazione non riuscita");
  }),
  resend: () => run(() => sendEmailVerification(auth.currentUser), "Email inviata."),
  // signInWithPopup parte subito dentro il click (run chiama fn in modo sincrono), così il popup non viene bloccato.
  google: () => run(() => authRun(() => signInWithPopup(auth, google), "Accesso con Google non riuscito")),
  authMode: ({ mode }) => { Object.assign(H, { authMode: mode, error: "", info: "" }); renderView(); },
  logout: () => signOut(auth),
  selectGame: ({ code }) => selectGame(code),
  newGame: ({ id }) => run(async () => {
    const quiz = H.quizzes.find((q) => q.id === id);
    const { questions, solutions } = toGame(quiz.list);
    let code = newCode();
    for (let i = 0; i < 5 && (await getDoc(doc(db, "games", code))).exists(); i++) code = newCode();
    await setDoc(doc(db, "games", code), { ownerId: H.user.uid, quizId: quiz.id, quizTitle: quiz.title, status: "waiting", createdAt: serverTimestamp(), durationMin: GAME_MIN, questions });
    await setDoc(doc(db, "games", code, "secret", "solutions"), { list: solutions });
    goTo("");
    selectGame(code);
  }, "Partita creata: manda il link ai giocatori."),
  startGame: () => run(() => updateDoc(gameRef(), { status: "running", startedAt: serverTimestamp(), endsAt: minutesFromNow(GAME_MIN) })),
  addFive: () => run(() => updateDoc(gameRef(), { status: "running", endsAt: minutesFromNow(5, Math.max(msOf(H.game.endsAt), Date.now())) })),
  endNow: () => run(() => updateDoc(gameRef(), { status: "ended", endsAt: Timestamp.now() })),
  grade: ({ uid, n, mode }) => {
    const cur = { ...H.grading.get(uid) };
    if (mode === "a") delete cur[qKey(n)]; else cur[qKey(n)] = mode === "y";
    const ref = doc(db, "games", H.code, "grading", uid);
    return run(() => (Object.keys(cur).length ? setDoc(ref, cur) : deleteDoc(ref)));
  },
  askDelete: () => { H.confirmDelete = true; renderView(); },
  cancelDelete: () => { H.confirmDelete = false; renderView(); },
  deleteGame: () => {
    const code = H.code;
    return run(async () => {
      for (const sub of ["players", "grading", "public", "secret"]) {
        for (const d of (await getDocs(collection(db, "games", code, sub))).docs) await deleteDoc(d.ref);
      }
      await deleteDoc(doc(db, "games", code));
      selectGame("");
    }, `Partita ${code} eliminata.`);
  },
  saveQuiz: () => run(async () => {
    const { id } = route();
    const data = { title: H.draft.title.trim() || fail("Dai un titolo al questionario."), list: validate(H.draft.list), updatedAt: serverTimestamp() };
    await (id === "nuovo" ? addDoc(quizzesRef(), data) : setDoc(doc(quizzesRef(), id), data));
    goTo("#questionari");
  }, "Questionario salvato."),
  deleteQuiz: ({ id, title }) => confirm(`Eliminare il questionario "${title}"? Le partite già create non cambiano.`)
    && run(() => deleteDoc(doc(quizzesRef(), id)), "Questionario eliminato."),
  addQ: editDraft((list, { type }) => list.push(blank(type))),
  delQ: editDraft((list, { i }) => list.splice(i, 1)),
  moveQ: editDraft((list, { i, d }) => { const j = Number(i) + Number(d); [list[i], list[j]] = [list[j], list[i]]; }),
  addOpt: editDraft((list, { i }) => list[i].options.push("")),
  delOpt: editDraft((list, { i, o }) => {
    const q = list[i];
    q.options.splice(o, 1);
    if (q.correct >= q.options.length || q.correct > o) q.correct = Math.max(0, q.correct - 1);
  }),
  winner,
  copy: ({ link }, btn) => navigator.clipboard.writeText(link).then(() => {
    const label = btn.textContent;
    btn.textContent = "Link copiato";
    setTimeout(() => { btn.textContent = label; }, 1800);
  }, () => getSelection().selectAllChildren(document.querySelector(".linkbox"))),
};

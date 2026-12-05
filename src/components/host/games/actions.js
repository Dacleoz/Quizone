import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { qKey } from "../../../lib/game.js";
import { ENDED, RUNNING, WAITING } from "../../../lib/game-phase.js";
import { GAME_MIN } from "../../../lib/variables.js";
import { getGame, getGrading, getSolutions } from "../../../lib/game-query.js";
import { msOf } from "../../../lib/utils.js";
import { selectGame } from "../data.js";
import { toGame } from "../quiz.js";
import { run } from "../run-action.js";
import { goTo, H } from "../state.js";
import { renderView } from "../view.js";

function newCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint32Array(5))].map((x) => chars[x % chars.length]).join("");
}

const minutesFromNow = (min, from = Date.now()) => Timestamp.fromMillis(from + min * 60000);

export const gameActions = {
  selectGame: ({ code }) => selectGame(code),
  newGame: ({ id }) => run(async () => {
    const quiz = H.quizzes.find((q) => q.id === id);
    const { questions, solutions } = toGame(quiz.list);
    let code = newCode();
    for (let i = 0; i < 5 && (await getDoc(getGame(code))).exists(); i++) code = newCode();
    await setDoc(getGame(code), {
      ownerId: H.user.uid,
      quizId: quiz.id,
      quizTitle: quiz.title,
      status: WAITING,
      createdAt: serverTimestamp(),
      durationMin: GAME_MIN,
      questions,
    });
    await setDoc(getSolutions(code), { list: solutions });
    goTo("");
    selectGame(code);
  }, "Partita creata: manda il link ai giocatori."),
  startGame: () => run(() => updateDoc(getGame(H.code), { status: RUNNING, startedAt: serverTimestamp(), endsAt: minutesFromNow(GAME_MIN) })),
  addFive: () => run(() => updateDoc(getGame(H.code), { status: RUNNING, endsAt: minutesFromNow(5, Math.max(msOf(H.game.endsAt), Date.now())) })),
  endNow: () => run(() => updateDoc(getGame(H.code), { status: ENDED, endsAt: Timestamp.now() })),
  grade: ({ uid, n, mode }) => {
    const overrides = { ...H.grading.get(uid) };
    const key = qKey(n);
    if (mode === "a") delete overrides[key];
    else overrides[key] = mode === "y";
    const ref = doc(getGrading(H.code), uid);
    return run(() => (Object.keys(overrides).length ? setDoc(ref, overrides) : deleteDoc(ref)));
  },
  askDelete: () => { H.confirmDelete = true; renderView(); },
  cancelDelete: () => { H.confirmDelete = false; renderView(); },
  deleteGame: () => {
    const code = H.code;
    return run(async () => {
      for (const sub of ["players", "grading", "public", "secret"]) {
        const snapshot = await getDocs(collection(getGame(code), sub));
        for (const document of snapshot.docs) await deleteDoc(document.ref);
      }
      await deleteDoc(getGame(code));
      selectGame("");
    }, `Partita ${code} eliminata.`);
  },
};

// Firestore subscriptions of the host page.
import { doc, collection, query, where, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase.js";
import { gameEnded, resultsOpen } from "../../lib/game.js";
import { loadLocal, saveLocal } from "../../lib/utils.js";
import { H } from "./state.js";
import { render, renderView } from "./view.js";
import { resetPublished, scheduleBoard } from "./scoring.js";

// Partita aperta per ultima, ricordata per account (un altro conduttore sullo stesso browser non la riapre).
const codeKey = () => `quiz2026-host-code-${H.user?.uid}`;
/** Questionari del conduttore collegato. */
export const quizzesRef = () => collection(db, "hosts", H.user.uid, "quizzes");
const docsMap = (s) => new Map(s.docs.map((d) => [d.id, d.data()]));
const docsList = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
let baseUnsubs = [], gameUnsubs = [], endedSeen = "";
const endState = () => `${gameEnded(H.game)}|${resultsOpen(H.game, H.players.values())}`;

export function onData() { render(true); scheduleBoard(); }

export function selectGame(code) {
  gameUnsubs.forEach((u) => u());
  Object.assign(H, { code, game: null, gameSolutions: null, players: new Map(), grading: new Map(), confirmDelete: false });
  H.openKeys.forEach((k) => k !== "board" && H.openKeys.delete(k));
  resetPublished();
  saveLocal(codeKey(), code);
  render();
  if (!code) return (gameUnsubs = []);
  const drop = () => H.code === code && selectGame("");
  gameUnsubs = [
    onSnapshot(doc(db, "games", code), (s) => {
      if (!s.exists() || s.data().ownerId !== H.user?.uid) return drop();
      H.game = s.data(); endedSeen = endState(); onData();
    }, drop),
    onSnapshot(collection(db, "games", code, "players"), (s) => { H.players = docsMap(s); onData(); }, () => {}),
    onSnapshot(collection(db, "games", code, "grading"), (s) => { H.grading = docsMap(s); onData(); }, () => {}),
    onSnapshot(doc(db, "games", code, "secret", "solutions"), (s) => { H.gameSolutions = s.data()?.list || null; onData(); }, () => {}),
  ];
}

/** Called once a second: re-score when the end time passes and again when results open. */
export function checkEnded() {
  const e = endState();
  if (H.game && e !== endedSeen) { endedSeen = e; onData(); }
}

export function startHost() {
  baseUnsubs.forEach((u) => u());
  baseUnsubs = [
    onSnapshot(query(quizzesRef(), orderBy("updatedAt", "desc")), (s) => {
      H.quizzes = docsList(s); renderView(true);
    }, (e) => { H.error = `Non riesco a leggere i questionari (${e.code}).`; renderView(); }),
    onSnapshot(query(collection(db, "games"), where("ownerId", "==", H.user.uid), orderBy("createdAt", "desc"), limit(12)), (s) => {
      H.games = docsList(s); renderView(true);
    }, () => {}),
  ];
  selectGame(loadLocal(codeKey()));
}

export function stopHost() {
  [...baseUnsubs, ...gameUnsubs].forEach((u) => u());
  baseUnsubs = gameUnsubs = [];
  Object.assign(H, { code: "", game: null, games: [], quizzes: null, draft: null });
}

// Host side of the scoring: binds src/lib/scoring.js to the host state and publishes the public board.
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../lib/firebase.js";
import { gameEnded, resultsOpen } from "../../lib/game.js";
import * as S from "../../lib/scoring.js";
import { H, Q } from "./state.js";

export const solutionText = (q) => S.solutionText(q, H.gameSolutions);
export const scoreOf = (uid, p) => S.scoreOf(Q(), H.gameSolutions, p, H.grading.get(uid));
export const computeRows = (end = gameEnded(H.game)) =>
  S.computeRows({ game: H.game, questions: Q(), solutions: H.gameSolutions, players: H.players, grading: H.grading }, end);

/** What the players see: rows, and solutions once results are open, as published on the public board. */
const isOpen = () => resultsOpen(H.game, H.players.values());
export const publicRows = () => computeRows(isOpen());
export const publicSolutions = () => (isOpen() ? Q().map(solutionText) : []);

/* ---------- public board + solutions reveal, written whenever something changes ---------- */
let timer, writing = false, pending = false, lastBoard = "", lastReveal = "";

export const resetPublished = () => { lastBoard = lastReveal = ""; };
export function scheduleBoard() { clearTimeout(timer); timer = setTimeout(writeBoard, 600); }

async function writeBoard() {
  if (!H.code || !H.game || !H.gameSolutions) return;
  const rows = publicRows();
  const key = H.code + JSON.stringify(rows);
  if (key !== lastBoard) {
    if (writing) { pending = true; return; }
    writing = true;
    try { await setDoc(doc(db, "games", H.code, "public", "board"), { rows, updatedAt: serverTimestamp() }); lastBoard = key; }
    catch (e) { H.error = "Classifica non aggiornata: " + (e.code || e.message); }
    writing = false;
    if (pending) { pending = false; scheduleBoard(); }
  }
  const solutions = publicSolutions();
  if (!solutions.length) return;
  const revealKey = H.code + JSON.stringify(solutions);
  if (revealKey === lastReveal) return;
  try { await setDoc(doc(db, "games", H.code, "public", "reveal"), { solutions }); lastReveal = revealKey; } catch {}
}

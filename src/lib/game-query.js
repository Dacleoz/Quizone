import { collection, doc } from "firebase/firestore";
import { db } from "./firebase.js";

export const getGames = () => collection(db, "games");
export const getGame = code => doc(getGames(), code);
export const getPlayers = code => collection(getGame(code), "players");
export const getPlayer = (code, uid) => doc(getPlayers(code), uid);
export const getGrading = code => collection(getGame(code), "grading");
export const getSolutions = code => doc(getGame(code), "secret", "solutions");
export const getBoard = code => doc(getGame(code), "public", "board");
export const getReveal = code => doc(getGame(code), "public", "reveal");

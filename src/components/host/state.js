export const H = {
  user: null, isHost: false, authReady: false, authMode: "login", busy: false, error: "", info: "",
  quizzes: null, draft: null, gameSolutions: null, games: [],
  code: "", game: null, players: new Map(), grading: new Map(),
  confirmDelete: false, openKeys: new Set(["board"]),
};

export const Q = () => H.game?.questions || [];
/** Email of the signed-in (non anonymous) account, or false. */
export const userEmail = () => !!H.user && !H.user.isAnonymous && H.user.email;
/** Screen from the URL hash: "" (Partite), #questionari, #questionari/<id> (editor), #classifica, #istruzioni. */
export function route() {
  const [section = "", id] = location.hash.slice(1).split("/");
  return { section, id, screen: section === "questionari" && id ? "editor" : section };
}
export const playerLink = () => `${location.origin}/?g=${H.code}`;

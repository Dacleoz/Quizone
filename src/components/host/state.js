export const H = {
  user: null, isHost: false, authReady: false, authMode: "login", busy: false, error: "", info: "",
  quizzes: null, draft: null, gameSolutions: null, games: [],
  code: "", game: null, players: new Map(), grading: new Map(),
  confirmDelete: false, openKeys: new Set(),
};

export const Q = () => H.game?.questions || [];
/** Email of the signed-in (non anonymous) account, or false. */
export const userEmail = () => !!H.user && !H.user.isAnonymous && H.user.email;
/** Screen from the URL hash: "" (Partite), #questionari, #questionari/<id> (editor), #classifica, #istruzioni. */
export function route() {
  const [section = "", id] = location.hash.slice(1).split("/");
  return { section, id, screen: section === "questionari" && id ? "editor" : section };
}
/** Change screen after an action without a hashchange event, which would clear the result message. */
export function goTo(hash) {
  H.draft = null;
  history.replaceState(null, "", hash || location.pathname);
}

export const playerLink = () => `${location.origin}/?g=${H.code}`;

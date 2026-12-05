import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, sendEmailVerification, signOut } from "firebase/auth";
import { auth } from "../../../lib/firebase.js";
import { UserError } from "../quiz.js";
import { run } from "../run-action.js";
import { H } from "../state.js";
import { renderView } from "../view.js";
import { AUTH_ERRORS } from "./auth-errors.js";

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

export const authActions = {
  login: (_, form) => run(() => authRun(
    () => signInWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value),
    "Accesso non riuscito")),
  signup: (_, form) => run(() => {
    const { email, password, confirm } = form.elements;
    if (password.value !== confirm.value) throw new UserError("Le due password non coincidono.");
    return authRun(async () => {
      const { user } = await createUserWithEmailAndPassword(auth, email.value.trim(), password.value);
      await sendEmailVerification(user);
    }, "Registrazione non riuscita");
  }),
  resend: () => run(() => sendEmailVerification(auth.currentUser), "Email inviata."),
  // signInWithPopup parte subito dentro il click (run chiama fn in modo sincrono), così il popup non viene bloccato.
  google: () => run(() => authRun(() => signInWithPopup(auth, google), "Accesso con Google non riuscito")),
  authMode: ({ mode }) => { Object.assign(H, { authMode: mode, error: "", info: "" }); renderView(); },
  logout: () => signOut(auth),
};

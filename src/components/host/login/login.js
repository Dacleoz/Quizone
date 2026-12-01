import template from "./login.html?raw";
import { html } from "../../../lib/render.js";
import { H, userEmail } from "../state.js";

const MODES = {
  login: {
    title: "Entra come conduttore", emailAc: "username", passwordAc: "current-password", submit: "Entra",
    switchText: "Non hai un account?", switchMode: "signup", switchLabel: "Registrati",
  },
  signup: {
    title: "Crea un account conduttore", emailAc: "email", passwordAc: "new-password", submit: "Registrati", signup: true,
    switchText: "Hai già un account?", switchMode: "login", switchLabel: "Accedi",
  },
};

export default () => {
  const email = userEmail(), verified = !!H.user?.emailVerified;
  return html(template, { ...H, ...MODES[H.authMode], wrongAccount: verified && email, unverified: !verified && email });
};

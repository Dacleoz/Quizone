import { UserError } from "./quiz.js";
import { H } from "./state.js";
import { render, renderView } from "./view.js";

/** Run a write with busy/error/info handling. */
export async function run(fn, okMsg = "") {
  if (H.busy) return;
  Object.assign(H, { busy: true, error: "", info: "" });
  renderView();
  try {
    await fn();
    H.info = okMsg;
  } catch (error) {
    H.error = error instanceof UserError ? error.message : `Operazione non riuscita (${error?.code || error?.message || "errore"}).`;
  }
  H.busy = false;
  render();
}

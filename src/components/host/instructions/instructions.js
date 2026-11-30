import { marked } from "marked";
import source from "./instructions.md?raw";

let markup; // parsed on first visit, not at page load
export default () => (markup ??= `<section class="card md">${marked.parse(source)}</section>`);

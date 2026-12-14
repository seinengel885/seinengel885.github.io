/* Startseite: Projekte erst nach der Anmeldung zeigen; Abmelden über die gemeinsame Anmeldung. */
import { abmelden, anmelden } from "./shared/js/anmeldung.js";

const person = await anmelden();
const wer = document.getElementById("who");
if (wer) wer.textContent = `Angemeldet: ${person.name}`;
document.getElementById("out")?.addEventListener("click", () => abmelden());
document.getElementById("apps")?.removeAttribute("hidden");

// Migrazione una tantum ai dati separati per conduttore.
// - assegna ownerId = <UID> a tutte le partite che non ce l'hanno;
// - unisce quiz/questions e quiz/solutions in un questionario hosts/<UID>/quizzes/<auto>.
// Rieseguibile senza danni.
//
// Uso (PowerShell):
//   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\percorso\service-account.json"
//   node scripts/migrate-owner.mjs <UID>
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const uid = process.argv[2];
if (!uid) {
  console.error("Uso: node scripts/migrate-owner.mjs <UID del conduttore>");
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: "quiz-christmas" });
const db = getFirestore();

if (!(await db.doc(`hosts/${uid}`).get()).exists) {
  console.error(`hosts/${uid} non esiste: accedi almeno una volta da /host con questo account, poi riprova.`);
  process.exit(1);
}

// 1. Partite senza proprietario.
const games = await db.collection("games").get();
const orphans = games.docs.filter((d) => !d.get("ownerId"));
for (let i = 0; i < orphans.length; i += 400) {
  const batch = db.batch();
  orphans.slice(i, i + 400).forEach((d) => batch.update(d.ref, { ownerId: uid }));
  await batch.commit();
}
console.log(`Partite assegnate: ${orphans.length} (su ${games.size}).`);

// 2. Quiz globale → questionario del conduttore (domande e soluzioni unite per numero, come in quiz-example.json).
const [qs, sols] = await Promise.all([db.doc("quiz/questions").get(), db.doc("quiz/solutions").get()]);
if (!qs.exists || !sols.exists) console.log("quiz/questions o quiz/solutions mancanti: niente da spostare.");
else {
  const solOf = new Map(sols.get("list").map((s) => [s.n, s]));
  const list = qs.get("list").map(({ items, ...q }) => {
    const s = solOf.get(q.n) || {};
    return q.type === "choice" ? { ...q, correct: s.correct }
      : q.type === "order" ? { ...q, items: s.order }
      : { ...q, solution: s.solution, groups: s.groups };
  });
  const ref = await db.collection(`hosts/${uid}/quizzes`).add({ title: "Quiz importato", list, updatedAt: new Date() });
  await Promise.all([qs.ref.delete(), sols.ref.delete()]);
  console.log(`Quiz globale spostato in hosts/${uid}/quizzes/${ref.id} ed eliminato da quiz/.`);
}

console.log("Migrazione completata.");

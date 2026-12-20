import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const location =
  process.env.LABS_DB ||
  fileURLToPath(new URL("../../data/labs.sqlite", import.meta.url));
const [command, target] = process.argv.slice(2);
if (!existsSync(location)) throw Error("Base LABS introuvable");
const db = new DatabaseSync(location);
try {
  if (command === "backup") {
    if (!target || existsSync(target))
      throw Error("Indiquez un nouveau fichier de destination");
    db.prepare("VACUUM INTO ?").run(resolve(target));
  } else if (command === "reports") {
    console.table(
      db.prepare("SELECT * FROM reports ORDER BY id DESC LIMIT 200").all(),
    );
  } else if (
    command === "inspect-message" ||
    command === "inspect-project" ||
    command === "inspect-mission"
  ) {
    const id = Number(target);
    if (!Number.isSafeInteger(id) || id < 1)
      throw Error("Identifiant invalide");
    const row =
      command === "inspect-message"
        ? db.prepare("SELECT * FROM messages WHERE id=?").get(id)
        : db
            .prepare("SELECT * FROM objects WHERE id=? AND kind=?")
            .get(id, command === "inspect-project" ? "projects" : "missions");
    if (!row) throw Error("Contenu introuvable");
    console.log(JSON.stringify(row, null, 2));
  } else if (
    [
      "remove-message",
      "unpublish-project",
      "unpublish-mission",
      "close-report",
    ].includes(command)
  ) {
    const id = Number(target);
    if (!Number.isSafeInteger(id) || id < 1)
      throw Error("Identifiant invalide");
    let result;
    if (command === "remove-message")
      result = db.prepare("DELETE FROM messages WHERE id=?").run(id);
    else if (command === "close-report")
      result = db.prepare("DELETE FROM reports WHERE id=?").run(id);
    else
      result = db
        .prepare("UPDATE objects SET public=0 WHERE id=? AND kind=?")
        .run(id, command === "unpublish-project" ? "projects" : "missions");
    if (!result.changes) throw Error("Contenu introuvable");
    console.log("Opération effectuée");
  } else
    throw Error(
      "Commandes disponibles : backup, reports, inspect-message, inspect-project, inspect-mission, remove-message, unpublish-project, unpublish-mission, close-report",
    );
} finally {
  db.close();
}

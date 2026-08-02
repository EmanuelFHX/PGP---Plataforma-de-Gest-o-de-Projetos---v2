import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, "data");
const dbPath = join(dataDir, "pgp.sqlite");

mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    deadline TEXT NOT NULL DEFAULT 'sem definição',
    phase TEXT NOT NULL DEFAULT 'Planejamento',
    team TEXT NOT NULL DEFAULT '0 membros',
    next_step TEXT NOT NULL DEFAULT 'Definir próximo marco',
    stack TEXT NOT NULL DEFAULT '[]',
    metric TEXT NOT NULL DEFAULT '',
    secondary_action TEXT NOT NULL DEFAULT 'Detalhes',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

export function parseProject(row) {
  return {
    ...row,
    progress: Number(row.progress),
    stack: JSON.parse(row.stack || "[]"),
    nextStep: row.next_step,
    secondaryAction: row.secondary_action,
  };
}

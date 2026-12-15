// Sauvegarde quotidienne base + fichiers téléversés, conservation 30 jours (CDC §5).
// Crontab : 0 3 * * *  cd /var/www/songon && node --env-file=.env scripts/backup.mjs >> logs/backup.log 2>&1
// Restauration : voir docs/TECHNIQUE.md
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dir = path.resolve(process.env.BACKUP_DIR || "./backups");
const keepDays = Number(process.env.BACKUP_KEEP_DAYS || 30);
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const target = path.join(dir, stamp);
mkdirSync(target, { recursive: true });

const url = process.env.DATABASE_URL || "";
if (url.startsWith("file:")) {
  const dbFile = path.resolve(root, "prisma", url.slice(5).split("?")[0]);
  // Copie cohérente via l'API de sauvegarde SQLite si sqlite3 est installé, sinon copie simple
  try {
    execFileSync("sqlite3", [dbFile, `.backup '${path.join(target, "db.sqlite")}'`]);
  } catch {
    cpSync(dbFile, path.join(target, "db.sqlite"));
  }
} else if (url.startsWith("postgres")) {
  execFileSync("pg_dump", ["--format=custom", `--file=${path.join(target, "db.dump")}`, url], { stdio: "inherit" });
} else {
  console.error("DATABASE_URL non reconnue");
  process.exit(1);
}

const uploads = path.resolve(process.env.UPLOAD_DIR || "./uploads");
if (existsSync(uploads)) cpSync(uploads, path.join(target, "uploads"), { recursive: true });

// Rotation
const limit = Date.now() - keepDays * 86_400_000;
for (const name of readdirSync(dir)) {
  const p = path.join(dir, name);
  if (statSync(p).mtimeMs < limit) rmSync(p, { recursive: true, force: true });
}
console.log(new Date().toISOString(), "sauvegarde OK →", target);
// Recommandé : synchroniser ensuite le dossier backups/ vers un stockage externe (rclone, S3, etc.).

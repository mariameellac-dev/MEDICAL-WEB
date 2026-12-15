// Déclenche une tâche planifiée : node scripts/cron.mjs rappels | purge
// Exemple crontab (serveur en UTC = heure d'Abidjan) :
//   0 18 * * *  cd /var/www/songon && node --env-file=.env scripts/cron.mjs rappels >> logs/cron.log 2>&1
//   30 2 * * *  cd /var/www/songon && node --env-file=.env scripts/cron.mjs purge   >> logs/cron.log 2>&1
const task = process.argv[2];
if (!["rappels", "purge"].includes(task)) {
  console.error("Usage : node scripts/cron.mjs rappels|purge");
  process.exit(1);
}
const base = (process.env.CRON_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const res = await fetch(`${base}/api/cron/${task}`, {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
});
const body = await res.text();
console.log(new Date().toISOString(), task, res.status, body);
process.exit(res.ok ? 0 : 1);

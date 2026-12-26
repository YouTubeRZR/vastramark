// Fails if a confidential credential is in the repo, its git history, or the live site.
import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const SITE = "https://youtuberzr.github.io/vastramark/";
const RULES = {
  "Supabase secret key": /sb_secret_[\w-]{10,}/g,
  "Google client secret": /GOCSPX-[\w-]{10,}/g,
  "Resend API key": /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{10,}/g,
  "Razorpay or webhook secret": /(KEY_SECRET|WEBHOOK_SECRET|API_KEY)["']?[ \t]*[=:][ \t]*["']?[A-Za-z0-9_-]{16,}/g,
  "Private key": /BEGIN [A-Z ]*PRIVATE KEY/g,
  "Database URL with password": /postgres(?:ql)?:\/\/[^\s:"']+:[^\s@"']+@/g,
};
const found = new Set();
function scan(text, where) {
  for (const [name, rule] of Object.entries(RULES)) if (text.match(rule)) found.add(`${name} in ${where}`);
  for (const jwt of text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? [])
    if (Buffer.from(jwt.split(".")[1], "base64url").toString().includes("service_role")) found.add(`Supabase service_role key in ${where}`);
}
const git = (cmd) => execSync(`git ${cmd}`, { encoding: "utf8", maxBuffer: 1 << 28 });

for (const file of git("ls-files").split("\n").filter(Boolean)) {
  if (/(^|\/)\.env($|\.)|client_secret.*\.json$|rzp.*\.csv$/i.test(file) && !file.endsWith(".example")) found.add(`Credential file committed: ${file}`);
  if (existsSync(file)) scan(readFileSync(file, "utf8"), file);
}
scan(git("log --all -p --no-color"), "git history");
const live = await fetch(SITE);
if (!live.ok) found.add(`Could not load live site (${live.status})`);
else scan(await live.text(), "live site");

if (found.size) { console.error([...found].join("\n")); process.exit(1); }
console.log("No confidential credentials found.");

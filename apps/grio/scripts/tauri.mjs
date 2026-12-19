// Lance la CLI Tauri. Sous Windows, passe par tauri.ps1 pour charger un
// environnement MSVC complet (voir ce fichier) ; ailleurs, appel direct.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const ici = dirname(fileURLToPath(import.meta.url));
const r = process.platform === "win32"
  ? spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(ici, "tauri.ps1"), ...args], { stdio: "inherit" })
  : spawnSync("npx", ["tauri", ...args], { stdio: "inherit" });
process.exit(r.status ?? 1);

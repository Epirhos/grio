#!/usr/bin/env node
/** Lancement : `grio-mcp --coffre <dossier>` (stdio). Sans option : dossier par défaut de l'app. */
import { homedir } from "node:os";
import { join } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { creerServeur } from "./serveur.js";

function coffreParDefaut(): string {
  const id = "app.grio";
  if (process.platform === "win32") return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), id, "coffre");
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", id, "coffre");
  return join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), id, "coffre");
}

const i = process.argv.indexOf("--coffre");
const dossier = i > 0 && process.argv[i + 1] ? process.argv[i + 1]! : coffreParDefaut();
await creerServeur(dossier).connect(new StdioServerTransport());

import { cpSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });

const gameSrc = join(__dirname, "game");
const gameDest = join(outputDir, "game");
if (existsSync(gameSrc)) {
  cpSync(gameSrc, gameDest, { recursive: true });
}

const screenshotsSrc = join(__dirname, "screenshots");
const screenshotsDest = join(outputDir, "screenshots");
if (existsSync(screenshotsSrc)) {
  cpSync(screenshotsSrc, screenshotsDest, { recursive: true });
} else {
  mkdirSync(screenshotsDest, { recursive: true });
}

const caps = {
  text_max_bytes: 160 * 1024,
  screenshots: {
    max: 4,
    max_bytes: 256 * 1024
  },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
};

const dossierBytes = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, "dossier.json"), dossierBytes);

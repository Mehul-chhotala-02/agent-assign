import { copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const seed = join(root, "data", "outline.seed.json");
const target = join(root, "data", "outline.json");

copyFileSync(seed, target);
console.log("Reset outline.json to the starter deck.");

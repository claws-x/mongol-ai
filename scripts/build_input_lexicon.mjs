// Usage: node scripts/build_input_lexicon.mjs PATH/lexicon.ts PATH/package/dist/index.js
// See docs/05-project/CONTINUOUS_INPUT_PILOT.md for pinned inputs.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [sourcePath, romanizer] = process.argv.slice(2);
const bytes = readFileSync(sourcePath);
const sha256 = "8e631d9f9b7c7dd288b982169ce1988c2db37daad401d8ad6f9ff10601cd91b0";
if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw Error("Unrecognized lexicon revision");
const { toScript } = await import(pathToFileURL(resolve(romanizer)));
const lines = bytes.toString("utf8").split("\n").filter((line) => /^  \{ cyrillic:/.test(line));
if (lines.length !== 236) throw Error("Unexpected curated tier size");
const entries = lines.map((line) => {
    const row = line.match(/cyrillic: '([^']+)', classical: '([^']+)', gloss: (['"])(.*?)\3/u);
    if (!row) throw Error(`Unsupported row: ${line}`);
    const [, cyrillic, classical, , gloss] = row;
    const text = toScript(classical);
    if (!/^[\u1806\u180A-\u180F\u1820-\u1842 ]+$/u.test(text)) throw Error(`Unexpected outline input: ${classical}`);
    return [classical, text, gloss, cyrillic];
});
const output = entries.map((entry) => `    ${JSON.stringify(entry)},`).join("\n");
writeFileSync(new URL("../data/input/gege-curated.mjs", import.meta.url), `// Generated from the MIT-licensed curated Gege lexicon. See LICENSE-Gege.txt.\nexport default [\n${output}\n];\n`);

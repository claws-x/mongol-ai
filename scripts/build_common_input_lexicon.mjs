import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { hasBaseAlias, hasBaseForm } from "../core/continuous_input.mjs";

const [sampleDirectory, romanizer] = process.argv.slice(2);
if (!sampleDirectory || !romanizer) throw Error("Usage: node scripts/build_common_input_lexicon.mjs SAMPLE_DIRECTORY ROMANIZER/dist/index.js");
const { fromScript } = await import(pathToFileURL(resolve(romanizer)));

const forms = new Map();
const samples = [];
// Full Mongolian runs are checked before counting. Keep spelling and attached
// controls verbatim, including narrow no-break suffix spacing.
const runPattern = /[\u1800-\u18AF\u200C\u200D\u202F\u{11660}-\u{1167F}]+/gu;
const letter = "[\\u1820-\\u1842][\\u180B-\\u180D\\u180F]?";
const wordPattern = new RegExp(`^(?:${letter})+(?:[\\u180E\\u202F](?:${letter})+)*$`, "u");
const ascii = { γ: "g", č: "ch", ǰ: "j", š: "sh", ö: "o", ü: "u", ē: "e" };
const aliasPattern = /^[a-z]+(?:-[a-z]+)*$/u;

function typingKeys(text) {
    return [...new Set(["masculine", "feminine"].flatMap((harmony) => {
        const roman = fromScript(text, harmony).replace(/[1-4.]/gu, "").replaceAll("\u202F", "-");
        const key = roman.replace(/[γčǰšöüē]/gu, (character) => ascii[character]);
        return [key, key.replaceAll("-", "")];
    }))].filter((key) => aliasPattern.test(key) && !hasBaseAlias(key));
}

function countLine(text, source) {
    const found = new Set();
    for (const [run] of text.matchAll(runPattern)) {
        // Adjacent non-Hudum letters reject the complete token.
        for (const word of run.split(/[\u1800-\u1805\u1807-\u1809\u1810-\u1819]/u)) {
            if (word.length >= 2 && word.length <= 32 && wordPattern.test(word)) found.add(word);
        }
    }
    for (const word of found) {
        let record = forms.get(word);
        if (!record) forms.set(word, record = { documents: 0, firstSource: source, crossSource: false });
        record.documents += 1;
        if (record.firstSource !== source) record.crossSource = true;
    }
}

let documents = 0;
for (let index = 0; index < 12; index += 1) {
    const start = index * 1_000_000_000 + 1_000_000;
    const size = 4_000_000;
    const end = start + size - 1;
    const bytes = readFileSync(resolve(sampleDirectory, `cmli-${index}.txt`));
    const headers = readFileSync(resolve(sampleDirectory, `cmli-${index}.headers`), "utf8");
    if (bytes.length !== size || !headers.toLowerCase().includes(`content-range: bytes ${start}-${end}/12331588731`)) {
        throw Error(`Unexpected range ${index}`);
    }
    const lines = bytes.toString("utf8").split("\n").slice(1, -1).filter((line) => line.trim());
    samples.push({ start, end, sha256: createHash("sha256").update(bytes).digest("hex"), lines: lines.length });
    documents += lines.length;
    for (const line of lines) countLine(line, index);
}
const sorted = [...forms].sort(([a, first], [b, second]) =>
    second.documents - first.documents || (a < b ? -1 : a > b ? 1 : 0));
const rows = [];
for (const [text, record] of sorted) {
    if (!record.crossSource || hasBaseForm(text)) continue;
    const keys = typingKeys(text);
    if (!keys.length) continue;
    rows.push([text, keys, record.documents]);
    if (rows.length === 10000) break;
}
if (rows.length !== 10000) throw Error(`Only ${rows.length} eligible forms`);
const output = rows.map((row) => `    ${JSON.stringify(row)},`).join("\n");
writeFileSync(new URL("../data/input/common-10000.mjs", import.meta.url),
    `// Corpus-derived wordforms from CMLI-NLP/Mongolian-pretrain-dataset (CC BY 4.0). See COMMON-10000.md.\nexport default [\n${output}\n];\n`);
const metadata = {
    source: "https://huggingface.co/datasets/CMLI-NLP/Mongolian-pretrain-dataset",
    revision: "7c2eca2414f4b39c02af0affd173ce856563c870",
    license: "CC-BY-4.0",
    sampledLines: documents,
    observedForms: forms.size,
    rows: rows.length,
    smallestLineFrequency: rows.at(-1)[2],
    samples,
};
writeFileSync(new URL("../data/input/common-10000.sources.json", import.meta.url),
    `${JSON.stringify(metadata, null, 2)}\n`);
console.log(JSON.stringify({ documents, ranges: samples.length, observedForms: forms.size, rows: rows.length, smallestLineFrequency: rows.at(-1)[2] }));

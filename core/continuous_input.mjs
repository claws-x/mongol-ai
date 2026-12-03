import curated from "../data/input/gege-curated.mjs?v=3";
import common from "../data/input/common-10000.mjs?v=4";

// Seed spellings come from the repository's Python prototype. The qana pair
// comes from Unicode 17, chapter 13, figure 13-10. This is a pilot lexicon.
const seed = [
    ["sain", "ᠰᠠᠶᠢᠨ", "好"],
    ["baina bain-a", "ᠪᠠᠶᠢᠨ\u180Eᠠ", "在"],
    ["uu", "ᠤᠤ", "吗"],
    ["bayarlala bayarlal-a", "ᠪᠠᠶᠠᠷᠯᠠᠯ\u180Eᠠ", "谢谢"],
    ["mongol monggol", "ᠮᠣᠩᠭᠣᠯ", "蒙古"],
    ["bichig bičig", "ᠪᠢᠴᠢᠭ", "文字／书"],
    ["kele", "ᠬᠡᠯᠡ", "语言"],
    ["bi", "ᠪᠢ", "我"],
    ["ta", "ᠲᠠ", "您"],
    ["ger", "ᠭᠡᠷ", "家／蒙古包"],
    ["mori", "ᠮᠣᠷᠢ", "马"],
    ["suruju", "ᠰᠤᠷᠤᠵᠤ", "学习"],
    ["yabuju", "ᠶᠠᠪᠤᠵᠤ", "走"],
    ["ireju", "ᠢᠷᠡᠵᠤ", "来"],
    ["qana", "ᠬᠠᠨᠠ", "静脉外层"],
    ["qana", "ᠬᠠᠨ\u180Eᠠ", "帐篷围壁"],
].map(([input, text, gloss]) => ({ aliases: input.split(" "), text, gloss }));

const exactIndex = new Map();
function addAlias(alias, entry) {
    const bucket = exactIndex.get(alias) ?? [];
    if (!bucket.some((item) => item.text === entry.text)) bucket.push(entry);
    exactIndex.set(alias, bucket);
}

for (const entry of seed) for (const alias of entry.aliases) addAlias(alias, entry);
const seedAliases = new Set(exactIndex.keys());
for (const [classical, text, gloss] of curated) {
    const ascii = classical.replace(/[γčǰšöüöē]/gu,
        (letter) => ({ γ: "g", č: "ch", ǰ: "j", š: "sh", ö: "o", ü: "u", ē: "e" })[letter]);
    for (const alias of new Set([classical, ascii])) {
        if (/^[\p{Script=Latin}γ]+(?:-[\p{Script=Latin}γ]+)*$/u.test(alias) && !seedAliases.has(alias)) {
            addAlias(alias, { text, gloss, glossLang: "en", source: "gege-curated" });
        }
    }
}
const baseAliases = new Set(exactIndex.keys());
const baseForms = new Set([...exactIndex.values()].flat().map(({ text }) => text));
export const hasBaseAlias = (alias) => baseAliases.has(alias);
export const hasBaseForm = (text) => baseForms.has(text);

for (const [text, keys, frequency] of common) {
    for (const key of keys) {
        if (!hasBaseAlias(key)) addAlias(key, { text, gloss: key, glossLang: "en", source: "corpus-frequency", frequency });
    }
}

const aliases = [...exactIndex.keys()].sort();
const maxAliasLength = Math.max(...aliases.map((alias) => alias.length));
export const inputLexiconStats = Object.freeze({
    upstreamRows: curated.length,
    corpusForms: common.length,
    aliases: aliases.length,
    outputForms: new Set([...exactIndex.values()].flat().map(({ text }) => text)).size,
});

function prefixCandidates(key) {
    let start = 0;
    let end = aliases.length;
    while (start < end) {
        const middle = Math.floor((start + end) / 2);
        if (aliases[middle] < key) start = middle + 1;
        else end = middle;
    }
    const results = [];
    const seen = new Set();
    for (let index = start; aliases[index]?.startsWith(key); index += 1) {
        for (const entry of exactIndex.get(aliases[index])) {
            if (seen.has(entry.text)) continue;
            seen.add(entry.text);
            const slot = results.findIndex((item) => (item.frequency ?? Infinity) < (entry.frequency ?? Infinity));
            if (slot !== -1) results.splice(slot, 0, entry);
            else if (results.length < 4) results.push(entry);
            if (results.length > 4) results.pop();
        }
    }
    return results;
}

const inputParts = /[\p{Script=Latin}γΓ][\p{Script=Latin}\p{M}γΓ]*(?:-[\p{Script=Latin}γΓ][\p{Script=Latin}\p{M}γΓ]*)*|[^\p{Script=Latin}γΓ]+/gu;

// Search complete paths in a single unspaced run, keeping only the best four
// splits at each boundary. Adding a word boundary always requires confirmation.
function segmentationCandidates(key) {
    if (key.length < 4 || key.length > 64) return [];
    const paths = Array.from({ length: key.length + 1 }, () => []);
    paths[key.length] = [{ text: "", words: [] }];
    for (let start = key.length - 2; start >= 0; start -= 1) {
        const candidates = [];
        for (let end = start + 2; end <= Math.min(key.length, start + maxAliasLength); end += 1) {
            const alias = key.slice(start, end);
            for (const entry of exactIndex.get(alias) ?? []) {
                for (const tail of paths[end]) {
                    candidates.push({ text: tail.text ? `${entry.text} ${tail.text}` : entry.text, words: [alias, ...tail.words] });
                }
            }
        }
        const unique = new Map();
        for (const item of candidates.sort((a, b) => a.words.length - b.words.length)) {
            if (!unique.has(item.text)) unique.set(item.text, item);
            if (unique.size === 4) break;
        }
        paths[start] = [...unique.values()];
    }
    return paths[0].map(({ text, words }) => ({ text, gloss: words.join(" "), source: "word-split" }));
}

export function decodeDraft(raw, { literal = false } = {}) {
    if (literal) return [{ input: raw, start: 0, end: raw.length, text: raw, status: "literal", candidates: [] }];
    // Keep source offsets in UTF-16 so editing uses the same offsets as textarea.
    const parts = Array.from(raw.matchAll(inputParts), (match) => {
        const input = match[0];
        const start = match.index;
        const part = { input, start, end: start + input.length, text: input, candidates: [] };
        if (!/^[\p{Script=Latin}γΓ]/u.test(input)) return { ...part, status: "literal" };
        const key = input.normalize("NFC").toLowerCase();
        const exact = exactIndex.get(key) ?? [];
        if (exact.length === 1) return { ...part, status: "matched", text: exact[0].text };
        const split = exact.length ? [] : segmentationCandidates(key);
        if (split.length) return { ...part, status: "ambiguous", candidates: split };
        const candidates = exact.length ? exact : prefixCandidates(key);
        return { ...part, status: exact.length ? "ambiguous" : "unknown", candidates };
    });
    // Narrow, explainable contextual ranking from the Unicode qana example.
    // Neither the cue nor the rank commits a different spelling automatically.
    for (let index = 2; index < parts.length; index += 1) {
        const part = parts[index];
        if (part.input.toLowerCase() === "qana" && /^[ \t]+$/u.test(parts[index - 1].input) &&
            parts[index - 2].text === "ᠭᠡᠷ") {
            part.candidates = [...part.candidates].reverse();
        }
    }
    return parts;
}

export function draftOutput(parts) {
    return parts.map((part) => part.text).join("");
}

export function replaceDraftPart(raw, part, replacement) {
    return raw.slice(0, part.start) + replacement + raw.slice(part.end);
}

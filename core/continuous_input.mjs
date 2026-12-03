// Seed spellings come from the repository's Python prototype. The qana pair
// comes from Unicode 17, chapter 13, figure 13-10. This is a pilot lexicon.
const entries = [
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

const inputParts = /\p{Script=Latin}[\p{Script=Latin}\p{M}]*(?:-\p{Script=Latin}[\p{Script=Latin}\p{M}]*)*|[^\p{Script=Latin}]+/gu;

export function decodeDraft(raw, { literal = false } = {}) {
    if (literal) return [{ input: raw, start: 0, end: raw.length, text: raw, status: "literal", candidates: [] }];
    // Keep source offsets in UTF-16 so editing uses the same offsets as textarea.
    return Array.from(raw.matchAll(inputParts), (match) => {
        const input = match[0];
        const start = match.index;
        const part = { input, start, end: start + input.length, text: input, candidates: [] };
        if (!/^\p{Script=Latin}/u.test(input)) return { ...part, status: "literal" };
        const key = input.normalize("NFC").toLowerCase();
        const exact = entries.filter((entry) => entry.aliases.includes(key));
        if (exact.length === 1) return { ...part, status: "matched", text: exact[0].text };
        const candidates = exact.length ? exact : entries.filter((entry) =>
            entry.aliases.some((alias) => alias.startsWith(key))).slice(0, 4);
        return { ...part, status: exact.length ? "ambiguous" : "unknown", candidates };
    });
}

export function draftOutput(parts) {
    return parts.map((part) => part.text).join("");
}

export function replaceDraftPart(raw, part, replacement) {
    return raw.slice(0, part.start) + replacement + raw.slice(part.end);
}

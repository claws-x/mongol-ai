import assert from "node:assert/strict";
import test from "node:test";
import { decodeDraft, draftOutput, inputLexiconStats, replaceDraftPart } from "../../core/continuous_input.mjs";
import common from "../../data/input/common-10000.mjs";

test("continuous typing keeps spacing and resolves common aliases with lexical MVS", () => {
    const raw = "sain  bain-a uu?\nmongol bichig";
    const parts = decodeDraft(raw);
    assert.equal(parts.map((part) => part.input).join(""), raw);
    assert.equal(draftOutput(parts), "ᠰᠠᠶᠢᠨ  ᠪᠠᠶᠢᠨ\u180Eᠠ ᠤᠤ?\nᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ");
    assert.equal(draftOutput(decodeDraft("monggol")), draftOutput(decodeDraft("mongol")));
});

test("ambiguity stays visible until the exact word span is replaced", () => {
    const raw = "🙂 ger qana, mori";
    const part = decodeDraft(raw).find((item) => item.status === "ambiguous");
    assert.deepEqual(new Set(part.candidates.map((item) => item.text)), new Set(["ᠬᠠᠨᠠ", "ᠬᠠᠨ\u180Eᠠ"]));
    assert.equal(replaceDraftPart(raw, part, part.candidates.find((item) => item.text.includes("\u180E")).text), "🙂 ger ᠬᠠᠨ\u180Eᠠ, mori");
});

test("unknown names and exact pasted code points survive without speculative conversion", () => {
    const raw = "Name-2026 ᠠ\u180C\u202Fᠤ\u200D\u200C";
    const parts = decodeDraft(raw);
    assert.equal(parts[0].status, "unknown");
    assert.equal(draftOutput(parts), raw);
});

test("raw input mode preserves mixed Latin, Mongolian, whitespace and controls without conversion", () => {
    const raw = "sain  ABC\nᠠ\u180C\u202Fᠤ\u200D\u200C";
    assert.equal(draftOutput(decodeDraft(raw, { literal: true })), raw);
});

test("curated lexicon decodes unseen compositions without changing source separators", () => {
    assert.equal(inputLexiconStats.upstreamRows, 236);
    assert.ok(inputLexiconStats.outputForms >= 230);
    assert.equal(draftOutput(decodeDraft("edur  erdem, nom!")), "ᠡᠳᠦᠷ  ᠡᠷᠳᠡᠮ, ᠨᠣᠮ!");
    assert.equal(draftOutput(decodeDraft("ǰil γaǰar")), "ᠵᠢᠯ ᠭᠠᠵᠠᠷ");
});

test("continuous unspaced input provides confirmed splits and never discards unknown tails", () => {
    const raw = "sainbainauu?";
    const [part] = decodeDraft(raw);
    assert.equal(part.status, "ambiguous");
    assert.equal(part.text, "sainbainauu");
    assert.equal(replaceDraftPart(raw, part, part.candidates[0].text), "ᠰᠠᠶᠢᠨ ᠪᠠᠶᠢᠨ\u180Eᠠ ᠤᠤ?");
    assert.equal(draftOutput(decodeDraft("sainbainauuqzx")), "sainbainauuqzx");
});

test("sentence context ranks a meaning without silently choosing it", () => {
    const [, , word] = decodeDraft("ger qana");
    assert.equal(word.candidates[0].text, "ᠬᠠᠨ\u180Eᠠ");
    assert.equal(word.status, "ambiguous");
    assert.equal(word.text, "qana");
    assert.equal(decodeDraft("ger. qana").at(-1).candidates[0].text, "ᠬᠠᠨᠠ");
});

test("10,000 distinct corpus wordforms are all reachable from the input decoder", () => {
    assert.equal(inputLexiconStats.corpusForms, 10_000);
    assert.equal(inputLexiconStats.outputForms, 10_236);
    assert.equal(new Set(common.map(([text]) => text)).size, 10_000);
    for (const [text, [key], frequency] of common) {
        assert.ok(frequency > 0);
        const [part] = decodeDraft(key);
        assert.ok(part.text === text || part.candidates.some((candidate) => candidate.text === text), key);
    }
});

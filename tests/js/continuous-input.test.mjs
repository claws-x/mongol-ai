import assert from "node:assert/strict";
import test from "node:test";
import { decodeDraft, draftOutput, replaceDraftPart } from "../../core/continuous_input.mjs";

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
    assert.deepEqual(part.candidates.map((item) => item.text), ["ᠬᠠᠨᠠ", "ᠬᠠᠨ\u180Eᠠ"]);
    assert.equal(replaceDraftPart(raw, part, part.candidates[1].text), "🙂 ger ᠬᠠᠨ\u180Eᠠ, mori");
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

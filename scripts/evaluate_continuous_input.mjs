import { readFileSync } from "node:fs";
import { decodeDraft, draftOutput, inputLexiconStats } from "../core/continuous_input.mjs";

const rows = Object.values(JSON.parse(readFileSync(
    new URL("../data/mongolian_phrases.json", import.meta.url), "utf8",
))).flat();
const results = rows.map(({ pinyin, mn }) => {
    const parts = decodeDraft(pinyin);
    const unresolved = parts.filter((item) => ["ambiguous", "unknown"].includes(item.status));
    return { pinyin, exact: draftOutput(parts) === mn, needsReview: unresolved.map(({ input }) => input) };
});
console.log(JSON.stringify({
    scope: "legacy-probe-not-native-accuracy",
    lexicon: inputLexiconStats,
    sentences: results.length,
    exact: results.filter((item) => item.exact).length,
    fullyDecoded: results.filter((item) => item.needsReview.length === 0).length,
    results,
}, null, 2));

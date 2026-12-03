import { decodeDraft, draftOutput, replaceDraftPart } from "../core/continuous_input.mjs?v=1";

const draft = document.querySelector("#draft");
const preview = document.querySelector("#preview");
const choices = document.querySelector("#choices");
const status = document.querySelector("#status");
const copy = document.querySelector("#copy");
const undo = document.querySelector("#undo");
let composing = false;
let selectionHistory = [];

function pending(parts) {
    return parts.filter((part) => part.status === "unknown" || part.status === "ambiguous");
}

function selectCandidate(part, candidate) {
    const raw = draft.value;
    const after = replaceDraftPart(raw, part, candidate.text);
    selectionHistory.push({ raw, after, start: part.start, end: part.end });
    draft.value = after;
    draft.focus();
    const caret = part.start + candidate.text.length;
    draft.setSelectionRange(caret, caret);
    render();
}

function render() {
    const parts = decodeDraft(draft.value);
    const unresolved = pending(parts);
    const output = draftOutput(parts);
    preview.textContent = output;
    copy.disabled = composing || !output.trim() || unresolved.length > 0;
    undo.disabled = composing || selectionHistory.at(-1)?.after !== draft.value;
    status.textContent = unresolved.length
        ? `${unresolved.length} 个词待处理。草稿中保留了原拼写。`
        : output.trim() ? "可以复制蒙古文" : "等待输入";
    choices.replaceChildren(...unresolved.map((part) => {
        const group = document.createElement("div");
        group.className = "choice";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.textContent = `修改 ${part.input}`;
        edit.addEventListener("click", () => {
            draft.focus();
            draft.setSelectionRange(part.start, part.end);
        });
        group.append(edit);
        for (const candidate of part.candidates) {
            const button = document.createElement("button");
            button.type = "button";
            const glyph = document.createElement("span");
            glyph.lang = "mn-Mong";
            glyph.setAttribute("data-mongol-vertical", "");
            glyph.textContent = candidate.text;
            button.append(glyph, candidate.gloss);
            button.addEventListener("click", () => selectCandidate(part, candidate));
            group.append(button);
        }
        return group;
    }));
}

draft.addEventListener("compositionstart", () => {
    composing = true;
    choices.replaceChildren();
    copy.disabled = true;
    undo.disabled = true;
});
draft.addEventListener("compositionend", () => {
    composing = false;
    render();
});
draft.addEventListener("input", (event) => {
    selectionHistory = [];
    if (!composing && !event.isComposing) render();
});
undo.addEventListener("click", () => {
    const last = selectionHistory.pop();
    if (!last || last.after !== draft.value) return;
    draft.value = last.raw;
    draft.focus();
    draft.setSelectionRange(last.start, last.end);
    render();
});
copy.addEventListener("click", async () => {
    const parts = decodeDraft(draft.value);
    if (composing || pending(parts).length) return;
    try {
        await navigator.clipboard.writeText(draftOutput(parts));
        status.textContent = "已复制蒙古文原文";
    } catch {
        status.textContent = "浏览器未允许复制，可选中预览文字后手动复制。";
    }
});
render();

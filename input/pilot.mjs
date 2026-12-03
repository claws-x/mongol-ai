import { decodeDraft, draftOutput, inputLexiconStats, replaceDraftPart } from "../core/continuous_input.mjs?v=4";

const draft = document.querySelector("#draft");
const preview = document.querySelector("#preview");
const outputField = document.querySelector("#output");
const mode = document.querySelector("#mode");
const choices = document.querySelector("#choices");
const status = document.querySelector("#status");
const copy = document.querySelector("#copy");
const undo = document.querySelector("#undo");
const download = document.querySelector("#download");
const commit = document.querySelector("#commit");
const clearSaved = document.querySelector("#clear-saved");
const taskId = document.querySelector("#task-id");
const trialTool = document.querySelector("#trial-tool");
const trialStart = document.querySelector("#trial-start");
const trialFinish = document.querySelector("#trial-finish");
const trialCancel = document.querySelector("#trial-cancel");
const trialStatus = document.querySelector("#trial-status");
const includeText = document.querySelector("#trial-include-text");
let composing = false;
let selectionHistory = [];
let trial = null;
let savedText = "";
let copyableText = "";
document.querySelector("#lexicon-count").textContent = `可输入 ${inputLexiconStats.outputForms.toLocaleString("zh-CN")} 个词形，其中 ${inputLexiconStats.corpusForms.toLocaleString("zh-CN")} 个来自公开语料。`;

function currentParts() {
    return decodeDraft(draft.value, { literal: mode.value === "literal" });
}

function announce(message) {
    if (status.textContent !== message) status.textContent = message;
}

function activationReady(parts) {
    return !composing && pending(parts).length === 0 && Boolean(draftOutput(parts).trim());
}

function withSaved(text) {
    return savedText && text ? `${savedText}\n${text}` : savedText || text;
}

function renderOutput(parts) {
    const ready = activationReady(parts);
    copyableText = withSaved(ready ? draftOutput(parts) : "");
    if (outputField.value !== copyableText) outputField.value = copyableText;
    copy.disabled = download.disabled = !copyableText;
    commit.disabled = Boolean(trial) || !ready;
    clearSaved.disabled = !savedText;
    trialFinish.disabled = !trial || !ready;
}

function downloadFile(name, mime, content) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pending(parts) {
    return parts.filter((part) => part.status === "unknown" || part.status === "ambiguous");
}

function selectCandidate(part, candidate) {
    const raw = draft.value;
    const after = replaceDraftPart(raw, part, candidate.text);
    selectionHistory.push({ raw, after, start: part.start, end: part.end });
    if (trial) trial.selections += 1;
    draft.value = after;
    draft.focus();
    const caret = part.start + candidate.text.length;
    draft.setSelectionRange(caret, caret);
    render();
    announce(`已选择 ${candidate.gloss}。${status.textContent}`);
}

function render() {
    const parts = currentParts();
    const unresolved = pending(parts);
    const output = draftOutput(parts);
    preview.textContent = withSaved(output);
    renderOutput(parts);
    undo.disabled = composing || selectionHistory.at(-1)?.after !== draft.value;
    announce(unresolved.length
        ? `${unresolved.length} 个词待处理。${savedText ? "待处理草稿暂不复制，已加入的正文仍可复制。" : "草稿中保留了原拼写。"}`
        : output.trim() ? (trial ? "可以复制，或结束本轮并下载记录。" : "可以直接复制，或加入正文后继续写。")
            : savedText ? "正文已保留，可复制或继续输入。" : "等待输入");
    choices.replaceChildren(...unresolved.map((part) => {
        const group = document.createElement("fieldset");
        group.className = "choice";
        const legend = document.createElement("legend");
        legend.textContent = `${part.input} · ${part.status === "ambiguous" ? "需要选词" : "词表未收录"}`;
        const edit = document.createElement("button");
        edit.type = "button";
        edit.textContent = `修改 ${part.input}`;
        edit.addEventListener("click", () => {
            draft.focus();
            draft.setSelectionRange(part.start, part.end);
        });
        group.append(legend, edit);
        for (const candidate of part.candidates) {
            const button = document.createElement("button");
            button.type = "button";
            const glyph = document.createElement("span");
            glyph.lang = "mn-Mong";
            glyph.setAttribute("data-mongol-vertical", "");
            glyph.textContent = candidate.text;
            const gloss = document.createElement("span");
            if (candidate.glossLang) gloss.lang = candidate.glossLang;
            gloss.textContent = candidate.gloss;
            button.append(glyph, " ", gloss);
            button.addEventListener("click", () => selectCandidate(part, candidate));
            group.append(button);
        }
        return group;
    }));
}

draft.addEventListener("compositionstart", () => {
    composing = true;
    choices.replaceChildren();
    preview.textContent = savedText;
    renderOutput([]);
    undo.disabled = true;
});
draft.addEventListener("compositionend", () => {
    composing = false;
    render();
});
draft.addEventListener("input", (event) => {
    selectionHistory = [];
    if (trial && trial.firstInput === null) trial.firstInput = performance.now();
    if (!composing && !event.isComposing) render();
});
draft.addEventListener("keydown", (event) => {
    if (composing || event.isComposing || event.key !== "Enter" || (!event.ctrlKey && !event.metaKey)) return;
    event.preventDefault();
    (choices.querySelector("button") || outputField).focus();
});
mode.addEventListener("change", render);
undo.addEventListener("click", () => {
    const last = selectionHistory.pop();
    if (composing || !last || last.after !== draft.value) return;
    if (trial) trial.undos += 1;
    draft.value = last.raw;
    draft.focus();
    draft.setSelectionRange(last.start, last.end);
    render();
});
commit.addEventListener("click", () => {
    const parts = currentParts();
    if (trial || !activationReady(parts)) return;
    savedText = withSaved(draftOutput(parts));
    draft.value = "";
    selectionHistory = [];
    draft.focus();
    render();
    announce("已加入正文。可以继续写，或复制正文。");
});
clearSaved.addEventListener("click", () => {
    if (!savedText || !window.confirm("清空已加入的正文？当前输入草稿不会被删除。")) return;
    savedText = "";
    if (composing) {
        preview.textContent = "";
        renderOutput([]);
    } else render();
    draft.focus();
    announce("已清空正文，当前草稿未改动。");
});
copy.addEventListener("click", async () => {
    const text = copyableText;
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        announce("已复制正文。");
    } catch {
        outputField.focus();
        outputField.select();
        announce("已选中可读原文，可用系统快捷键复制，或下载文本。");
    }
});
download.addEventListener("click", () => {
    if (copyableText) downloadFile("mongol-text.txt", "text/plain;charset=utf-8", copyableText);
});

function updateTrialControls() {
    trialStart.disabled = taskId.disabled = trialTool.disabled = mode.disabled = Boolean(trial);
    trialCancel.disabled = !trial;
    render();
}

trialStart.addEventListener("click", () => {
    if (composing || trial) return;
    const task = taskId.value.trim();
    if (!/^[a-z0-9_-]{1,32}$/i.test(task)) {
        trialStatus.textContent = "请填主持人给出的题号，只用英文字母、数字、短横线或下划线。";
        taskId.focus();
        return;
    }
    const tool = trialTool.value;
    mode.value = tool === "onon-mn" ? "literal" : "latin";
    trial = { task, tool, start: performance.now(), firstInput: null, selections: 0, undos: 0 };
    updateTrialControls();
    trialStatus.textContent = "计时已开始。";
    draft.focus();
});

trialCancel.addEventListener("click", () => {
    trial = null;
    updateTrialControls();
    trialStatus.textContent = "已取消计时。";
    trialStart.focus();
});

trialFinish.addEventListener("click", () => {
    const parts = currentParts();
    if (!trial || !activationReady(parts)) return;
    const text = draftOutput(parts);
    const record = {
        version: "5",
        task: trial.task,
        tool: trial.tool,
        elapsedMs: Math.round(performance.now() - trial.start),
        firstInputMs: trial.firstInput === null ? null : Math.round(trial.firstInput - trial.start),
        candidateSelections: trial.tool === "web" ? trial.selections : null,
        selectionUndos: trial.tool === "web" ? trial.undos : null,
        outputCodePointCount: [...text].length,
        ...(includeText.checked ? { text } : {}),
    };
    downloadFile(`mongol-trial-${trial.task}.json`, "application/json;charset=utf-8", JSON.stringify(record, null, 2));
    trial = null;
    updateTrialControls();
    trialStatus.textContent = "已生成本轮记录，可以从浏览器下载列表找到文件。";
    trialStart.focus();
});
render();

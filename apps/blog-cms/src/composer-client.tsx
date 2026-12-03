import { createRoot } from "react-dom/client";

import { StatefulButton } from "../../../src/components/velora/stateful-button";

type Mode = "write" | "split" | "preview";

const formats = {
  heading: ["\n## ", "", "Section heading"],
  bold: ["**", "**", "text"],
  italic: ["_", "_", "text"],
  list: ["\n- ", "", "List item"],
  link: ["[", "](https://)", "Link text"],
  code: ["\n~~~\n", "\n~~~\n", "Code"],
} as const;

export function mountComposer() {
  const form = document.querySelector<HTMLFormElement>("#article-form");
  const composer = document.querySelector<HTMLElement>("#composer");
  const textarea = document.querySelector<HTMLTextAreaElement>("#body");
  const panel = document.querySelector<HTMLElement>("#preview-panel");
  const preview = document.querySelector<HTMLElement>("#preview-content");
  const feedback = document.querySelector<HTMLElement>("#preview-status");
  const buttonSlot = document.querySelector<HTMLElement>("#velora-preview-action");
  const unsaved = document.querySelector<HTMLElement>("#composer-unsaved");
  const details = document.querySelector<HTMLDetailsElement>(".composer-publishing");
  if (!form || !composer || !textarea || !panel || !preview || !feedback || !buttonSlot || !unsaved || !details) return;

  const modes = [...composer.querySelectorAll<HTMLButtonElement>("[data-editor-mode]")];
  const toolbar = [...composer.querySelectorAll<HTMLButtonElement>("[data-markdown-format]")];
  const narrow = matchMedia("(max-width: 47rem)");
  const root = createRoot(buttonSlot);
  const editable = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=checkbox]), textarea")];
  const baseline = editable.map(field => field.value);
  const initiallyDirty = form.dataset.initialDirty === "true";
  let mode: Mode = panel.hidden ? "write" : narrow.matches ? "preview" : "split";
  let pending: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function renderMode() {
    composer!.dataset.mode = mode;
    panel!.hidden = mode === "write";
    for (const button of modes) {
      button.hidden = false;
      button.setAttribute("aria-pressed", String(button.dataset.editorMode === mode));
    }
    for (const button of toolbar) button.hidden = mode === "preview";
    root.render(
      <StatefulButton
        type="button"
        className="composer-preview-button"
        aria-controls="preview-panel"
        aria-pressed={mode === "preview"}
        successText="Preview ready"
        errorText="Retry preview"
        onClick={() => {
          setMode("preview");
          return renderPreview();
        }}
      >
        Preview
      </StatefulButton>,
    );
  }

  function setFeedback(message: string) {
    feedback!.textContent = message;
    feedback!.hidden = !message;
  }

  function setMode(next: Mode) {
    mode = next === "split" && narrow.matches ? "preview" : next;
    if (mode === "write") {
      clearTimeout(timer);
      pending?.abort();
    }
    renderMode();
  }

  async function renderPreview() {
    clearTimeout(timer);
    pending?.abort();
    const request = new AbortController();
    pending = request;
    const data = new FormData(form!);
    data.set("intent", "preview");
    setFeedback("Rendering preview…");
    try {
      const response = await fetch(form!.action, {
        method: "POST",
        body: data,
        signal: request.signal,
      });
      if (!response.ok) throw new Error("Preview request failed");
      const html = new DOMParser().parseFromString(await response.text(), "text/html");
      const safeContent = html.querySelector("#preview-content");
      if (!safeContent) throw new Error("The preview response was missing");
      if (request.signal.aborted) return;
      // The CMS Markdown renderer sanitizes this fragment before returning it.
      preview!.replaceChildren(...safeContent.childNodes);
      setFeedback("");
    } catch (error) {
      if (request.signal.aborted) return;
      setFeedback("Preview unavailable. Check your CMS session and try again.");
      throw error;
    }
  }

  function refreshInBackground() {
    void renderPreview().catch(() => { /* The preview reports the error. */ });
  }

  for (const button of modes) {
    button.addEventListener("click", () => {
      const next = button.dataset.editorMode;
      if (next !== "write" && next !== "split") return;
      setMode(next);
      if (next === "split") refreshInBackground();
    });
  }

  narrow.addEventListener("change", () => {
    if (narrow.matches && mode === "split") setMode("preview");
  });

  for (const button of toolbar) {
    button.addEventListener("click", () => {
      const format = formats[button.dataset.markdownFormat as keyof typeof formats];
      if (!format) return;
      const [prefix, suffix, placeholder] = format;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selection = textarea.value.slice(start, end) || placeholder;
      textarea.setRangeText(prefix + selection + suffix, start, end, "end");
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selection.length);
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function changed(event: Event) {
    const isDirty = initiallyDirty || editable.some((field, index) => field.value !== baseline[index]);
    const statusText = isDirty ? "Unsaved changes" : "";
    if (unsaved!.textContent !== statusText) unsaved!.textContent = statusText;
    if (mode === "write" || !(event.target instanceof HTMLElement) ||
      !event.target.matches("#title, #description, #body")) return;
    clearTimeout(timer);
    timer = setTimeout(refreshInBackground, 350);
  }
  form.addEventListener("input", changed);
  form.addEventListener("change", changed);

  form.addEventListener("invalid", event => {
    if (event.target === textarea && mode === "preview") setMode("write");
    if (event.target instanceof Node && details.contains(event.target)) details.open = true;
  }, true);

  renderMode();
}

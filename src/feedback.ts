import "./feedback.css";

function show(
  title: string,
  message: string,
  action: string,
  kind: "confirm" | "notice" | "rename" | "copy",
  initial = "",
) {
  return new Promise<string | null>((resolve) => {
    const modal = document.createElement("dialog");
    modal.className = "feedback";
    modal.setAttribute("aria-label", title);
    const add = <T extends keyof HTMLElementTagNameMap>(
      tag: T,
      content: string,
    ) => {
      const node = document.createElement(tag);
      node.textContent = content;
      modal.append(node);
      return node;
    };
    add("strong", "CodeSync");
    add("h2", title);
    add("p", message);
    const field =
      kind === "rename"
        ? add("input", "")
        : kind === "copy"
          ? add("textarea", "")
          : null;
    if (field) {
      field.value = initial;
      field.setAttribute("aria-label", title);
      field.readOnly = kind === "copy";
      if (!field.readOnly) field.maxLength = 60;
    }
    const bar = add("div", "");
    let answer: string | null = null;
    if (kind === "confirm" || kind === "rename") {
      const cancel = add("button", "Cancel");
      cancel.onclick = () => modal.close();
      bar.append(cancel);
    }
    const ok = add("button", action);
    ok.className = "accept";
    ok.onclick = () => {
      if (kind === "rename" && !field?.value.trim()) {
        field?.focus();
        return;
      }
      answer = field?.value ?? "yes";
      modal.close();
    };
    bar.append(ok);
    modal.onclose = () => {
      modal.remove();
      resolve(answer);
    };
    document.body.append(modal);
    modal.showModal();
    if (field) {
      field.focus();
      field.select();
      if (kind === "rename")
        field.onkeydown = (e) => {
          if (e.key === "Enter" && !e.isComposing) ok.click();
        };
    }
  });
}
export async function ask(title: string, message: string, action: string) {
  return (await show(title, message, action, "confirm")) !== null;
}
export function notice(message: string, title = "CodeSync update") {
  return show(title, message, "Got it", "notice");
}
export function renameRoom(initial: string) {
  return show(
    "Rename room",
    "Choose a name up to 60 characters.",
    "Save name",
    "rename",
    initial,
  );
}
export function manualCopy(title: string, value: string) {
  return show(
    title,
    "Copy the selected text with ⌘C or Ctrl+C.",
    "Done",
    "copy",
    value,
  );
}

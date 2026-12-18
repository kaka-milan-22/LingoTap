import { lang, normalizeTargetOrder, type Prefs, type Target } from "../../lib/common";
import { tr } from "../../lib/i18n";

export function createTargetOrder(current: () => Pick<Prefs, "ui" | "target">) {
  const select = document.querySelector<HTMLSelectElement>("#target")!;
  const toggle = document.getElementById("targetOrderToggle")!;
  const editor = document.getElementById("targetOrder")!;
  const hint = document.getElementById("targetOrderHint")!;
  const list = document.getElementById("targetOrderList")!;
  const reset = document.getElementById("targetOrderReset")!;
  const status = document.getElementById("targetOrderStatus")!;
  let order = normalizeTargetOrder();
  let confirmed: Target[] | undefined, pending: Target[] | undefined;
  let saving = false, failed = false;
  let drag: { id: number; from: number; to: number; row: HTMLElement } | undefined;

  function render() {
    cancelDrag();
    const { ui, target } = current();
    const focused = list.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.target
      : undefined;
    toggle.title = tr(ui, "reorderTargets");
    toggle.setAttribute("aria-label", toggle.title);
    hint.textContent = tr(ui, "targetOrderHint");
    reset.textContent = tr(ui, "resetOrder");
    status.textContent = failed ? tr(ui, "targetOrderError") : "";
    select.replaceChildren();
    list.replaceChildren();
    order.forEach((code, index) => {
      const label = lang(code, ui);
      select.add(new Option(label, code));
      const item = document.createElement("li");
      const row = document.createElement("button");
      row.type = "button";
      row.dataset.target = code;
      row.textContent = label;
      row.setAttribute("aria-describedby", hint.id);
      row.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
      if (code === target) {
        row.setAttribute("aria-current", "true");
        const check = document.createElement("span");
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        row.append(check);
      }
      row.onkeydown = (e) => {
        if (e.key === "Escape") cancelDrag();
        if (drag || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        move(index, index + (e.key === "ArrowUp" ? -1 : 1));
      };
      row.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0 || drag) return;
        row.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, from: index, to: index, row };
        row.classList.add("dragging");
      };
      item.append(row);
      list.append(item);
      if (code === focused) row.focus();
    });
    select.value = target;
  }

  function cancelDrag() {
    if (!drag) return;
    const { row, id, to } = drag;
    drag = undefined;
    row.classList.remove("dragging");
    list.children[to].removeAttribute("data-drop");
    if (row.hasPointerCapture(id)) row.releasePointerCapture(id);
  }
  list.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!(e.buttons & 1)) return cancelDrag();
    const index = Array.from(list.children).findIndex((li) => e.clientY < li.getBoundingClientRect().bottom);
    const to = index < 0 ? order.length - 1 : index;
    if (to === drag.to) return;
    list.children[drag.to].removeAttribute("data-drop");
    drag.to = to;
    if (to !== drag.from)
      list.children[to].setAttribute("data-drop", to < drag.from ? "before" : "after");
  };
  list.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const { from, to } = drag;
    cancelDrag();
    move(from, to);
  };
  list.onpointercancel = list.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) cancelDrag();
  };
  window.addEventListener("blur", cancelDrag);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= order.length) return;
    const next = order.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    void save(next);
  }
  // Serialize writes and coalesce repeated keys while keeping the UI responsive.
  async function save(next: Target[]) {
    pending = order = next;
    failed = false;
    render();
    if (saving) return;
    saving = true;
    while (pending) {
      const targetOrder = pending;
      pending = undefined;
      try {
        await chrome.storage.local.set({ targetOrder });
        confirmed = targetOrder;
      } catch {
        if (!pending) {
          failed = true;
          order = confirmed ?? normalizeTargetOrder();
          render();
        }
      }
    }
    saving = false;
  }
  toggle.onclick = () => {
    editor.hidden = !editor.hidden;
    toggle.setAttribute("aria-expanded", String(!editor.hidden));
  };
  reset.onclick = () => void save(normalizeTargetOrder());
  return {
    render,
    init(value: unknown) {
      // An onChanged event can arrive before the initial settings reply.
      if (!confirmed) confirmed = order = normalizeTargetOrder(value);
    },
    sync(value: unknown) {
      confirmed = normalizeTargetOrder(value);
      if (saving || confirmed.every((code, i) => code === order[i])) return;
      order = confirmed;
      failed = false;
      render();
    },
  };
}

import { mountTodo } from "./todo.mjs";

const DOCK_KEY = "focus-todo.dock";

export function mount(root, api) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const { signal } = api;
  const surface = doc.createElement("div");
  surface.className = "ft ft-widget";
  surface.innerHTML = `
    <button class="ft-capsule" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="ft-popover">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m2.5 5 1.5 1.5L7 3.5M10 5h7M2.5 11l1.5 1.5L7 9.5M10 11h7M10 16h7"/></svg>
      <span></span>
    </button>
    <div class="ft-popover" id="ft-popover" role="dialog" hidden></div>`;
  const capsule = surface.querySelector("button");
  const count = capsule.querySelector("span");
  const popover = surface.querySelector(".ft-popover");
  try {
    const saved = JSON.parse(win.localStorage.getItem(DOCK_KEY));
    if (saved && Number.isFinite(saved.y) && ["left", "right"].includes(saved.side)) {
      surface.dataset.side = saved.side;
      surface.style.setProperty("--ft-y", `${saved.y}%`);
    }
  } catch {
    // Position is local to this display; storage can be disabled in the browser.
  }
  root.append(surface);

  function place() {
    if (popover.hidden) return;
    const center = capsule.offsetTop + capsule.offsetHeight / 2;
    const height = popover.offsetHeight;
    const top = Math.max(8, Math.min(center - height / 2, surface.clientHeight - height - 8));
    popover.style.top = `${top}px`;
  }

  function setOpen(open, focus = true) {
    capsule.setAttribute("aria-expanded", String(open));
    popover.hidden = !open;
    if (!focus) return;
    if (open) {
      place();
      popover.querySelector("h2").focus({ preventScroll: true });
    } else {
      capsule.focus({ preventScroll: true });
    }
  }

  const dispose = mountTodo(surface, popover, api, {
    close: () => setOpen(false),
    onCount: (pending, t) => {
      const label = pending === null ? t.title : t.capsule(pending);
      capsule.title = label;
      capsule.setAttribute("aria-label", label);
      count.textContent = pending === null ? "" : pending > 99 ? "99+" : String(pending);
    },
  });
  const resize = new win.ResizeObserver(place);
  resize.observe(surface);
  resize.observe(popover);

  let drag = null;
  let suppressClick = false;
  capsule.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    capsule.setPointerCapture(event.pointerId);
  }, { signal });
  capsule.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!suppressClick && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    if (!suppressClick) setOpen(false, false);
    suppressClick = true;
    const bounds = surface.getBoundingClientRect();
    const side = event.clientX < bounds.left + bounds.width / 2 ? "left" : "right";
    const y = (event.clientY - bounds.top - capsule.offsetHeight / 2) / bounds.height * 100;
    drag.position = { side, y };
    surface.dataset.side = side;
    surface.style.setProperty("--ft-y", `${y}%`);
  }, { signal });
  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    if (drag.position) {
      try {
        win.localStorage.setItem(DOCK_KEY, JSON.stringify(drag.position));
      } catch {
        // Keep the placement for this mount when browser storage is unavailable.
      }
    }
    drag = null;
  }
  capsule.addEventListener("lostpointercapture", endDrag, { signal });
  capsule.addEventListener("click", (event) => {
    if (suppressClick && event.detail > 0) return;
    setOpen(popover.hidden);
  }, { signal });
  surface.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !popover.hidden && !event.isComposing) {
      event.stopPropagation();
      setOpen(false);
    }
  }, { signal });
  doc.addEventListener("pointerdown", (event) => {
    if (!popover.hidden && !event.composedPath().includes(surface)) setOpen(false, false);
  }, { capture: true, signal });

  return () => {
    resize.disconnect();
    dispose();
    surface.remove();
  };
}

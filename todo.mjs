const copy = {
  en: {
    title: "Focus Todo", pending: "To do", done: "Done", progress: "Tasks completed",
    draft: "New task", rename: "Edit task", add: "Add", save: "Save", cancel: "Cancel",
    edit: "Edit", remove: "Delete", close: "Close", retry: "Retry",
    emptyPending: "No tasks to do.", emptyDone: "No completed tasks yet.",
    loading: "Loading tasks…", readError: "Could not load tasks.",
    writeError: "Could not save the change. Try again.", blank: "Enter a task title.",
    capsule: (n) => `Focus Todo · ${n} to do`,
  },
  zh: {
    title: "专注待办", pending: "待办", done: "已完成", progress: "待办完成进度",
    draft: "添加一条待办…", rename: "编辑待办", add: "添加", save: "保存", cancel: "取消",
    edit: "编辑", remove: "删除", close: "关闭", retry: "重试",
    emptyPending: "没有未完成的待办。", emptyDone: "还没有已完成的待办。",
    loading: "正在读取待办…", readError: "无法读取待办。",
    writeError: "未能保存本次修改，请重试。", blank: "请输入待办内容。",
    capsule: (n) => `专注待办 · ${n} 项待办`,
  },
};

export function mountTodo(surface, container, api, { close, onCount } = {}) {
  const doc = surface.ownerDocument;
  const { signal, storage } = api;
  const card = doc.createElement("section");
  card.className = "ft-card";
  card.innerHTML = `
    <header class="ft-head">
      <h2 tabindex="-1"></h2>
      <span class="ft-total"></span>
      <button class="ft-icon" type="button" data-close hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
      </button>
    </header>
    <progress max="1" value="0" hidden></progress>
    <form class="ft-form">
      <input type="text" required maxlength="240" autocomplete="off" />
      <button class="ft-button ft-primary" type="submit"></button>
      <button class="ft-button" type="button" data-cancel hidden></button>
    </form>
    <div class="ft-segments">
      <button type="button" data-view="pending" aria-pressed="true"></button>
      <button type="button" data-view="done" aria-pressed="false"></button>
    </div>
    <div class="ft-status" aria-live="polite">
      <span></span><button type="button" class="ft-button" data-retry hidden></button>
    </div>
    <ul class="ft-rows" tabindex="-1"></ul>`;
  const row = doc.createElement("template");
  row.innerHTML = `
    <li class="ft-row">
      <label class="ft-item"><input type="checkbox" /><span></span></label>
      <button class="ft-icon" type="button" data-edit>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 12.5-.8 4.3 4.3-.8 8.6-8.6-3.5-3.5ZM11.5 5l3.5 3.5"/></svg>
      </button>
      <button class="ft-icon ft-remove" type="button" data-delete>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2M5.5 6l.7 10h7.6l.7-10M9 9v4m2-4v4"/></svg>
      </button>
    </li>`;
  container.append(card);

  const form = card.querySelector("form");
  const input = form.querySelector("input");
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector("[data-cancel]");
  const title = card.querySelector("h2");
  const closeButton = card.querySelector("[data-close]");
  const total = card.querySelector(".ft-total");
  const progress = card.querySelector("progress");
  const pendingTab = card.querySelector('[data-view="pending"]');
  const doneTab = card.querySelector('[data-view="done"]');
  const status = card.querySelector(".ft-status");
  const statusText = status.querySelector("span");
  const retry = status.querySelector("[data-retry]");
  const list = card.querySelector("ul");
  let items = null;
  let editing = null;
  let showDone = false;
  let busy = false;
  let error = "";
  let t = copy.en;

  closeButton.hidden = !close;
  if (close) closeButton.addEventListener("click", close, { signal });

  function controls() {
    card.setAttribute("aria-busy", String(busy));
    input.readOnly = busy || items === null;
    input.placeholder = editing ? t.rename : t.draft;
    input.setAttribute("aria-label", input.placeholder);
    submit.textContent = editing ? t.save : t.add;
    submit.disabled = input.readOnly;
    cancel.hidden = editing === null;
    cancel.textContent = t.cancel;
    cancel.disabled = busy;
    statusText.textContent = error ? t[error] : items === null ? t.loading : "";
    retry.hidden = error !== "readError";
    retry.textContent = t.retry;
  }

  function render() {
    title.textContent = t.title;
    closeButton.title = t.close;
    closeButton.setAttribute("aria-label", t.close);
    if (close) container.setAttribute("aria-label", t.title);
    controls();
    const focused = list.contains(list.getRootNode().activeElement);
    const rows = doc.createDocumentFragment();
    let completed = 0;
    for (const item of items ?? []) {
      if (item.done) completed += 1;
      if (item.done !== showDone) continue;
      const node = row.content.firstElementChild.cloneNode(true);
      node.dataset.id = item.id;
      node.querySelector("input").checked = item.done;
      node.querySelector("span").textContent = item.text;
      for (const [selector, label] of [["[data-edit]", t.edit], ["[data-delete]", t.remove]]) {
        const button = node.querySelector(selector);
        button.title = label;
        button.setAttribute("aria-label", `${label}: ${item.text}`);
      }
      rows.append(node);
    }
    if (items !== null && !rows.childElementCount) {
      const empty = doc.createElement("li");
      empty.className = "ft-empty";
      empty.textContent = showDone ? t.emptyDone : t.emptyPending;
      rows.append(empty);
    }
    list.replaceChildren(rows);
    if (focused) list.focus({ preventScroll: true });
    const count = items?.length ?? 0;
    const pending = count - completed;
    pendingTab.textContent = `${t.pending} ${pending}`;
    pendingTab.setAttribute("aria-pressed", String(!showDone));
    doneTab.textContent = `${t.done} ${completed}`;
    doneTab.setAttribute("aria-pressed", String(showDone));
    total.textContent = count ? `${completed}/${count}` : "";
    progress.hidden = !count;
    progress.max = count || 1;
    progress.value = completed;
    progress.setAttribute("aria-label", t.progress);
    onCount?.(items === null ? null : pending, t);
  }

  function setLocale(locale) {
    t = locale.toLowerCase().startsWith("zh") ? copy.zh : copy.en;
    input.setCustomValidity("");
    render();
  }

  function setScheme(scheme) {
    surface.dataset.scheme = scheme;
  }

  async function load() {
    busy = true;
    error = "";
    controls();
    try {
      const values = await storage.get();
      if (!signal.aborted && items === null) items = values.items ?? [];
    } catch {
      if (items === null) error = "readError";
    } finally {
      busy = false;
      if (!signal.aborted) render();
    }
  }

  async function mutate(change, onSaved) {
    if (busy || items === null) return;
    error = "";
    busy = true;
    controls();
    try {
      const values = await storage.get();
      if (signal.aborted) return;
      change(values.items ??= []);
      const saved = await storage.set(values);
      if (signal.aborted) return;
      items = saved.items;
      onSaved?.();
    } catch {
      error = "writeError";
    } finally {
      busy = false;
      if (!signal.aborted) render();
    }
  }

  function resetDraft() {
    editing = null;
    input.value = "";
    input.setCustomValidity("");
  }

  input.addEventListener("input", () => input.setCustomValidity(""), { signal });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.setCustomValidity(t.blank);
      input.reportValidity();
      return;
    }
    const id = editing;
    void mutate((next) => {
      if (id) {
        const item = next.find((item) => item.id === id);
        if (item) item.text = text;
      } else {
        next.unshift({ id: crypto.getRandomValues(new Uint32Array(4)).join("-"), text, done: false });
      }
    }, () => {
      resetDraft();
      if (!id) showDone = false;
    });
  }, { signal });
  cancel.addEventListener("click", () => {
    resetDraft();
    controls();
    input.focus();
  }, { signal });
  form.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && editing !== null && !busy) {
      event.stopPropagation();
      cancel.click();
    }
  }, { signal });
  for (const tab of [pendingTab, doneTab]) {
    tab.addEventListener("click", () => {
      showDone = tab === doneTab;
      render();
    }, { signal });
  }
  retry.addEventListener("click", load, { signal });
  list.addEventListener("change", (event) => {
    const checkbox = event.target;
    if (busy) {
      checkbox.checked = !checkbox.checked;
      return;
    }
    const id = checkbox.closest("li").dataset.id;
    const checked = checkbox.checked;
    void mutate((next) => {
      const item = next.find((item) => item.id === id);
      if (item) item.done = checked;
    });
  }, { signal });
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || busy) return;
    const id = button.closest("li").dataset.id;
    if (button.hasAttribute("data-edit")) {
      editing = id;
      input.value = items.find((item) => item.id === id).text;
      input.setCustomValidity("");
      controls();
      input.focus();
      input.select();
    } else {
      void mutate((next) => {
        const index = next.findIndex((item) => item.id === id);
        if (index >= 0) next.splice(index, 1);
      }, () => {
        if (editing === id) resetDraft();
      });
    }
  }, { signal });

  setLocale(api.locale);
  setScheme(api.colorScheme);
  const unwatch = storage.onChange((values) => {
    items = values.items ?? [];
    error = "";
    if (!busy) render();
  });
  const unlocale = api.onLocaleChange(setLocale);
  const unscheme = api.onColorSchemeChange(setScheme);
  void load();
  return () => {
    unwatch();
    unlocale();
    unscheme();
    card.remove();
  };
}

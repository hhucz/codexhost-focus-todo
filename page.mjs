import { mountTodo } from "./todo.mjs";

export function mount(root, api) {
  const surface = root.ownerDocument.createElement("div");
  surface.className = "ft ft-page";
  root.append(surface);
  const dispose = mountTodo(surface, surface, api);
  return () => {
    dispose();
    surface.remove();
  };
}

/** DOM helpers that only write when a value changed, so update() can run every frame. */
const memo = new WeakMap<Element, Map<string, string>>();
function changed(el: Element, key: string, value: string): boolean {
  let seen = memo.get(el);
  if (!seen) memo.set(el, (seen = new Map()));
  if (seen.get(key) === value) return false;
  seen.set(key, value);
  return true;
}
export function setText(el: Element, value: string): void {
  if (changed(el, 'text', value)) el.textContent = value;
}
export function setHtml(el: Element, value: string): void {
  if (changed(el, 'html', value)) el.innerHTML = value;
}
export function setStyle(el: HTMLElement, name: string, value: string): void {
  if (changed(el, `style:${name}`, value)) el.style.setProperty(name, value);
}
export function setAttr(el: Element, name: string, value: string): void {
  if (changed(el, `attr:${name}`, value)) el.setAttribute(name, value);
}
export function setClass(el: Element, name: string, on: boolean): void {
  if (changed(el, `class:${name}`, String(on))) el.classList.toggle(name, on);
}
export function show(el: HTMLElement, on: boolean): void {
  if (el.hidden === on) el.hidden = !on;
}
export const percent = (v: number): string => `${(Math.round(v * 1000) / 10).toFixed(1)}%`;

/** Builds one element from markup. `ref` finds a child by data-ref. */
export function build<T extends HTMLElement = HTMLElement>(html: string): { el: T; ref: <R extends HTMLElement = HTMLElement>(name: string) => R } {
  const holder = document.createElement('template');
  holder.innerHTML = html.trim();
  const el = holder.content.firstElementChild as T;
  const found = new Map<string, HTMLElement>();
  return {
    el,
    ref: <R extends HTMLElement>(name: string) => {
      const known = found.get(name);
      if (known) return known as R;
      const child = el.dataset.ref === name ? el : el.querySelector<R>(`[data-ref="${name}"]`);
      if (!child) throw new Error(`No element with data-ref ${name}`);
      found.set(name, child);
      return child as R;
    },
  };
}

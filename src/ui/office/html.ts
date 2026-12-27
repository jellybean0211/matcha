/** Escaping template tag and a small DOM patcher, so a redraw keeps focus, scroll and half-finished clicks. */
import type { Command } from './uiState';

export class Html { constructor(readonly text: string) {} }
export type Part = Html | string | number | boolean | null | undefined | Part[];
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function render(p: Part): string {
  if (p === null || p === undefined || typeof p === 'boolean') return '';
  if (Array.isArray(p)) return p.map(render).join('');
  return p instanceof Html ? p.text : escape(String(p));
}
export const h = (strings: TemplateStringsArray, ...parts: Part[]): Html =>
  new Html(strings.reduce((out, s, i) => out + s + (i < parts.length ? render(parts[i]) : ''), ''));
/** Runs a command when the element is clicked. */
export const on = (command: Command): Html => h`data-cmd="${JSON.stringify(command)}"`;
export const off = (disabled: boolean): Html => new Html(disabled ? 'disabled' : '');

const parser = document.createElement('template');
const keyOf = (n: Node) => (n instanceof Element ? n.getAttribute('data-key') : null);
function patchNode(from: Node, to: Node): void {
  if (from instanceof Element && to instanceof Element) {
    for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
    for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
    patchChildren(from, to);
    if (from instanceof HTMLSelectElement && from.dataset.value !== undefined) from.value = from.dataset.value;
  } else if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
}
function patchChildren(from: Node, to: Node): void {
  const next = [...to.childNodes];
  next.forEach((node, i) => {
    const old = from.childNodes[i];
    if (!old) from.appendChild(node);
    else if (old.nodeType !== node.nodeType || old.nodeName !== node.nodeName || keyOf(old) !== keyOf(node)) from.replaceChild(node, old);
    else patchNode(old, node);
  });
  while (from.childNodes.length > next.length) from.removeChild(from.lastChild!);
}
export function patch(target: Element, html: Html): void {
  parser.innerHTML = html.text;
  patchChildren(target, parser.content);
  target.querySelectorAll<HTMLSelectElement>('select[data-value]').forEach((s) => { if (s.value !== s.dataset.value) s.value = s.dataset.value!; });
}

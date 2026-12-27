export type Tone = 'plain' | 'good' | 'bad';
export function createToasts() {
  const el = document.createElement('div');
  el.className = 'toasts';
  el.setAttribute('role', 'status');
  const live: { el: HTMLElement; text: string; left: number }[] = [];
  return {
    el,
    clear() { live.length = 0; el.replaceChildren(); },
    add(text: string, tone: Tone = 'plain', seconds = 3.2) {
      const same = live.find((t) => t.text === text);
      if (same) { same.left = seconds; return; }
      const row = document.createElement('p');
      row.className = `toast is-${tone}`;
      row.textContent = text;
      el.append(row);
      live.push({ el: row, text, left: seconds });
      if (live.length > 3) live.shift()!.el.remove();
    },
    update(dt: number) {
      for (let i = live.length - 1; i >= 0; i--) if ((live[i].left -= dt) <= 0) live.splice(i, 1)[0].el.remove();
    },
  };
}

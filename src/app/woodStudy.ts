import { HABITS, type Habit } from "../core/specimen.ts";
import { WoodStock } from "../core/woodStock.ts";
import type { PlantGraph } from "../core/types.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

const forms = {
  shelf: ["Low shelf", "Over the water"],
  fork: ["High fork", "Room beneath"],
  elbow: ["Returning elbow", "An open window"],
} as const;
export const woodName = (habit: Habit) => forms[habit][0];

/** Project the actual unseated points. All three drawings share a scale and
 * baseline. Turning the paper preview never edits the plant. */
function drawing(graph: PlantGraph, angle: number, small = false) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = (p: { x: number; z: number }) => c * p.x + s * p.z;
  const branches = [...graph.branches.values()];
  const extents = branches.flatMap(b => b.points.map(x));
  const centre = (Math.max(...extents) + Math.min(...extents)) / 2;
  const paths = branches.map(b => {
    let arc = 0;
    return b.restLengths.map((length, i) => {
      const at = (j: number) => {
        const p = b.points[j];
        return [(100 + 31 * (x(p) - centre)).toFixed(2), (207 - 31 * (p.y - KENZAN_BASE.y)).toFixed(2)].join(" ");
      };
      const fraction = arc / b.activeLength;
      arc += length;
      const width = Math.max(small ? 3.6 : .72, b.radius * 60 * (1 - .72 * fraction));
      return `<path d="M${at(i)}L${at(i + 1)}" stroke-width="${width.toFixed(2)}"/>`;
    }).join("");
  }).join("");
  return `<svg viewBox="0 0 200 218" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round">${paths}</svg>`;
}

export class WoodStudy {
  readonly stock = new WoodStock(KENZAN_BASE);
  habit: Habit | undefined = "shelf";
  private readonly button: HTMLButtonElement;
  private readonly dialog: HTMLDialogElement;
  private readonly source: HTMLButtonElement;
  private readonly original: HTMLTemplateElement;
  private view = 0;

  constructor(root: HTMLElement, signal: AbortSignal, private readonly pause: () => void, chosen: () => void) {
    this.source = root.querySelector<HTMLButtonElement>("#selected-cutting")!;
    this.original = root.querySelector<HTMLTemplateElement>("#material-template-bare-branch")!;
    const button = this.button = document.createElement("button");
    button.type = "button";
    button.id = "wood-open";
    button.textContent = "Forms";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "Choose a bare branch form");
    this.source.after(button);
    const dialog = this.dialog = document.createElement("dialog");
    dialog.id = "wood-study";
    dialog.setAttribute("aria-labelledby", "wood-title");
    dialog.innerHTML = `
      <div class="wood-header">
        <div><span>Living Line &nbsp; / &nbsp; Bare branch</span><h1 id="wood-title">Choose a cutting</h1></div>
        <button type="button" class="icon-button" aria-label="Close" data-close>×</button>
      </div>
      <div class="wood-options">${HABITS.map((h, i) => `
        <button type="button" data-wood="${h}"><span>0${i + 1}</span><i></i>
          <strong>${woodName(h)}</strong><small>${forms[h][1]}</small>
        </button>`).join("")}</div>
      <div class="wood-footer"><button type="button" id="wood-turn" aria-pressed="false">Turn drawings</button>
      <button type="button" data-wood="original">Original branch</button></div>
      <p>Drag your cutting to the pins. Choose its bark in Studio → Botanical tones. This study has its own Garden.</p>`;
    root.append(dialog);
    signal.addEventListener("abort", () => { dialog.remove(); button.remove(); }, { once: true });
    button.addEventListener("click", () => this.open(), { signal });
    dialog.querySelector("[data-close]")!.addEventListener("click", () => dialog.close(), { signal });
    const turn = dialog.querySelector<HTMLButtonElement>("#wood-turn")!;
    turn.addEventListener("click", () => {
      this.view = this.view ? 0 : 1.15;
      turn.setAttribute("aria-pressed", String(Boolean(this.view)));
      this.draw();
    }, { signal });
    for (const choice of dialog.querySelectorAll<HTMLButtonElement>("[data-wood]")) {
      choice.addEventListener("click", () => {
        this.habit = HABITS.find(h => h === choice.dataset.wood);
        dialog.close();
        chosen();
        this.source.focus({ preventScroll: true });
      }, { signal });
    }
  }

  open() {
    this.pause();
    this.draw();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-wood]')?.focus({ preventScroll: true });
  }

  private draw() {
    for (const h of HABITS) {
      const choice = this.dialog.querySelector<HTMLButtonElement>(`[data-wood="${h}"]`)!;
      choice.setAttribute("aria-pressed", String(this.habit === h));
      choice.querySelector("i")!.innerHTML = drawing(this.stock.offer(h), this.view);
    }
    this.dialog.querySelector('[data-wood="original"]')!.setAttribute("aria-pressed", String(!this.habit));
  }

  sync(active: boolean, enabled: boolean, dragging: boolean) {
    this.button.hidden = !active;
    this.button.disabled = !enabled || dragging;
    if (!active || dragging || !enabled) return;
    const name = this.source.querySelector<HTMLElement>(".material-name")!;
    if (!this.habit) {
      if (name.dataset.wood) this.source.replaceChildren(this.original.content.cloneNode(true));
      return;
    }
    const graph = this.stock.offer(this.habit);
    if (name.dataset.wood === graph.specimen!.key) return;
    this.source.setAttribute("aria-label", "Drag " + woodName(this.habit) + " to the pins");
    name.dataset.wood = graph.specimen!.key;
    name.textContent = woodName(this.habit);
    const icon = this.source.querySelector("svg")!;
    icon.outerHTML = drawing(graph, 0, true).replace("<svg ", '<svg class="wood-profile" ');
  }
}

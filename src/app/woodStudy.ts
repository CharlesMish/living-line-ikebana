import { FRUIT_OFFSET } from "../core/berryTwigV2.ts";
import { BERRY_HABITS, HABITS, type GrowthHabit } from "../core/specimen.ts";
import { sampleBranch } from "../core/arcLength.ts";
import { add, scale } from "../core/math.ts";
import { WoodStock } from "../core/woodStock.ts";
import type { PlantGraph } from "../core/types.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

const forms = {
  four: ["Last Four", "At the far tip"],
  ladder: ["Red Ladder", "Three rising sprays"],
  rain: ["Rainfall", "Over the rim"],
  shelf: ["Low shelf", "Over the water"],
  fork: ["High fork", "Room beneath"],
  elbow: ["Returning elbow", "An open window"],
} as const;
export const woodName = (habit: GrowthHabit) => forms[habit][0];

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
  const fruit = [...graph.organs.values()].map(o => {
    const f = sampleBranch(graph.branches.get(o.branchId)!, o.distance);
    const p = add(f.position, scale(f.tangent, FRUIT_OFFSET*o.scale));
    return `<circle cx="${100+31*(x(p)-centre)}" cy="${207-31*(p.y-KENZAN_BASE.y)}" r="${(small?5.7:3.65)*o.scale}" fill="#a72f24" stroke="#7c251c" stroke-width=".55"/>`;
  }).join("");
  return `<svg viewBox="0 0 200 218" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round">${paths}${fruit}</svg>`;
}

export class WoodStudy {
  readonly stock = new WoodStock(KENZAN_BASE);
  private readonly selected: Record<string,GrowthHabit | undefined> = { "bare-branch":"shelf", "berry-twig":"four" };
  readonly initialMaterial: "bare-branch" | "berry-twig";
  private material: "bare-branch" | "berry-twig";
  private get habits(): readonly GrowthHabit[] { return this.material === "berry-twig" ? BERRY_HABITS : HABITS; }
  private get habit() { return this.selected[this.material]; }
  formFor(id:string) {
    if (id === "bare-branch" || (id === "berry-twig" && this.fruiting)) return this.selected[id];
  }
  private readonly button: HTMLButtonElement;
  private readonly dialog: HTMLDialogElement;
  private readonly source: HTMLButtonElement;
  private readonly originals: Record<string,HTMLTemplateElement>;
  private view = 0;

  constructor(root: HTMLElement, signal: AbortSignal, private readonly pause: () => void, chosen: () => void, private readonly fruiting = false) {
    this.material = this.initialMaterial = fruiting ? "berry-twig" : "bare-branch";
    this.source = root.querySelector<HTMLButtonElement>("#selected-cutting")!;
    this.originals = {
      "bare-branch":root.querySelector<HTMLTemplateElement>("#material-template-bare-branch")!,
      "berry-twig":root.querySelector<HTMLTemplateElement>("#material-template-berry-twig")!,
    };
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
        this.selected[this.material] = this.habits.find(h => h === choice.dataset.wood);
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
    const fruit = this.material === "berry-twig";
    this.dialog.querySelector(".wood-header span")!.textContent = "Living Line  /  " + (fruit ? "Berry twig" : "Bare branch");
    this.dialog.querySelector('[data-wood="original"]')!.textContent = fruit ? "Original twig" : "Original branch";
    this.dialog.querySelector("p")!.textContent = fruit
      ? "Drag a cutting to the pins. In Prune, touch a berry to snip its stem. This study has its own Garden."
      : "Drag your cutting to the pins. Choose its bark in Studio → Botanical tones. This study has its own Garden.";
    const choices = this.dialog.querySelectorAll<HTMLButtonElement>(".wood-options button");
    for (const [i,h] of this.habits.entries()) {
      const choice = choices[i];
      choice.dataset.wood = h;
      choice.querySelector("strong")!.textContent = woodName(h);
      choice.querySelector("small")!.textContent = forms[h][1];
      choice.setAttribute("aria-pressed", String(this.habit === h));
      choice.querySelector("i")!.innerHTML = drawing(this.stock.offer(h), this.view);
    }
    this.dialog.querySelector('[data-wood="original"]')!.setAttribute("aria-pressed", String(!this.habit));
  }

  sync(material: string, enabled: boolean, dragging: boolean) {
    const active = material === "bare-branch" || (this.fruiting && material === "berry-twig");
    if (active) this.material = material;
    this.button.setAttribute("aria-label", this.material === "berry-twig" ? "Choose a berry twig form" : "Choose a bare branch form");
    this.button.hidden = !active;
    this.button.disabled = !enabled || dragging;
    if (!active || dragging || !enabled) return;
    const name = this.source.querySelector<HTMLElement>(".material-name")!;
    if (!this.habit) {
      if (name.dataset.wood) {
        const original = this.originals[this.material];
        this.source.replaceChildren(original.content.cloneNode(true));
        this.source.setAttribute("aria-label","Drag " + original.dataset.materialLabel + " to the pins");
      }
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

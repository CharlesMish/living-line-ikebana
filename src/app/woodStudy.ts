import { FRUIT_OFFSET } from "../core/berryTwigV2.ts";
import { BERRY_HABITS, HABITS, LEAFY_HABITS, FERN_HABITS, SILVER_HABITS, FERN_V3, type GrowthHabit } from "../core/specimen.ts";
import { sampleMaterialFrame } from "../core/frames.ts";
import { add, scale } from "../core/math.ts";
import { WoodStock } from "../core/woodStock.ts";
import type { PlantGraph } from "../core/types.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

const greens = ["leafy-shoot", "fern-frond", "silver-seed"] as const;
const families = {
  "bare-branch": { label: "Bare branch", original: "branch", habits: HABITS },
  "berry-twig": { label: "Berry twig", original: "twig", habits: BERRY_HABITS },
  "leafy-shoot": { label: "Leafy shoot", original: "shoot", habits: LEAFY_HABITS },
  "fern-frond": { label: "Fern frond", original: "fern", habits: FERN_HABITS },
  "silver-seed": { label: "Silver seed", original: "spray", habits: SILVER_HABITS },
} as const;
type Family = keyof typeof families;
const forms = {
  reach: ["Sun Reach", "High and open"],
  bower: ["Green Bower", "Two spreading arms"],
  bud: ["First Flush", "A tender tip"],
  plume: ["Plume", "Tall and tapering"],
  cascade: ["Waterfall", "A broken arch"],
  crozier: ["Fiddlehead", "Still uncurling"],
  moon: ["Moonrise", "A crown of nine"],
  drift: ["Crosswind", "Six leaning discs"],
  remnant: ["Last Light", "Two among spent stalks"],
  four: ["Last Four", "At the far tip"],
  ladder: ["Red Ladder", "Three rising sprays"],
  rain: ["Rainfall", "Over the rim"],
  shelf: ["Low shelf", "Over the water"],
  fork: ["High fork", "Room beneath"],
  elbow: ["Returning elbow", "An open window"],
} as const;
export const woodName = (habit: GrowthHabit | "four-flowers" | "reed") => habit === "reed" ? "Reed" : habit === "four-flowers" ? "Blossom spray" : forms[habit][0];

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
  const organs = [...graph.organs.values()].map(o => {
    const f = sampleMaterialFrame(graph.branches.get(o.branchId)!, o.distance);
    if (o.kind !== "berry") {
      const fern = graph.generatorVersion === FERN_V3, disc = o.kind === "seedpod";
      const axis = add(scale(f.binormal, Math.cos(o.spin)), scale(f.normal, -Math.sin(o.spin)));
      const loc = (t: number, w: number) => {
        const p = add(f.position, scale(add(scale(f.tangent, t), scale(axis, w)), o.scale));
        return [(100 + 31 * (x(p) - centre)).toFixed(2), (207 - 31 * (p.y - KENZAN_BASE.y)).toFixed(2)].join(" ");
      };
      if (fern) {
        const ribs = Array.from({length: 7}, (_, i) => {
          const t = .045 + i * .133, w = .17 * Math.sin(.81 + i * .34);
          return [-1,1].map(d => `M${loc(t,0)}L${loc(t+.14,w*d)}`).join("");
        }).join("");
        return `<path stroke="#496438" stroke-width="${small ? 3.9 : 1.75}" d="M${loc(0,0)}L${loc(1.10,0)}${ribs}"/>`;
      }
      const len = disc ? .69 : 1.12, w = disc ? .326 : .35;
      return `<path fill="${disc ? "#e4dcbd" : "#768957"}" stroke="${disc ? "#978260" : "#48613d"}"
        stroke-width="${small ? 2.4 : .85}" d="M${loc(0,0)}C${loc(.14*len,w)} ${loc(.85*len,w)} ${loc(len,0)}
        C${loc(.85*len,-w)} ${loc(.14*len,-w)} ${loc(0,0)}Z M${loc(0,0)}L${loc(.9*len,0)}"/>`;
    }
    const p = add(f.position, scale(f.tangent, FRUIT_OFFSET*o.scale));
    return `<circle cx="${100+31*(x(p)-centre)}" cy="${207-31*(p.y-KENZAN_BASE.y)}" r="${(small?5.7:3.65)*o.scale}" fill="#a72f24" stroke="#7c251c" stroke-width=".55"/>`;
  }).join("");
  return `<svg viewBox="0 0 200 218" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round">${paths}${organs}</svg>`;
}

export class WoodStudy {
  readonly stock = new WoodStock(KENZAN_BASE);
  private readonly selected: Record<Family, GrowthHabit | undefined> = {
    "bare-branch":"shelf", "berry-twig":"four", "leafy-shoot":"reach", "fern-frond":"plume", "silver-seed":"moon",
  };
  readonly initialMaterial: Family;
  private material: Family;
  private browsing: Family;
  private get habit() { return this.selected[this.material]; }
  private enabled(id: string): id is Family {
    return id === "bare-branch" || (this.fruiting && id === "berry-twig") ||
      (this.quiet && greens.some(f => f === id));
  }
  formFor(id:string) {
    if (this.enabled(id)) return this.selected[id];
  }
  private readonly button: HTMLButtonElement;
  private readonly dialog: HTMLDialogElement;
  private readonly source: HTMLButtonElement;
  private readonly originals: Record<string,HTMLTemplateElement>;
  private view = 0;

  constructor(root: HTMLElement, signal: AbortSignal, private readonly pause: () => void, chosen: (id: Family) => void, private readonly fruiting = false, private readonly quiet = false) {
    this.browsing = this.material = this.initialMaterial = quiet ? "leafy-shoot" : fruiting ? "berry-twig" : "bare-branch";
    this.source = root.querySelector<HTMLButtonElement>("#selected-cutting")!;
    this.originals = Object.fromEntries(Object.keys(families).map(id =>
      [id,root.querySelector<HTMLTemplateElement>("#material-template-" + id)!]));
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
      <div id="green-families" role="group" aria-label="Botanical material" hidden>${greens.map(f =>
        `<button type="button" data-greens="${f}">${families[f].label}</button>`).join("")}</div>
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
    for (const family of greens) {
      dialog.querySelector<HTMLButtonElement>(`[data-greens="${family}"]`)!.addEventListener("click", () => {
        this.browsing = family;
        this.draw();
      }, { signal });
    }
    const turn = dialog.querySelector<HTMLButtonElement>("#wood-turn")!;
    turn.addEventListener("click", () => {
      this.view = this.view ? 0 : 1.15;
      turn.setAttribute("aria-pressed", String(Boolean(this.view)));
      this.draw();
    }, { signal });
    for (const choice of dialog.querySelectorAll<HTMLButtonElement>("[data-wood]")) {
      choice.addEventListener("click", () => {
        this.selected[this.browsing] = families[this.browsing].habits.find(h => h === choice.dataset.wood);
        dialog.close();
        chosen(this.browsing);
        this.source.focus({ preventScroll: true });
      }, { signal });
    }
  }

  open() {
    this.pause();
    this.browsing = this.material;
    this.draw();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-wood]')?.focus({ preventScroll: true });
  }

  private draw() {
    const { habits, label, original } = families[this.browsing];
    const green = greens.some(family => family === this.browsing);
    const tabs = this.dialog.querySelector<HTMLElement>("#green-families")!;
    tabs.hidden = !green;
    for (const tab of tabs.querySelectorAll<HTMLButtonElement>("button")) {
      tab.setAttribute("aria-pressed", String(this.browsing === tab.dataset.greens));
    }
    this.dialog.querySelector(".wood-header span")!.textContent = "Living Line  /  " + (green ? "Quiet greens" : label);
    this.dialog.querySelector('[data-wood="original"]')!.textContent = "Original " + original;
    this.dialog.querySelector("p")!.textContent = green
      ? "Choose a form, then drag it to the pins. Tap Forms to see the next cutting. This study has its own Garden."
      : this.browsing === "berry-twig"
        ? "Drag a cutting to the pins. In Prune, touch a berry to snip its stem. This study has its own Garden."
        : "Drag your cutting to the pins. Choose its bark in Studio → Botanical tones. This study has its own Garden.";
    const choices = this.dialog.querySelectorAll<HTMLButtonElement>(".wood-options button");
    for (const [i,h] of habits.entries()) {
      const choice = choices[i];
      choice.dataset.wood = h;
      choice.querySelector("strong")!.textContent = woodName(h);
      choice.querySelector("small")!.textContent = forms[h][1];
      choice.setAttribute("aria-pressed", String(this.selected[this.browsing] === h));
      choice.querySelector("i")!.innerHTML = drawing(this.stock.offer(h), this.view);
    }
    this.dialog.querySelector('[data-wood="original"]')!.setAttribute("aria-pressed", String(!this.selected[this.browsing]));
  }

  sync(material: string, enabled: boolean, dragging: boolean) {
    const active = this.enabled(material);
    if (active) this.material = material;
    this.button.setAttribute("aria-label", "Choose a " + families[this.material].label.toLowerCase() + " form");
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

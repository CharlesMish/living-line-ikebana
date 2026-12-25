import type { ReedSpecimen, ReedStock } from "../core/reed.ts";
import { REED_SETS, reedSize } from "../core/trayReed.ts";
import type { CanonicalPlantGraph } from "../core/types.ts";
import type { BotanicalTones } from "../presentation/botanicalTones.ts";
import { FlowerPortraits } from "../presentation/flowerPortrait.ts";
import { flowerLabel, type FlowerTray } from "./flowerTray.ts";

type Family = "blossom-spray" | "reed";
const sizes = { short: "Short", original: "Middle", tall: "Tall" };
const mixedSlot = { short: 0, original: 1, tall: 2 };
const startOf = (set: ReedStock) => REED_SETS.indexOf(set) * 3;

function lean(g: CanonicalPlantGraph, degrees: number) {
  const a = degrees * Math.PI / 180;
  const tip = g.branches[0].points.at(-1)!;
  const offset = (tip.x * Math.cos(a) - tip.z * Math.sin(a)) / tip.y;
  return Math.abs(offset) < .09 ? "Upright" : offset < 0 ? "Leans left" : "Leans right";
}

function grouping(g: CanonicalPlantGraph) {
  const arms = g.branches.filter(b => b.kind === "lateral").sort((a,b) => a.parentDistance - b.parentDistance);
  const pair = arms.findIndex(arm => g.branches.filter(b => b.parentId === arm.id).length === 2);
  return arms.length === 2 ? "Two pairs" : ["Low pair", "Middle pair", "High pair"][pair];
}

/** Trace the offered centreline with a readable stroke, on a common baseline.
 * The small marks are shared height references, never bend or cut handles. */
function reedPortrait(g: CanonicalPlantGraph, degrees: number) {
  const a = degrees * Math.PI / 180;
  const path = g.branches[0].points.map((p,i) =>
    (i ? "L" : "M") + (50 + 17 * (p.x * Math.cos(a) - p.z * Math.sin(a))).toFixed(2)
      + " " + (116 - 17 * p.y).toFixed(2)).join(" ");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 122">'
    + '<path d="M10 116H90 M10 82H15 M10 48H15 M10 14H15" stroke="#c9c3af" fill="none"/>'
    + '<path d="' + path + '" fill="none" stroke="#52623b" stroke-width="1.8" stroke-linecap="round"/>'
    + '<path d="' + path + '" fill="none" stroke="#aab267" stroke-width=".55" transform="translate(-.4 0)"/></svg>';
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

/** Browsing another family, set or angle cannot change the source until a
 * card is chosen. The bowl camera and stored plants never supply a preview. */
export class FlowerSheet {
  private readonly button = document.createElement("button");
  private readonly dialog = document.createElement("dialog");
  private readonly portraits = new FlowerPortraits();
  private readonly source: HTMLButtonElement;
  private readonly original: HTMLTemplateElement;
  private angle = 0;
  private family: Family = "blossom-spray";
  private browsing: Family = "blossom-spray";
  private set: ReedStock = "mixed";
  private browsingSet: ReedStock = "mixed";
  private mixed: ReedSpecimen = "short";
  private picked?: number;
  slot: number | undefined = 0;

  get reedSlot() { return this.picked ?? mixedSlot[this.mixed]; }
  afterReed() { if (this.set === "mixed") this.picked = undefined; }

  constructor(root: HTMLElement, signal: AbortSignal, private readonly tray: () => FlowerTray,
    private readonly tones: () => BotanicalTones | undefined,
    private readonly pause: () => void, choose: (family: Family) => void) {
    this.source = root.querySelector<HTMLButtonElement>("#selected-cutting")!;
    this.original = root.querySelector<HTMLTemplateElement>("#material-template-blossom-spray")!;
    const { button, dialog } = this;
    button.type = "button";
    button.id = "flower-open";
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 15h18l-2 5H5zM7 15 5 7m7 8V4m5 11 2-7"/><path d="M5 8Q1 7 3 4q3 0 2 4ZM12 6Q9 4 12 2q3 2 0 4Zm7 3q-1-4 3-4 0 4-3 4Z"/></svg>Tray';
    button.setAttribute("aria-label", "Tray · compare Blossom sprays and Reeds");
    button.setAttribute("aria-haspopup", "dialog");
    this.source.after(button);
    button.addEventListener("click", () => this.open(), { signal });
    dialog.id = "flower-sheet";
    dialog.setAttribute("aria-labelledby", "flower-title");
    dialog.innerHTML = `
      <div class="flower-header"><h1 id="flower-title">Choose a cutting</h1>
        <button type="button" class="icon-button" aria-label="Close tray" data-close>×</button></div>
      <div class="tray-families" role="group" aria-label="Material">
        <button type="button" data-family="blossom-spray">Blossom spray</button>
        <button type="button" data-family="reed">Reed</button>
      </div>
      <div class="tray-sets" role="group" aria-label="Reed set" hidden>
        <button type="button" data-set="mixed">Mixed</button>
        <button type="button" data-set="short">Short</button>
        <button type="button" data-set="tall">Tall</button>
      </div>
      <div class="flower-slots">${[0,1,2].map(i =>
        `<button type="button" data-flower="${i}"><img alt=""><span></span><small></small></button>`).join("")}</div>
      <div class="flower-turn" role="group" aria-label="Turn all three cuttings">
        <button type="button" data-angle="0">Front</button>
        <button type="button" data-angle="70">Turn 70°</button>
        <button type="button" data-angle="180">Back</button>
      </div>
      <p>Tap a cutting to pick it up. Then tap or drag it to the pins.</p>
      <button type="button" id="flower-original">Use original Blossom spray</button>`;
    root.append(dialog);
    signal.addEventListener("abort", () => {
      this.portraits.dispose();
      dialog.remove();
      button.remove();
    }, { once: true });
    dialog.querySelector("[data-close]")!.addEventListener("click", () => dialog.close(), { signal });
    for (const control of dialog.querySelectorAll<HTMLButtonElement>("[data-angle], [data-family], [data-set]")) {
      control.addEventListener("click", () => {
        const {family, set, angle} = control.dataset;
        if (family) this.browsing = family as Family;
        if (set) this.browsingSet = set as ReedStock;
        if (angle !== undefined) this.angle = Number(angle);
        this.draw();
      }, { signal });
    }
    for (const option of dialog.querySelectorAll<HTMLButtonElement>("[data-flower], #flower-original")) {
      option.addEventListener("click", () => {
        const index = option.dataset.flower;
        if (this.browsing === "reed") {
          this.set = this.browsingSet;
          this.picked = startOf(this.set) + Number(index);
        } else this.slot = index === undefined ? undefined : Number(index);
        dialog.close();
        choose(this.browsing);
        this.source.focus({ preventScroll: true });
      }, { signal });
    }
  }

  open() {
    this.pause();
    this.browsing = this.family;
    this.browsingSet = this.set;
    this.draw();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('[data-flower][aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  private draw() {
    const tray = this.tray();
    const reed = this.browsing === "reed";
    this.dialog.dataset.material = this.browsing;
    for (const button of this.dialog.querySelectorAll<HTMLButtonElement>("[data-angle], [data-family], [data-set]")) {
      const {family, set, angle} = button.dataset;
      button.setAttribute("aria-pressed", String(family === this.browsing || set === this.browsingSet || Number(angle) === this.angle));
    }
    this.dialog.querySelector<HTMLElement>(".tray-sets")!.hidden = !reed;
    const original = this.dialog.querySelector<HTMLButtonElement>("#flower-original")!;
    original.hidden = reed;
    original.setAttribute("aria-pressed", String(this.slot === undefined));
    for (const [i, button] of this.dialog.querySelectorAll<HTMLButtonElement>("[data-flower]").entries()) {
      const index = startOf(this.browsingSet) + i;
      const graph = reed ? tray.reeds[index] : tray.slots[i];
      const label = reed ? sizes[reedSize(graph.seed)] : flowerLabel(tray, i);
      const detail = reed ? lean(graph, this.angle) : grouping(graph);
      button.querySelector("span")!.textContent = label;
      button.querySelector("small")!.textContent = detail;
      button.setAttribute("aria-label", (reed ? "Reed " : "Spray ") + label + ". " + detail);
      button.setAttribute("aria-pressed", String(reed ? index === this.reedSlot : i === this.slot));
      button.querySelector("img")!.src = reed ? reedPortrait(graph, this.angle)
        : this.portraits.picture(graph, this.angle, this.tones());
    }
  }

  sync(material: string, enabled: boolean, dragging: boolean, mixed: ReedSpecimen) {
    this.mixed = mixed;
    const active = material === "blossom-spray" || material === "reed";
    this.button.hidden = !active;
    this.button.disabled = !enabled || dragging;
    if (!active || dragging || !enabled) return;
    this.family = material;
    const name = this.source.querySelector<HTMLElement>(".material-name")!;
    if (material === "blossom-spray" && this.slot === undefined) {
      if (name.dataset.flower) this.source.replaceChildren(this.original.content.cloneNode(true));
      return;
    }
    const tray = this.tray();
    const reed = material === "reed";
    const graph = reed ? tray.reeds[this.reedSlot] : tray.slots[this.slot!];
    const label = reed ? sizes[reedSize(graph.seed)] + " reed" : "Spray " + flowerLabel(tray, this.slot!);
    const stamp = label + "/" + graph.specimen!.key + "/" + (this.tones()?.["blossom-spray"] ?? "natural");
    if (name.dataset.flower === stamp) return;
    name.dataset.flower = stamp;
    name.textContent = label;
    const icon = document.createElement("img");
    icon.alt = "";
    icon.className = "tray-profile";
    icon.src = reed ? reedPortrait(graph, 0) : this.portraits.picture(graph, 0, this.tones());
    this.source.querySelector("svg, img")!.replaceWith(icon);
  }
}

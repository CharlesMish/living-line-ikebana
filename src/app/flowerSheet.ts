import type { BotanicalTones } from "../presentation/botanicalTones.ts";
import { FlowerPortraits } from "../presentation/flowerPortrait.ts";
import { flowerLabel, type FlowerTray } from "./flowerTray.ts";

const letters = ["A", "B", "C"];

/** A comparison belongs to the source, never to the bowl camera. */
export class FlowerSheet {
  private readonly button = document.createElement("button");
  private readonly dialog = document.createElement("dialog");
  private readonly portraits = new FlowerPortraits();
  private readonly source: HTMLButtonElement;
  private readonly original: HTMLTemplateElement;
  private angle = 0;
  slot: number | undefined = 0;

  constructor(root: HTMLElement, signal: AbortSignal, private readonly tray: () => FlowerTray,
    private readonly tones: () => BotanicalTones | undefined,
    private readonly pause: () => void, choose: () => void) {
    this.source = root.querySelector<HTMLButtonElement>("#selected-cutting")!;
    this.original = root.querySelector<HTMLTemplateElement>("#material-template-blossom-spray")!;
    const { button, dialog } = this;
    button.type = "button";
    button.id = "flower-open";
    button.textContent = "Tray";
    button.setAttribute("aria-label", "Compare Blossom sprays on the tray");
    button.setAttribute("aria-haspopup", "dialog");
    this.source.after(button);
    button.addEventListener("click", () => this.open(), { signal });
    dialog.id = "flower-sheet";
    dialog.setAttribute("aria-labelledby", "flower-title");
    dialog.innerHTML = `
      <div class="flower-header"><div><span>Blossom spray</span><h1 id="flower-title">Four Flowers</h1></div>
        <button type="button" class="icon-button" aria-label="Close tray" data-close>×</button></div>
      <div class="flower-slots">${letters.map((letter,i) =>
        `<button type="button" data-flower="${i}"><img alt=""><span>${letter}</span></button>`).join("")}</div>
      <div class="flower-turn" role="group" aria-label="Turn all three sprays">
        <button type="button" data-angle="0">Front</button>
        <button type="button" data-angle="70">Turn 70°</button>
        <button type="button" data-angle="180">Back</button>
      </div>
      <p>Choose a spray, then drag or tap it into the bowl.</p>
      <button type="button" id="flower-original">Use original Blossom spray</button>`;
    root.append(dialog);
    signal.addEventListener("abort", () => {
      this.portraits.dispose();
      dialog.remove();
      button.remove();
    }, { once: true });
    dialog.querySelector("[data-close]")!.addEventListener("click", () => dialog.close(), { signal });
    for (const control of dialog.querySelectorAll<HTMLButtonElement>("[data-angle]")) {
      control.addEventListener("click", () => {
        this.angle = Number(control.dataset.angle);
        this.draw();
      }, { signal });
    }
    for (const option of dialog.querySelectorAll<HTMLButtonElement>("[data-flower], #flower-original")) {
      option.addEventListener("click", () => {
        this.slot = option.dataset.flower === undefined ? undefined : Number(option.dataset.flower);
        dialog.close();
        choose();
        this.source.focus({ preventScroll: true });
      }, { signal });
    }
  }

  open() {
    this.pause();
    this.draw();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('[data-flower][aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  private draw() {
    const tray = this.tray();
    for (const button of this.dialog.querySelectorAll<HTMLButtonElement>("[data-angle]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.angle) === this.angle));
    }
    this.dialog.querySelector("#flower-original")!.setAttribute("aria-pressed", String(this.slot === undefined));
    for (const [i, button] of this.dialog.querySelectorAll<HTMLButtonElement>("[data-flower]").entries()) {
      const graph = tray.slots[i];
      const counts = graph.branches.filter(b => b.kind === "lateral").map(arm =>
        graph.branches.filter(b => b.parentId === arm.id).length);
      const label = flowerLabel(tray, i);
      button.querySelector("span")!.textContent = label;
      button.setAttribute("aria-label", "Spray " + label + ". Flowers from low to high, " + counts.join(", "));
      button.setAttribute("aria-pressed", String(i === this.slot));
      button.querySelector("img")!.src = this.portraits.picture(graph, this.angle, this.tones());
    }
  }

  sync(material: string, enabled: boolean, dragging: boolean) {
    const active = material === "blossom-spray";
    this.button.hidden = !active;
    this.button.disabled = !enabled || dragging;
    if (!active || dragging || !enabled) return;
    const name = this.source.querySelector<HTMLElement>(".material-name")!;
    if (this.slot === undefined) {
      if (name.dataset.flower) this.source.replaceChildren(this.original.content.cloneNode(true));
      return;
    }
    const tray = this.tray();
    const graph = tray.slots[this.slot];
    const label = flowerLabel(tray, this.slot);
    const stamp = label + "/" + graph.specimen!.key + "/" + (this.tones()?.["blossom-spray"] ?? "natural");
    if (name.dataset.flower === stamp) return;
    name.dataset.flower = stamp;
    name.textContent = "Spray " + label;
    const icon = document.createElement("img");
    icon.alt = "";
    icon.className = "wood-profile";
    icon.src = this.portraits.picture(graph, 0, this.tones());
    this.source.querySelector("svg, img")!.replaceWith(icon);
  }
}

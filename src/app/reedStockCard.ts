import { prepareReedStockInsertion } from "../core/materialCatalog.ts";
import { isReedStock, SHORT_REED_VERSION, TALL_REED_VERSION, type ReedSpecimen, type ReedStock } from "../core/reed.ts";

/** Stock metadata augments the ordinary selection label only for sized reeds;
 * all other materials keep the name from the active tray. */
export function reedStockState(successfulOrdinal: number, selectedVersion?: string) {
  const nextStockOrdinal = successfulOrdinal + 1;
  if (selectedVersion === SHORT_REED_VERSION) return { nextStockOrdinal, selectedCuttingName: "short reed" };
  if (selectedVersion === TALL_REED_VERSION) return { nextStockOrdinal, selectedCuttingName: "tall reed" };
  return { nextStockOrdinal };
}

/** A fixed-scale side elevation of the actual next specimen, not a stock icon
 * scaled to fit each card. The same ordinal is used for all placement paths. */
export function reedStockPath(stock: ReedSpecimen, nextOrdinal: number): string {
  const prepared = prepareReedStockInsertion(stock, nextOrdinal, { x: 0, y: 0, z: 0 });
  if (!prepared.ok) return "";
  const points = prepared.graph.branches.get(prepared.graph.rootBranchId)!.points;
  return points.map((p, i) => (i ? "L" : "M") + (15 + p.x * 8).toFixed(2) + " " + (59 - p.y * 8.7).toFixed(2)).join(" ");
}

export function bindReedStockCard(root: HTMLElement, source: HTMLElement, signal: AbortSignal, choose: (stock: ReedStock, event: Event) => void) {
  const field = root.querySelector<HTMLElement>(".reed-stock-field");
  const select = root.querySelector<HTMLSelectElement>("#reed-stock");
  let last = "";
  select?.addEventListener("change", (event) => {
    if (!select.disabled && isReedStock(select.value)) choose(select.value, event);
  }, { signal });
  return (isReed: boolean, stock: ReedStock, nextMixed: ReedSpecimen, ordinal: number, enabled: boolean, dragging: boolean) => {
    if (!field || !select) return;
    field.hidden = !isReed;
    select.disabled = !isReed || !enabled || dragging;
    if (select.value !== stock) select.value = stock;
    if (!isReed) { last = ""; return; }
    const specimen = stock === "mixed" ? nextMixed : stock;
    const key = specimen + ":" + ordinal;
    if (last === key || dragging) return;
    const path = source.querySelector<SVGPathElement>("[data-reed-profile]");
    if (!path) return;
    path.setAttribute("d", reedStockPath(specimen, ordinal));
    const name = specimen === "original" ? "Original reed" : specimen === "short" ? "Short reed" : "Tall reed";
    const label = source.querySelector(".material-name");
    if (label) label.textContent = name;
    source.setAttribute("aria-label", "Drag " + name.toLowerCase() + " to the pins");
    last = key;
  };
}

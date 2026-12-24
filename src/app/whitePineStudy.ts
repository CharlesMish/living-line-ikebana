import { WHITE_PINE_ID } from "../core/japaneseWhitePine.ts";
import type { MaterialStudy } from "../core/materialCatalog.ts";

export function flowerStudy(url: URL) {
  const baked = (globalThis as { __LL_FLOWERS__?: boolean }).__LL_FLOWERS__;
  return (url.searchParams.get("flowers") ?? (baked ? "1" : "0")) === "1";
}

export function greensStudy(url: URL) {
  if (flowerStudy(url)) return true;
  const baked = (globalThis as { __LL_GREENS__?: boolean }).__LL_GREENS__;
  return (url.searchParams.get("greens") ?? (baked ? "1" : "0")) === "1";
}

export function berryStudy(url: URL) {
  const baked = (globalThis as { __LL_BERRY__?: boolean }).__LL_BERRY__;
  return greensStudy(url) || (url.searchParams.get("berry") ?? (baked ? "1" : "0")) === "1";
}

export function woodStudy(url: URL) {
  const baked = (globalThis as { __LL_WOOD__?: boolean }).__LL_WOOD__;
  return flowerStudy(url) || (url.searchParams.get("wood") ?? (baked || berryStudy(url) ? "1" : "0")) === "1";
}

export function readMaterialStudy(url: URL, baked = (globalThis as { __LL_WHITE_PINE_STUDY__?: boolean }).__LL_WHITE_PINE_STUDY__): MaterialStudy | undefined {
  if (woodStudy(url)) return "white-pine";
  const explicit = url.searchParams.get("study");
  return (explicit === null ? baked === true : explicit === "white-pine") ? "white-pine" : undefined;
}

/** Install the study stock before UI bindings gather the tray choices. */
export function installWhitePineCard(root: HTMLElement): void {
  const options = root.querySelector<HTMLElement>("#material-options");
  if (!options || root.querySelector("#material-template-" + WHITE_PINE_ID)) return;
  const doc = root.ownerDocument;
  const svg = `<svg class="cutting-silhouette" viewBox="0 0 300 72" aria-hidden="true" focusable="false">
    <path class="cutting-stem" d="M40 64 Q76 47 100 48 L138 37 L154 25 L193 23 L217 18 M100 48 Q98 34 85 29 M138 37 Q140 29 135 17"/>
    <g fill="none" stroke="#3e6656" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M85 29q-16 0-29-7m29 7Q69 23 58 12m27 17Q72 16 66 6m19 23Q79 14 79 5m6 24q3-16 1-23m-1 23q10-9 12-18"/>
      <path d="M135 17q-15-1-22-7m22 7q-10-7-13-13m13 13q-3-7-2-15m2 15q6-6 9-14m-9 14q11-3 16-10"/>
      <path d="M217 18q3-9 1-15m-1 15q8-10 9-16m-9 16q14-11 18-16m-18 16q20-8 27-13m-27 13q23-2 32-7m-32 7q25 4 33 0m-33 0q18 8 27 6"/>
    </g></svg>`;
  const template = doc.createElement("template");
  template.id = "material-template-" + WHITE_PINE_ID;
  template.dataset.materialLabel = "Japanese white pine";
  template.innerHTML = svg + '<span class="material-copy"><span class="material-name">Japanese white pine</span><span class="material-verb">drag to the pins</span></span><span class="material-grip" aria-hidden="true"><i></i><i></i><i></i></span>';
  const button = doc.createElement("button");
  button.type = "button";
  button.dataset.materialChoice = WHITE_PINE_ID;
  button.dataset.testid = "material-choice-" + WHITE_PINE_ID;
  button.setAttribute("aria-pressed", "false");
  button.innerHTML = svg + '<span class="material-choice-name">Japanese white pine</span>';
  root.append(template);
  options.prepend(button);
}

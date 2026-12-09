import type { BendStationId } from "./bendStations.ts";

/** Choosing a prompt changes only the instructions and the ordinary editing posture. */
export type ReedPrompt = "lean" | "bend" | "look";
const hints: Record<ReedPrompt, string> = {
  lean: "Drag the upper stem sideways, between the pale rings. Notice where the tip goes while the foot stays put.",
  bend: "Drag the lower ring sideways to shape the rise. Then use the upper ring to bend just the tip.",
  look: "Drag the empty space to orbit. From the side, does the curve open up or almost disappear?",
};

export function bindReedLesson(root: HTMLElement, signal: AbortSignal, actions: {
  start(): void; prompt(step: ReedPrompt): void; leave(): void;
  station(value: BendStationId): void; reset(): void;
}) {
  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const panel = get<HTMLElement>("#reed-lesson"), title = get<HTMLElement>("#reed-lesson-title");
  const hint = get<HTMLElement>("#reed-lesson-hint");
  const buttons = [...panel.querySelectorAll<HTMLButtonElement>("[data-reed-step]")];
  const study = get<HTMLElement>("#reed-bend-study");
  const stations = [...study.querySelectorAll<HTMLButtonElement>("[data-practice-station]")];
  get("#reed-reset").addEventListener("click", actions.reset, { signal });
  for (const button of stations) {
    button.addEventListener("click", () => actions.station(button.dataset.practiceStation as BendStationId), { signal });
  }
  get("#reed-lesson-start").addEventListener("click", actions.start, { signal });
  get("#reed-lesson-return").addEventListener("click", actions.leave, { signal });
  for (const button of buttons) {
    button.addEventListener("click", () => actions.prompt(button.dataset.reedStep as ReedPrompt), { signal });
  }
  return {
    open() {
      panel.hidden = false;
      root.dataset.reedLesson = "lean";
      title.focus({ preventScroll: true });
    },
    show(step: ReedPrompt, station?: BendStationId) {
      root.dataset.reedLesson = step;
      study.hidden = !station;
      for (const b of stations) b.setAttribute("aria-pressed", String(b.dataset.practiceStation === station));
      hint.textContent = station
        ? "Drag the pale point sideways to bend there. Reset the reed, then try the same drag at another height."
        : hints[step];
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.reedStep === step));
    },
    close() {
      delete root.dataset.reedLesson;
      panel.hidden = true;
      get("#more-toggle").focus({ preventScroll: true });
    },
  };
}

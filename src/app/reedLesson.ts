/** Choosing a prompt changes only the instructions and the ordinary editing posture. */
export type ReedPrompt = "lean" | "bend" | "look";
const hints: Record<ReedPrompt, string> = {
  lean: "Drag the upper stem sideways, away from the pale point. Notice where the tip goes while the foot stays put.",
  bend: "Drag the pale point sideways and release. Follow the curve from the water to the tip.",
  look: "Drag the empty space to orbit. From the side, does the curve open up or almost disappear?",
};

export function bindReedLesson(root: HTMLElement, signal: AbortSignal, actions: {
  start(): void; prompt(step: ReedPrompt): void; leave(): void;
}) {
  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const panel = get<HTMLElement>("#reed-lesson"), title = get<HTMLElement>("#reed-lesson-title");
  const hint = get<HTMLElement>("#reed-lesson-hint");
  const buttons = [...panel.querySelectorAll<HTMLButtonElement>("[data-reed-step]")];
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
    show(step: ReedPrompt) {
      root.dataset.reedLesson = step;
      hint.textContent = hints[step];
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.reedStep === step));
    },
    close() {
      delete root.dataset.reedLesson;
      panel.hidden = true;
      get("#more-toggle").focus({ preventScroll: true });
    },
  };
}

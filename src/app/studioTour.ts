/** A visitor may read the controls, or take the separate disposable reed lesson.
 * The tour itself has no access to planting, camera, Undo or storage. */
export function bindStudioTour(root: HTMLElement, signal: AbortSignal, pause: () => void, practice: () => void) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const dialog = get<HTMLDialogElement>("studio-tour");
  const title = get("tour-title"), page = get("tour-page"), body = get("tour-text"), path = get("tour-path");
  const next = get<HTMLButtonElement>("tour-next"), back = get<HTMLButtonElement>("tour-back");
  let step = 0, opener: HTMLElement | null = null;
  const pages = () => [
    ["Place your first cutting", "Arrange  /  Materials", "Choose a cutting in Materials, then drag its card onto the pins in the bowl." + (root.dataset.placeTap === "true" ? " Or tap the card, then tap the pins." : "") + " With a keyboard, focus the card and press Enter."],
    ["Give the line a bend", "Arrange  /  Shape", "Drag the stem itself to lean it. On Reed or Arching trailer, drag the inner ring for the main curve, then the outer ring to turn just the tip. The ring on the pins slides the whole cutting."],
    ["Cut, then look again", "Prune  /  Edit  /  Step Back", "In Prune, slide along a stem: the faded part is what comes off on release. Edit has Undo last edit. Choose Step Back to orbit without moving a stem; Angles returns you to Front, ¾ or Above."],
    ["Keep a bowl or take a picture", "Studio  /  Garden or Photograph", "Garden keeps a version you can revisit. In Photograph, frame your bowl and open Save. Choose Photograph for the scene, or Scrapbook cutout for just the bowl and stems on transparent paper. Prepare the PNG, then download it."],
  ];
  function render() {
    const steps = pages(), [heading, route, detail] = steps[step];
    page.textContent = `Studio tour · ${step + 1} of ${steps.length}`;
    title.textContent = heading; path.textContent = route; body.textContent = detail;
    back.disabled = step === 0;
    next.textContent = step === steps.length - 1 ? "Back to the bowl" : "Next";
  }
  for (const id of ["tour-start", "tour-guide-start"]) {
    get(id).addEventListener("click", () => {
      opener = id === "tour-start" ? get(id) : get("more-toggle");
      pause(); step = 0; render(); dialog.showModal(); title.focus();
    }, {signal});
  }
  next.addEventListener("click", () => {
    if (step === pages().length - 1) { dialog.close(); return; }
    step++; render(); title.focus();
  }, {signal});
  back.addEventListener("click", () => { if (step) step--; render(); title.focus(); }, {signal});
  get("tour-close").addEventListener("click", () => dialog.close(), {signal});
  get("tour-practice").addEventListener("click", () => { opener = null; dialog.close(); practice(); }, {signal});
  dialog.addEventListener("close", () => { opener?.focus({preventScroll:true}); opener = null; }, {signal});
}

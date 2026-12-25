import assert from "node:assert/strict";

/** The tray moves only the displayed canvas. Check the real layout and
 * storage after turning the sprays and rotating a touch-sized viewport. */
export async function checkFourFlowers({ browser, baseURL }) {
  const url = new URL(baseURL);
  url.searchParams.set("flowers", "1");
  url.searchParams.set("test", "1");
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const labels = () => page.locator("[data-flower] span").allTextContents();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("ikebana-four-flowers-v1:original:studio-v2")));
  const lens = () => page.evaluate(() => window.__IKEBANA_TEST__.getStageLens());
  const camera = () => page.evaluate(() => window.__IKEBANA_TEST__.getState().cameraHash);
  const seat = async slot => {
    await page.tap('[data-flower="' + slot + '"]');
    await page.focus("#selected-cutting");
    await page.keyboard.press("Enter");
  };
  try {
    await page.goto(url.href);
    await page.waitForSelector("#flower-sheet[open]");
    assert.deepEqual(await labels(), ["A", "B", "C"]);
    const originalCamera = await camera();
    await page.tap('[data-angle="70"]');
    await page.tap('[data-angle="180"]');
    assert.equal(await saved(), null);
    await seat(2);
    const first = await saved();
    assert.equal(first.plants[0].seed, 2286);
    await page.tap("#flower-open");
    assert.deepEqual(await labels(), ["A", "B", "D"]);
    for (const [width, height, text] of [[844,390,100], [390,844,150]]) {
      await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, text);
      await page.setViewportSize({ width, height });
      await page.waitForFunction(([w,h]) => {
        const { canvas, topInset } = window.__IKEBANA_TEST__.getStageLens();
        const bottom = document.querySelector(".top-chrome").getBoundingClientRect().bottom;
        return canvas.width === w && canvas.height === h && Math.abs(topInset - bottom) < .5;
      }, [width, height]);
      assert.ok(await page.locator("#flower-sheet").evaluate(d => d.scrollWidth <= d.clientWidth));
      const before = await lens();
      await page.tap("#flower-sheet [data-close]");
      assert.deepEqual(await lens(), before);
      assert.equal(await camera(), originalCamera);
      assert.deepEqual(await saved(), first);
      await page.tap("#flower-open");
    }
    await seat(0);
    await page.getByTestId("edit-toggle").tap();
    await page.getByTestId("undo-edit").tap();
    assert.deepEqual((await saved()).flowerTray, first.flowerTray);
    await page.reload();
    await page.tap("#flower-open");
    assert.deepEqual(await labels(), ["A", "B", "D"]);
    await seat(1);
    const result = await saved();
    assert.deepEqual(result.plants.map(p => p.seed), [2286, 1879]);
    assert.deepEqual(result.flowerTray.slots[2], first.flowerTray.slots[2]);
    assert.deepEqual(result.flowerTray.letters, [1, 5, 4]);
    assert.deepEqual(errors, []);
    return { placement: "keyboard", tray: "touch", rotations: 2, seeds: result.plants.map(p => p.seed) };
  } finally {
    await page.close();
  }
}

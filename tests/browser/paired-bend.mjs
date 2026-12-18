import assert from "node:assert/strict";

/** Assisted ring acquisition on actual projected controls. Ordinary pointer drags
 * own each edit, keyboard seating removes placement as a confounding variable. */
export async function checkPairedBend({ browser, baseURL }) {
  for (const material of ["reed", "arching-trailer", "nodding-flower"]) {
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    try {
      await page.goto(new URL("?test=1", baseURL).href);
      await page.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
      await page.getByTestId("materials-toggle").click();
      const choice = page.getByTestId("material-choice-" + material);
      if (!await choice.isVisible()) await page.locator("#material-more > summary").click();
      await choice.click();
      await page.getByTestId("material-source").focus();
      await page.keyboard.press("Enter");
      const rings = () => page.evaluate(() => window.__IKEBANA_TEST__.getScreenTargets().filter(t => t.role === "bend"));
      const state = () => page.evaluate(() => window.__IKEBANA_TEST__.getState());
      const snapshot = () => page.evaluate(() => window.__IKEBANA_TEST__.getCanonicalSnapshot());
      const ready = await rings();
      assert.equal(ready.length, material === "nodding-flower" ? 1 : 2);
      if (ready.length === 1) continue;
      const before = await snapshot();
      for (const index of [0, 1]) {
        const grip = (await rings())[index];
        await page.mouse.move(grip.x, grip.y);
        await page.mouse.down();
        const tx = (await state()).transaction;
        assert.equal(tx?.operation, "bend");
        assert.equal(tx.materialDistance, grip.materialDistance);
        await page.mouse.move(grip.x + (material === "reed" ? 44 : 4), grip.y - (material === "reed" ? 4 : 40), { steps: 4 });
        await page.mouse.up();
        const after = await snapshot();
        assert.notDeepEqual(after, before);
        if (index === 0) {
          await page.getByTestId("edit-toggle").click();
          await page.getByTestId("undo-edit").click();
          assert.deepEqual(await snapshot(), before);
        } else {
          const root = s => s.plants[0].branches.find(b => b.parentId === null);
          assert.deepEqual(root(after).points.slice(0, 7), root(before).points.slice(0, 7));
          await page.reload();
          await page.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
          assert.deepEqual(await snapshot(), after);
        }
      }
    } finally { await page.close(); }
  }
  return { status: "PASS" };
}

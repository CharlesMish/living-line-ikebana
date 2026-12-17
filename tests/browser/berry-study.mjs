import assert from "node:assert/strict";

/** Run on the opt-in berry build in fresh browser contexts. Only the QA
 * bridge reads state and locates handles. Every edit uses ordinary input. */
export async function checkBerryStudy({ browser, baseURL }) {
  const url = new URL(baseURL);
  url.searchParams.set("test", "1");
  const fresh = async () => {
    const page = await browser.newPage({viewport:{width:1150,height:850}});
    page.setDefaultTimeout(12000);
    await page.goto(url.href);
    await page.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    return page;
  };
  let p = await fresh();
  const plants = () => p.evaluate(() => window.__IKEBANA_TEST__.getCanonicalSnapshot().plants);
  const garden = async () => { await p.click("#more-toggle"); await p.click("#garden-open"); };
  const undo = async () => {
    await p.getByTestId("edit-toggle").click();
    await p.getByTestId("undo-edit").click();
  };
  try {
    const tones = async () => {
      await p.click("#more-toggle");
      await p.click("#botanical-tones-open");
      return p.locator('#botanical-tones-current [data-family="berry-twig"] button:visible');
    };
    await p.click('[data-wood="four"]');
    const source = p.getByTestId("material-source");
    await source.focus();
    await p.keyboard.press("Enter");
    const placed = await plants();
    assert.equal(placed[0].specimen.habit,"four");
    assert.equal(placed[0].organs.length,4);
    await p.getByTestId("tool-prune").click();
    // Fruit centres in the default 1150 × 850 framing, working outwards.
    const snip = async (x,y,n) => {
      await p.mouse.click(x,y);
      const [graph] = await plants();
      assert.deepEqual(graph.organs.filter(o=>o.active),placed[0].organs.slice(n));
      assert.deepEqual(graph.specimen,placed[0].specimen);
      for (const b of placed[0].branches) {
        if (!placed[0].organs.slice(0,n).some(o=>o.branchId===b.id))
          assert.deepEqual(graph.branches.find(t=>t.id===b.id),b);
      }
    };
    await snip(409,317,1);
    await snip(394,331,2);
    const two = await plants();
    await snip(381,321,3);
    const cut = await plants();
    await undo();
    assert.deepEqual(await plants(),two);
    await snip(381,321,3);
    assert.deepEqual(await plants(),cut);
    const choices=await tones();
    assert.equal(await choices.count(),3);
    await p.click("#botanical-tone-berry-twig-wine");
    await p.click("#botanical-tones-close");
    assert.deepEqual(await plants(),cut);
    await garden();
    await p.fill("#garden-name","One left");
    await p.click("#garden-keep");
    await p.click("#garden-backups summary");
    const [download] = await Promise.all([p.waitForEvent("download"),p.click("#garden-export")]);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);
    assert.ok(buffer.toString().includes("wine"));
    await p.close();
    p = await fresh();
    await p.keyboard.press("Escape");
    await garden();
    await p.click("#garden-backups summary");
    await p.setInputFiles("#garden-file",{name:"berry.json",mimeType:"application/json",buffer});
    await p.click("#garden-grid .garden-card-view");
    assert.deepEqual(await plants(),cut);
    await p.click("#garden-copy");
    assert.deepEqual(await plants(),cut);
    await p.reload();
    await p.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    assert.deepEqual(await plants(),cut);
    const restored = await tones();
    assert.equal(await restored.nth(2).getAttribute("aria-pressed"),"true");
    await p.click("#botanical-tones-reset");
    assert.equal(await restored.nth(0).getAttribute("aria-pressed"),"true");
    assert.deepEqual(await plants(),cut);
    return {status:"PASS", specimen:cut[0].specimen.key};
  } finally { await p.close(); }
}

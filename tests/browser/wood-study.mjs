import assert from "node:assert/strict";

/** Run on the opt-in wood build in fresh browser contexts. Only the QA
 * bridge reads state and locates handles. Every edit uses ordinary input. */
export async function checkWoodStudy({ browser, baseURL }) {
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
    const drawing = () => p.locator('[data-wood="shelf"] svg').innerHTML();
    const first = await drawing();
    await p.click("#wood-turn"); assert.notEqual(await drawing(), first);
    await p.click("#wood-turn"); assert.equal(await drawing(), first);
    await p.click('[data-wood="elbow"]');
    assert.deepEqual(await plants(), []);
    const source = p.getByTestId("material-source");
    const box = await source.boundingBox();
    const drag = async (x,y) => {
      await p.mouse.move(box.x + box.width/2, box.y + box.height/2);
      await p.mouse.down();
      await p.mouse.move(x,y,{steps:4});
      await p.mouse.up();
    };
    await drag(80,490);
    assert.deepEqual(await plants(), []);
    await drag(575,579);
    const placed = await plants();
    assert.equal(placed[0]?.specimen?.habit,"elbow");
    assert.equal(placed[0].id,"plant-1");
    const tones = async () => {
      await p.click("#more-toggle");
      await p.click("#botanical-tones-open");
      return p.locator('#botanical-tones-current [data-family="bare-branch"] button:visible');
    };
    const choices = await tones();
    assert.equal(await choices.count(),2);
    assert.equal(await choices.nth(0).getAttribute("aria-pressed"),"true");
    await p.click("#botanical-tone-bare-branch-silver-rain");
    assert.equal(await choices.nth(1).getAttribute("aria-pressed"),"true");
    assert.deepEqual(await plants(),placed);
    await p.click("#botanical-tones-close");
    await p.click("#wood-open");
    assert.equal(await drawing(),first);
    await p.keyboard.press("Escape");
    const ring = await p.evaluate(() => window.__IKEBANA_TEST__.getScreenTargets().find(t=>t.role==="bend"));
    await p.mouse.move(ring.x,ring.y);
    await p.mouse.down();
    await p.mouse.move(ring.x-46,ring.y-26,{steps:5});
    await p.mouse.up();
    const bent = await plants();
    assert.notDeepEqual(bent,placed);
    assert.deepEqual(bent[0].specimen,placed[0].specimen);
    await p.getByTestId("tool-prune").click();
    const target = await p.evaluate(() => window.__IKEBANA_TEST__.getScreenTargets().find(t=>t.branchId?.endsWith(":leader")));
    await p.mouse.click(target.x,target.y);
    const cut = await plants();
    assert.ok(cut[0].branches.some(b=>!b.active));
    await undo();
    assert.deepEqual(await plants(),bent);
    await p.mouse.click(target.x,target.y);
    assert.deepEqual(await plants(),cut);
    await garden();
    await p.fill("#garden-name","After the turn");
    await p.click("#garden-keep");
    await p.click("#garden-backups summary");
    const [download] = await Promise.all([p.waitForEvent("download"),p.click("#garden-export")]);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);
    assert.ok(buffer.toString().includes("silver-rain"));
    await p.close();
    p = await fresh();
    await p.keyboard.press("Escape");
    await garden();
    await p.click("#garden-backups summary");
    await p.setInputFiles("#garden-file",{name:"branch.json",mimeType:"application/json",buffer});
    await p.click("#garden-grid .garden-card-view");
    assert.deepEqual(await plants(),cut);
    await p.click("#garden-copy");
    assert.deepEqual(await plants(),cut);
    await p.reload();
    await p.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    assert.deepEqual(await plants(),cut);
    const restored = await tones();
    assert.equal(await restored.nth(1).getAttribute("aria-pressed"),"true");
    await p.click("#botanical-tones-reset");
    assert.equal(await restored.nth(0).getAttribute("aria-pressed"),"true");
    assert.deepEqual(await plants(),cut);
    return {status:"PASS", specimen:cut[0].specimen.key};
  } finally { await p.close(); }
}

import assert from "node:assert/strict";

/** Use the unmodified front camera and the first stock in a fresh study bowl.
 * All interactions go through studio controls. The bridge only reads state. */
export async function checkQuietGreens({browser, baseURL}) {
  const url = new URL(baseURL);
  url.searchParams.set("test","1");
  const errors = [];
  const fresh = async () => {
    const p = await browser.newPage({viewport:{width:1150,height:850}});
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    await p.goto(url.href);
    await p.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    return p;
  };
  let p = await fresh();
  const snapshot = () => p.evaluate(() => window.__IKEBANA_TEST__.getCanonicalSnapshot().plants);
  const garden = async () => { await p.click("#more-toggle"); await p.click("#garden-open"); };
  const undo = async () => {
    await p.getByTestId("edit-toggle").click();
    await p.getByTestId("undo-edit").click();
  };
  try {
    for (const [material, habits, x, y, id] of [
      ["leafy-shoot",["reach","bower","bud"],631,473,"leafy-10500:leader:petiole-1:leaf"],
      ["fern-frond",["plume","cascade","crozier"],613,388,"fern-11700:pinna-5:leaf"],
      ["silver-seed",["moon","drift","remnant"],700,335,"silver-12900:far:stalk-4:disc"],
    ]) {
      // Each first offer has its own bowl so the automatic seat is centred.
      if (material !== "leafy-shoot") { await p.close(); p = await fresh(); }
      const family = () => p.click('[data-greens="'+material+'"]');
      await family();
      const drawings = () => p.locator(".wood-options").innerHTML();
      const first = await drawings();
      await p.click("#wood-turn");
      assert.notEqual(await drawings(),first);
      await p.click("#wood-turn");
      assert.equal(await drawings(),first);
      for (const habit of habits) {
        await p.click('[data-wood="'+habit+'"]');
        await p.getByTestId("material-source").focus();
        await p.keyboard.press("Enter");
        const placed=await snapshot();
        assert.equal(placed.length,1);
        const [graph]=placed;
        assert.equal(graph.specimen.habit,habit);
        if (habit===habits[0]) {
          await p.getByTestId("tool-prune").click();
          await p.mouse.click(x,y);
          const [cut]=await snapshot();
          assert.deepEqual(cut.organs.filter(o=>!o.active).map(o=>o.id),[id]);
          assert.deepEqual(cut.specimen,graph.specimen);
          const support=graph.organs.find(o=>o.id===id).branchId;
          assert.deepEqual(cut.branches.filter(b=>b.id!==support),graph.branches.filter(b=>b.id!==support));
          await undo();
          assert.deepEqual(await snapshot(),placed);
        }
        await p.getByTestId("edit-toggle").click();
        await p.getByTestId("remove-cutting").click();
        assert.deepEqual(await snapshot(),[]);
        await p.click("#wood-open");
      }
    }
    // Compose one shared bowl. A cancelled browse must not select a new family.
    for(const [id,h] of [["fern-frond","crozier"],["silver-seed","remnant"],["leafy-shoot","bud"]]){
      await p.click('[data-greens="'+id+'"]');
      await p.click('[data-wood="'+h+'"]');
      await p.getByTestId("material-source").focus();
      await p.keyboard.press("Enter");
      await p.click("#wood-open");
    }
    await p.click('[data-greens="silver-seed"]');
    await p.keyboard.press("Escape");
    assert.match(await p.getByTestId("material-source").innerText(),/First Flush/);
    const bowl = await snapshot();
    assert.deepEqual(bowl.map(g=>g.specimen.habit),["crozier","remnant","bud"]);
    await garden();
    await p.fill("#garden-name","In the shade");
    await p.click("#garden-keep");
    await p.click("#garden-backups summary");
    const [download] = await Promise.all([p.waitForEvent("download"),p.click("#garden-export")]);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    await p.close();
    p = await fresh();
    await p.keyboard.press("Escape");
    await garden();
    await p.click("#garden-backups summary");
    await p.setInputFiles("#garden-file",{name:"greens.json",mimeType:"application/json",buffer:Buffer.concat(chunks)});
    await p.click("#garden-grid .garden-card-view");
    assert.deepEqual(await snapshot(),bowl);
    await p.click("#garden-copy");
    await p.reload();
    await p.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    assert.deepEqual(await snapshot(),bowl);
    assert.deepEqual(errors,[]);
    return {status:"PASS", forms:9, garden:bowl.map(g=>g.specimen.key)};
  } finally {await p.close();}
}

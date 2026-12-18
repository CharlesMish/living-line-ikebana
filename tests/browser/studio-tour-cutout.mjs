import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

/** Real player entry, optional tutorial and PNG bytes. Also exercises the CMish
 * Mixed-reed stock, whose first specimen uses a different generator from v1. */
export async function checkTourCutout({ browser, baseURL, specimen }) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  try {
    await page.goto(baseURL); await page.waitForFunction(() => window.__IKEBANA_TEST__?.getState().ready);
    const graph = () => page.evaluate(() => window.__IKEBANA_TEST__.getCanonicalSnapshot());
    const before = await graph();
    assert.equal(await page.locator("#studio-tour").isVisible(), false);
    await page.locator("#tour-start").click();
    for (let i = 0; i < 3; i++) await page.locator("#tour-next").click();
    await page.locator("#tour-back").click();
    await page.keyboard.press("Escape");
    assert.deepEqual(await graph(), before);
    await page.locator("#tour-start").click(); await page.locator("#tour-practice").click();
    await page.locator('[data-reed-step="bend"]').click();
    assert.equal(await page.evaluate(() => window.__IKEBANA_TEST__.getScreenTargets().filter(t=>t.role==="bend").length),2);
    await page.locator("#reed-lesson-return").click(); assert.deepEqual(await graph(),before);
    const seat = async id => {
      await page.getByTestId("materials-toggle").click();
      const button = page.getByTestId("material-choice-" + id);
      if (!await button.isVisible()) await page.locator("#material-more > summary").click();
      await button.click(); await page.getByTestId("material-source").focus(); await page.keyboard.press("Enter");
    };
    await seat("reed");
    assert.equal((await graph()).plants[0].generatorVersion, "reed-short-v1");
    assert.equal(await page.evaluate(() => window.__IKEBANA_TEST__.getScreenTargets().filter(t=>t.role==="bend").length),2);
    await seat("flowering-branch"); await seat("violet-sprig");
    assert.equal(await page.locator("#tour-start").isVisible(), false);
    const arranged = await graph();
    await page.locator("#more-toggle").click(); await page.locator("#experiment-toggle").click(); await page.locator("#tour-guide-start").click();
    await page.locator("#tour-close").click(); assert.deepEqual(await graph(),arranged);
    await page.locator("#more-toggle").click(); await page.locator("#photo-open").click();
    await page.locator("#photo-backdrop").selectOption("sage", {force:true}); await page.locator("#photo-perch").selectOption("books");
    await page.locator("#photo-wall-shadow").check(); await page.locator("#photo-tab-finish").click();
    await page.locator("#photo-warmth").focus(); await page.keyboard.press("ArrowRight");
    await page.locator("#photo-tab-save").click();
    async function prepare(mode) {
      await page.locator("#photo-output").selectOption(mode);
      const old = await page.locator("#photo-download").getAttribute("href");
      await page.locator("#photo-export").click();
      await page.waitForFunction(old => {const a=document.querySelector("#photo-download");return a.href.startsWith("blob:") && a.getAttribute("href")!==old},old);
      return page.locator("#photo-download").evaluate(async a => {
        const blob=await (await fetch(a.href)).blob(), img=await createImageBitmap(blob);
        const c=document.createElement("canvas"); c.width=img.width;c.height=img.height;
        const ctx=c.getContext("2d");ctx.drawImage(img,0,0);img.close();
        const data=ctx.getImageData(0,0,c.width,c.height).data;
        let clear=0,solid=0;for(let i=3;i<data.length;i+=4){if(!data[i])clear++;if(data[i]===255)solid++;}
        return {clear,solid,w:c.width,h:c.height,name:a.download,bytes:c.toDataURL("image/png").split(",")[1]};
      });
    }
    const photo=await prepare("scene"), cutout=await prepare("cutout"), again=await prepare("scene");
    assert.equal(photo.clear,0); assert.ok(cutout.clear>cutout.w*cutout.h/3 && cutout.solid>5000);
    assert.match(cutout.name,/cutout/);assert.equal(photo.bytes,again.bytes,"staged photograph survives cutout unchanged");
    assert.deepEqual(await graph(),arranged);
    if(specimen) await writeFile(specimen,Buffer.from(photo.bytes,"base64"));
    return {status:"PASS",width:cutout.w,height:cutout.h,transparent:cutout.clear,solid:cutout.solid,photoSha:createHash("sha256").update(photo.bytes,"base64").digest("hex")};
  } finally { await page.close(); }
}

import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const script = await build({
  entryPoints: [fileURLToPath(new URL("table.ts", import.meta.url))],
  bundle: true, minify: true, write: false,
});
const html = await readFile(new URL("table.html", import.meta.url), "utf8");
await mkdir("dist", { recursive: true });
await writeFile("dist/Living-Line-Green-Study.html", html.replace("/*bundle*/",
  () => script.outputFiles[0].text.replaceAll("</script", "<\\/script")));

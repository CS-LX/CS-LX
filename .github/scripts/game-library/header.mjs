import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

const root = resolve(import.meta.dirname, "../../..");
const config = JSON.parse(await readFile(resolve(root, ".github/data/header.json"), "utf8"));
const readmePath = resolve(root, "README.md");
const readme = await readFile(readmePath, "utf8");
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const begin = "<!-- PROFILE-HEADER:START -->";
const end = "<!-- PROFILE-HEADER:END -->";
const block = new RegExp(begin + "[\\s\\S]*?" + end);
assert.equal(readme.match(new RegExp(begin, "g"))?.length, 1, "Expected one header start marker");
assert.equal(readme.match(new RegExp(end, "g"))?.length, 1, "Expected one header end marker");

// These are flattened display derivatives. Original art and composition layers stay private.
assert.equal(config.width, 1180);
assert.equal(config.height, 820);
assert.equal(config.rows.reduce((sum, row) => sum + row.height, 0), config.height);
const files = [];
const renderedRows = [];
let totalBytes = 0;
for (const row of config.rows) {
  assert.match(row.name, /^[a-z]+$/);
  assert.equal(row.widths.reduce((sum, width) => sum + width, 0), 100, row.name + ": row must fill its container");
  assert.equal(row.widths.length, row.href ? 3 : 1);
  if (row.href) assert.ok(["https:", "mailto:"].includes(new URL(row.href).protocol));
  const images = [];
  for (const [index, percent] of row.widths.entries()) {
    const file = `${row.name}-${index + 1}.webp`;
    files.push(file);
    const bytes = await readFile(resolve(root, "profile/header", file));
    totalBytes += bytes.length;
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.format, "webp", file);
    assert.equal(meta.width, config.width * percent / 100, file + ": wrong width");
    assert.equal(meta.height, row.height, file + ": wrong height");
    for (const field of ["exif", "iptc", "xmp", "icc"]) assert.equal(meta[field], undefined, file + ": unexpected metadata");
    if (row.name === "missions") {
      assert.equal(meta.hasAlpha, true, file + ": bottom fade needs transparency");
      const alpha = await sharp(bytes).extractChannel(3).raw().toBuffer();
      const sampleX = Math.floor(meta.width / 2);
      assert.equal(alpha[sampleX], 255, file + ": menu text must remain opaque");
      assert.equal(alpha[(meta.height - 1) * meta.width + sampleX], 0, file + ": bottom edge must fade out completely");
      for (let y = 1; y < meta.height; y++) {
        assert.ok(alpha[y * meta.width + sampleX] <= alpha[(y - 1) * meta.width + sampleX], file + ": fade must be monotonic");
      }
    }
    const linked = index === 1;
    const alt = linked ? row.label : row.name === "welcome" ? config.alt : "";
    const image = `<img src="./profile/header/${file}" width="${percent}%" align="top" alt="${escape(alt)}">`;
    images.push(linked ? `<a href="${escape(row.href)}" title="${escape(row.label)}">${image}</a>` : image);
  }
  // No inter-image whitespace: GitHub strips layout CSS, so whitespace would cause gaps/wrapping.
  renderedRows.push("<div>" + images.join("") + "</div>");
}
assert.ok(totalBytes < 1_500_000, "Header exceeds the display asset size budget");
assert.deepEqual((await readdir(resolve(root, "profile/header"))).sort(), files.sort(), "Only display tiles belong in profile/header");
const expected = [begin, ...renderedRows, end].join("\n");
const actual = readme.match(block)?.[0].replaceAll("\r\n", "\n");
assert.ok(actual, "Header markers are out of order");
if (process.argv.includes("--check")) {
  assert.equal(actual, expected, "Run node .github/scripts/game-library/header.mjs to update the header");
} else if (actual !== expected) {
  const newline = readme.includes("\r\n") ? "\r\n" : "\n";
  await writeFile(readmePath, readme.replace(block, expected.replaceAll("\n", newline)));
}

if (process.env.VERIFY_GITHUB_MARKDOWN) {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  assert.ok(token, "GitHub rendering check needs a token");
  const response = await fetch("https://api.github.com/markdown", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
    body: JSON.stringify({ text: expected, mode: "gfm", context: "CS-LX/CS-LX" }),
    signal: AbortSignal.timeout(30000),
  });
  assert.ok(response.ok, "GitHub Markdown API returned " + response.status);
  const html = await response.text();
  assert.equal([...html.matchAll(/<div\b/g)].length, config.rows.length);
  assert.equal([...html.matchAll(/<img\b/g)].length, files.length);
  for (const row of config.rows.filter((entry) => entry.href)) {
    const anchor = `<a href="${escape(row.href)}" title="${escape(row.label)}">`;
    assert.ok(html.includes(anchor + `<img src="./profile/header/${row.name}-2.webp"`), row.name + ": clickable image removed");
  }
  assert.equal([...html.matchAll(/align="top"/g)].length, files.length, "GitHub removed image alignment");
  console.log("GitHub preserved all three button links and all tile alignments.");
}
console.log(`Header verified: ${files.length} tiles, ${config.width}×${config.height}, ${Math.round(totalBytes / 1024)} KiB.`);

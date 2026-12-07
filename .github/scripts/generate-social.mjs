import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "../..");
export const counterUrl = "https://komarev.com/ghpvc/?username=CS-LX&color=58a6ff&style=for-the-badge&label=PROFILE+VIEWS";
export const trackerUrl = "https://komarev.com/ghpvc/?username=CS-LX&style=pixel";
const githubUrl = "https://api.github.com/users/CS-LX";
const bilibiliUrl = "https://api.bilibili.com/x/relation/stat?vmid=312642275";
export const metrics = ["views", "repos", "followers", "bilibili"];
const begin = "<!-- PROFILE-SOCIAL:START -->";
const end = "<!-- PROFILE-SOCIAL:END -->";
const block = new RegExp(begin + "[\\s\\S]*?" + end);
const xml = (text) => String(text).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const number = (value) => new Intl.NumberFormat("en-US").format(value);

export function validCount(value) {
  assert.ok(Number.isSafeInteger(value) && value >= 0, "Expected a nonnegative integer count");
  return value;
}

export function parseCounter(svg) {
  const value = svg.match(/(?:aria-label="|<title>)PROFILE VIEWS:\s*([\d,]+)(?:"|<\/title>)/i)?.[1];
  assert.ok(value, "Counter SVG does not contain an exact PROFILE VIEWS count");
  return validCount(Number(value.replaceAll(",", "")));
}

export async function refreshSnapshot(previous, request = fetch, now = new Date().toISOString()) {
  const snapshot = structuredClone(previous ?? {});
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  async function get(url) {
    const response = await request(url, {
      headers: { "User-Agent": "CS-LX-profile-social", ...(url === githubUrl && token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  }
  // Each source is independent: an unavailable counter must not erase other current data.
  const results = await Promise.allSettled([
    (async () => ({ views: parseCounter(await (await get(counterUrl)).text()) }))(),
    (async () => {
      const user = await (await get(githubUrl)).json();
      return { repos: validCount(user.public_repos), followers: validCount(user.followers) };
    })(),
    (async () => {
      const payload = await (await get(bilibiliUrl)).json();
      assert.equal(payload.code, 0, "Bilibili returned an application error");
      assert.equal(payload.data?.mid, 312642275, "Bilibili returned a different account");
      return { bilibili: validCount(payload.data.follower) };
    })(),
  ]);
  for (const [index, result] of results.entries()) {
    const source = [counterUrl, githubUrl, bilibiliUrl][index];
    if (result.status === "fulfilled") {
      for (const [key, value] of Object.entries(result.value)) snapshot[key] = { value, observedAt: now, source };
    } else {
      console.warn(`::warning::Social source unavailable (${new URL(source).hostname}); keeping the last verified value. ${result.reason.message}`);
    }
  }
  for (const key of metrics) {
    assert.ok(snapshot[key], `No verified ${key} snapshot is available`);
    validCount(snapshot[key].value);
  }
  return snapshot;
}

const palettes = {
  blue: { paper: "#4833ff", ink: "#ffffff", dots: "#00ebee", edge: "#241281", accent: "#00eff0" },
  cyan: { paper: "#00eeed", ink: "#21156b", dots: "#3f35ff", edge: "#4833ff", accent: "#ffdf27" },
  yellow: { paper: "#ffe437", ink: "#21156b", dots: "#ef8b26", edge: "#4833ff", accent: "#00e9ee" },
};

export function renderSticker(item, value, icon) {
  const { width: w } = item;
  const c = palettes[item.color];
  const outline = `M14 8 L${w - 22} 5 L${w - 8} 17 L${w - 13} 55 L24 61 L7 48 Z`;
  const title = item.label ? `${item.label}: ${value}` : value;
  const size = item.id === "qq" ? 19 : item.id === "school" ? 17.5 : item.label ? 23 : item.id === "github" ? 21 : 17;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="70" viewBox="0 0 ${w} 70" role="img" aria-label="${xml(title)}">
<title>${xml(title)}</title>
<defs><pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.35" fill="${c.dots}"/></pattern><clipPath id="cut"><path d="${outline}"/></clipPath></defs>
<path d="${outline}" fill="${c.edge}" transform="translate(3 4)"/>
<path d="${outline}" fill="${c.paper}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
<g clip-path="url(#cut)"><path d="M${w - 46} 4 H${w} V70 H${w - 90}Z" fill="url(#dots)" opacity=".25"/><path d="M${w - 10} 38 L${w - 32} 61 H${w - 17} L${w} 45Z" fill="${c.accent}"/></g>
<g transform="translate(18 ${item.label ? 21 : 22}) scale(1.08)" fill="${c.ink}">${icon}</g>
<g fill="${c.ink}" font-family="Segoe UI, Noto Sans CJK SC, Microsoft YaHei, Arial, sans-serif" font-weight="750">
${item.label ? `<text x="51" y="26" font-size="12">${xml(item.label)}</text>` : ""}
<text x="51" y="${item.label ? 50 : 42}" font-size="${size}"${item.id === "qq" ? ' font-family="Consolas, monospace"' : ""}>${xml(value)}</text></g>
</svg>\n`;
}

export function renderBridge() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1180" height="34" viewBox="0 0 1180 34" aria-hidden="true">
<defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.2" fill="#00e9ee"/></pattern><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".3" stop-color="white"/><stop offset=".7" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="taper"><rect width="1180" height="34" fill="url(#fade)"/></mask></defs>
<g mask="url(#taper)"><path d="M0 2 H1180 V10 L0 34Z" fill="url(#dots)" opacity=".6"/><path d="M36 12 L192 2 H304 L162 15Z" fill="#4833ff"/><path d="M912 3 L1070 6 L1006 15 L858 11Z" fill="#00e9ee"/><path d="M1064 4 L1110 4 L1087 17Z" fill="#ffe437"/></g>
</svg>\n`;
}

export function renderSection(items, snapshot) {
  const rows = [items.slice(0, 4), items.slice(4)].map((row) => "<div>" + row.map((item) => {
    const value = item.metric ? number(snapshot[item.metric].value) : item.value;
    const alt = item.label ? `${item.label}: ${value}` : value;
    return `<a href="${xml(item.href)}"><img src="./profile/social/${item.id}.svg" width="${item.width}" height="70" align="middle" alt="${xml(alt)}"></a>`;
  }).join(" ") + "</div>");
  return [begin, '<div><img src="./profile/social/bridge.svg" width="100%" align="top" alt=""></div>', ...rows,
    `<img src="${xml(trackerUrl)}" width="1" height="1" alt="">`, end].join("\n");
}

async function main() {
  const check = process.argv.includes("--check");
  const offline = process.argv.includes("--offline") || check;
  const dataPath = resolve(root, ".github/data/social-snapshot.json");
  let snapshot = JSON.parse(await readFile(dataPath, "utf8"));
  if (!offline) snapshot = await refreshSnapshot(snapshot);
  const items = JSON.parse(await readFile(resolve(root, ".github/data/social-links.json"), "utf8"));
  const output = resolve(root, "profile/social");
  if (!check) await mkdir(output, { recursive: true });
  async function emit(name, content) {
    const path = resolve(output, name);
    if (check) assert.equal((await readFile(path, "utf8")).replaceAll("\r\n", "\n"), content, `${name} needs regeneration`);
    else await writeFile(path, content);
  }
  for (const item of items) {
    const iconFile = ["graduation-cap", "gamepad"].includes(item.icon) ? `profile/icons/${item.icon}.svg` : `.github/data/social-icons/${item.icon}.svg`;
    const source = await readFile(resolve(root, iconFile), "utf8");
    const icon = [...source.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*\/?\s*>/g)].map(([, d]) => `<path d="${d}"/>`).join("");
    assert.ok(icon, `${item.icon} has no paths`);
    await emit(`${item.id}.svg`, renderSticker(item, item.metric ? number(snapshot[item.metric].value) : item.value, icon));
  }
  await emit("bridge.svg", renderBridge());
  const readmePath = resolve(root, "README.md");
  const readme = await readFile(readmePath, "utf8");
  assert.ok(block.test(readme), "Social section markers are missing");
  const expected = renderSection(items, snapshot);
  if (check) assert.equal(readme.match(block)[0].replaceAll("\r\n", "\n"), expected, "README social links need regeneration");
  else {
    const newline = readme.includes("\r\n") ? "\r\n" : "\n";
    await writeFile(readmePath, readme.replace(block, expected.replaceAll("\n", newline)));
    if (!offline) await writeFile(dataPath, JSON.stringify(snapshot, null, 2) + "\n");
  }
  console.log(`Social strip ${check ? "verified" : "generated"}: all ${items.length} links and ${metrics.length} live-source values retained.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();

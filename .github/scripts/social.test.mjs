import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import { metrics, parseCounter, refreshSnapshot, renderSection, trackerUrl } from "./generate-social.mjs";

const root = resolve(import.meta.dirname, "../..");
const read = (path) => readFile(resolve(root, path), "utf8");
const items = JSON.parse(await read(".github/data/social-links.json"));
const saved = JSON.parse(await read(".github/data/social-snapshot.json"));
const readme = await read("README.md");
const retained = [
  ["views", "https://github.com/CS-LX"], ["github", "https://github.com/CS-LX"],
  ["school", "https://github.com/CS-LX"], ["repos", "https://github.com/CS-LX?tab=repositories"],
  ["bilibili", "https://space.bilibili.com/312642275"], ["followers", "https://github.com/CS-LX"],
  ["qq", "mailto:1659404657@qq.com"], ["steam", "https://steamcommunity.com/profiles/76561199222124610/"],
  ["taptap", "https://www.taptap.cn/user/570079718"],
];

test("all nine existing destinations, identity fields and numeric values remain accessible", async () => {
  assert.deepEqual(items.map(({ id, href }) => [id, href]), retained);
  assert.equal(items.find(({ id }) => id === "github").value, "CS-LX");
  assert.equal(items.find(({ id }) => id === "school").value, "天津科技大学");
  assert.equal(items.find(({ id }) => id === "qq").value, "1659404657");
  assert.deepEqual(items.filter(({ metric }) => metric).map(({ metric }) => metric).sort(), [...metrics].sort());
  for (const item of items) {
    const svg = await read(`profile/social/${item.id}.svg`);
    const value = item.metric ? new Intl.NumberFormat("en-US").format(saved[item.metric].value) : item.value;
    assert.ok(svg.includes(value), item.id + ": missing information");
    assert.ok(!svg.includes("<image") && !svg.includes("<script"), item.id + ": expected self-contained vector art");
  }
  assert.equal(readme.match(/<!-- PROFILE-SOCIAL:START -->[\s\S]*?<!-- PROFILE-SOCIAL:END -->/)[0].replaceAll("\r\n", "\n"), renderSection(items, saved));
  assert.ok(readme.includes(trackerUrl.replaceAll("&", "&amp;")), "Replacing the visible badge must not disable view counting");
});

test("counter parsing rejects errors and abbreviated or missing numbers", () => {
  assert.equal(parseCounter('<svg aria-label="PROFILE VIEWS: 12,345"></svg>'), 12345);
  assert.equal(parseCounter('<svg><title>PROFILE VIEWS: 0</title></svg>'), 0);
  for (const invalid of ['<svg><title>PROFILE VIEWS: 12.3K</title></svg>', '<svg><title>unavailable</title></svg>', '<html>blocked</html>']) {
    assert.throws(() => parseCounter(invalid));
  }
});

test("a failed data source retains its verified value while other sources refresh", async (t) => {
  t.mock.method(console, "warn", () => {});
  const prior = structuredClone(saved);
  const refreshed = await refreshSnapshot(prior, async (url) => {
    if (url.includes("komarev")) throw new Error("temporary outage");
    if (url.includes("github")) return { ok: true, json: async () => ({ public_repos: 101, followers: 62 }) };
    return { ok: true, json: async () => ({ code: -412, message: "unavailable" }) };
  }, "2026-12-08T00:00:00.000Z");
  assert.deepEqual(refreshed.views, saved.views);
  assert.deepEqual(refreshed.bilibili, saved.bilibili);
  assert.equal(refreshed.repos.value, 101);
  assert.equal(refreshed.followers.value, 62);
  assert.deepEqual(prior, saved, "Refresh must not mutate the fallback snapshot");
  assert.equal(console.warn.mock.callCount(), 2);
});

test("malformed API values never replace the previous snapshot with zero or NaN", async (t) => {
  t.mock.method(console, "warn", () => {});
  const refreshed = await refreshSnapshot(saved, async (url) => ({
    ok: true,
    text: async () => "invalid SVG",
    json: async () => url.includes("github") ? { public_repos: null, followers: -1 } : { code: 0, data: { mid: 312642275, follower: "error" } },
  }));
  assert.deepEqual(refreshed, saved);
  await assert.rejects(refreshSnapshot({}, async () => { throw new Error("offline"); }), /No verified/);
});

test("GitHub retains the nine clickable SVGs and the counter's pixel image", {
  skip: !process.env.VERIFY_GITHUB_MARKDOWN,
}, async () => {
  const response = await fetch("https://api.github.com/markdown", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: renderSection(items, saved), mode: "gfm", context: "CS-LX/CS-LX" }),
    signal: AbortSignal.timeout(30000),
  });
  assert.ok(response.ok);
  const html = await response.text();
  const anchors = [...html.matchAll(/<a\b([^>]*)>(.*?)<\/a>/gs)];
  for (const [id, href] of retained) {
    assert.ok(anchors.some(([, attributes, body]) => attributes.includes(`href="${href}"`) && body.includes(`src="./profile/social/${id}.svg"`)), id + ": link removed by GitHub");
  }
  assert.ok(html.includes(trackerUrl.replaceAll("&", "&amp;")));
  assert.ok(html.includes('width="1" height="1"'));
});

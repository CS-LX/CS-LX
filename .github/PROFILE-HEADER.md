# Profile header maintenance

The README header uses ten flattened WebP display tiles, totaling 1180 × 820 pixels. The three drawn menu labels link to contact email, repositories, and public issues. Update their destinations in `data/header.json`, then run:

```sh
npm ci --prefix .github/scripts/game-library
node .github/scripts/game-library/header.mjs
node .github/scripts/game-library/header.mjs --check
```

Keep adjacent image tags on the same line, without whitespace, and retain `align="top"`. GitHub removes custom layout CSS and image maps; the ordinary image links provide the clickable regions. The image is shared across light and dark themes, with transparent outer corners and a 70-pixel fade at the bottom. The fade begins below the menu text and blends into the actual page background instead of a fixed light/dark color.

The commissioned original, PSD layers, avatar composition script, and full-resolution exports remain outside this public repository. Only publish reduced, flattened display derivatives. Do not put originals into Git history, CI artifacts, SVG data URLs, or build logs. Public display tiles can still be downloaded or reassembled; slicing is for links, not copy protection.

The avatar is a snapshot of the account avatar when the display was composed. Avatar or artwork changes require a new private composition/export. Public CI only verifies the display assets and links, and needs no access to the private artwork repository.

## Social strip

`data/social-links.json` retains the nine original badge destinations and identity fields. `scripts/generate-social.mjs` renders local, transparent SVG stickers and a halftone transition below the illustration. They retain their text size and wrap naturally on narrow screens. Remix Icon sources and their license are in `data/social-icons/`.

The **Update Profile Social Strip** workflow refreshes the four counters every six hours using the existing Komarev, GitHub and Bilibili sources. This is a periodic display snapshot, not a live numeric endpoint. Komarev's documented `style=pixel` image stays in the README so visits continue reaching the original counter. Its counter records requests through GitHub's image proxy, not unique people; fetching the count in CI also makes a request. A source failure preserves its last verified number and emits an Actions warning instead of replacing it with zero. Snapshot timestamps and source URLs are kept in `data/social-snapshot.json`.

```sh
node .github/scripts/generate-social.mjs           # fetch + render
node .github/scripts/generate-social.mjs --offline # style changes using the saved data
node .github/scripts/generate-social.mjs --check   # verify without hitting counters
node --test .github/scripts/social.test.mjs
```

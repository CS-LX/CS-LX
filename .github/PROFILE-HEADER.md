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

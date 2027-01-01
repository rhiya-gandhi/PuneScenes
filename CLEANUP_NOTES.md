# PuneScene Heritage Brick cleanup notes

- Removed the previous homepage hero artwork, old login/register/city artwork, and legacy public image set. Deleted the assets that existed solely for those scenes; the former hand-drawn SVG scene components and their decorative CSS are not used.
- Converted the seven user-provided Pune illustrations to WebP (maximum width 1600px, quality 82) in `frontend/src/assets/pune/`. The source PNGs remain available locally but are not imported into the app or production bundle.
- Replaced the tile strip, underline category treatment, decorative hero smudge, heavy separators, and old scene styling with the cream and stone Heritage Brick rules in `frontend/src/styles/heritage.css`.
- Added data-driven image metadata and hero slide copy in `frontend/src/data/puneImages.js` and `frontend/src/data/heroSlides.js`; added reusable category icons, a clock loader badge, and a designed not-found page.
- Applied supplied imagery to the homepage carousel, auth panels, dashboards, empty states, and footer. Event poster assets remain untouched; events without posters use a title fallback.
- Standardized visible branding to “PuneScene” and updated the push notification worker fallback title.
- Restored text-only event categories in the header and removed planner links from that row. The landing hero has “Explore events” and “Plan My Day” actions. Removed the unrequested place-card strip, “What’s your vibe?” section and its filter logic, and “Tonight in Pune” block. The lower planning callout remains below the neighborhood filter with Plan My Day and Plan a Weekend actions.
- Added reduced-motion handling for carousel and decorative motion. Existing routes, forms, API calls, auth flows, and event state/filter behavior are retained.

## Image placement

| WebP | Used for |
| --- | --- |
| `temple.webp` | First homepage hero slide and temple place card |
| `heritage.webp` | Homepage hero/place card and admin dashboard banner |
| `cafes.webp` | Homepage hero/place card, registration panel, and host dashboard banner |
| `flea-market.webp` | Homepage hero/place card |
| `house.webp` | Login panel and 404 page |
| `skyline.webp` | Homepage footer image strip |
| `river.webp` | Homepage hero/place card, account banner, and empty states |

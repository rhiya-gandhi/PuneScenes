# UI Progress

## Completed

- Improved only the homepage navbar color scheme, backgrounds, and border colors. Kept its layout unchanged.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Improved navbar hover, active, focus, and button interaction states without changing layout or other sections.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Refined only the navbar search bar's spacing, surface, border, and interaction feedback without changing search behavior.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Applied a deep indigo, violet, coral, and mint palette to the homepage hero background and visual accents. Kept content and layout unchanged.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Refined only homepage hero typography, text spacing, and visual hierarchy while preserving wording and layout.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Improved only the homepage hero image frame, shadow, and hover effect without changing its source or layout.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Polished only homepage event category, price, sort, and date filter controls with consistent borders, surfaces, focus, and hover styling.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Updated only the homepage Plan My Day / Plan a Weekend callout background and button appearance.
  - Modified: `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Refreshed only the login page visuals with the shared indigo and violet palette; authentication logic is unchanged.
  - Modified: `frontend/src/components/AuthLayout.jsx`, `frontend/src/App.css`
  - Progress tracking: `UI_PROGRESS.md`
- Restored the login page's original styling at the user's request; authentication logic remains unchanged.
  - Modified: `frontend/src/App.css`, `frontend/src/components/AuthLayout.jsx`
  - Progress tracking: `UI_PROGRESS.md`

## Pending

- Waiting for the next specific UI task.

## Latest task verification

- Improved date/time and venue readability in event cards.
- Files changed: `frontend/src/App.css`, `UI_PROGRESS.md`.
- Manual check: open the homepage and `/events` at desktop and mobile widths; confirm date/time and venue details are easier to read in featured cards and event strips.
- Softened event card metadata colors to warm taupe tones so they sit gently on the card background.
- Changed the landing page hero headline accent from violet to soft peach per user clarification.

## Heritage Brick theme

- Added shared Heritage Brick design tokens and Google font declarations in `frontend/src/styles/theme.css`.
- Added a presentation-only override layer covering the shared header, discovery pages, auth, event details, itinerary, viewer, host, admin, notifications, toasts, and reduced-motion states.
- Added an event-title gradient poster fallback for events without an image and styled event posters with the arch-top frame.
- Added `frontend/CREDITS.md`. No new photos were downloaded; the document records existing local imagery and notes that source attribution metadata was not present in the repository.
- Verification: `npm run build` passed. Vite reports the existing main JS chunk exceeds its 500 kB advisory threshold.

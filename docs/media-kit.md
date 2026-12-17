# Raksha media kit: "Dusk Dune"

The live style guide is at **`/media-kit`** in the app (public, no login). Everything below is rendered there from the real components.

The look: a dusk sky going from teal to ember, an orange dune and a charcoal ground. Square corners, no shadows, a pixel display face for headlines and verdicts, and plain, calm body text.

![Colour](media-kit/colour.jpg)

## Colour
Single source of truth: `frontend/styles/tokens.css` (`@theme static`, so every token exists as a CSS variable and a Tailwind class such as `bg-ink-900` or `text-ember-500`). A test fails the build if a hex colour appears anywhere else in the frontend source.

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#0E0E0E` | App background |
| `ink-900` | `#151413` | Sections, cards |
| `ink-850` | `#1C1B1A` | Raised surfaces, nav, inputs |
| `ink-800` | `#2A2A2A` | Secondary buttons, active tab |
| `line-700` | `#2E2D2B` | Borders, dividers |
| `dusk-teal-700` | `#2B3A3C` | Hero gradient start |
| `dusk-teal-500` | `#4A5A58` | Muted accents |
| `haze-400` | `#B8826A` | Gradient middle |
| `ember-500` | `#E0612B` | **Primary accent**: primary button, focus ring, links |
| `ember-600` | `#C2501F` | Accent hover |
| `ember-300` | `#F08A55` | Accent on dark: prices, links |
| `text-100` | `#EDEDEA` | Primary text |
| `text-300` | `#B9B7B2` | Secondary text |
| `text-500` | `#7C7A75` | Muted text, placeholders |

**Status colours carry meaning only, never decoration:**

| Token | Hex | Means |
|---|---|---|
| `safe-500` | `#5FA37A` | Not a scam; cover active or paid; money in |
| `warn-500` | `#E0A43B` | Suspicious |
| `danger-500` | `#D9473A` | Scam; refused; errors |
| `info-500` | `#6E8C8A` | Neutral: quoted, top-ups, the demo panel |

**Hero:** `linear-gradient(180deg, dusk-teal-700 0%, dusk-teal-500 25%, haze-400 45%, ember-500 62%, ink-900 85%)`, with 4% film grain (`public/grain.png`) and a dune-curve SVG at the foot.

![Type and controls](media-kit/type-controls.jpg)

## Type
- **Display:** Silkscreen (pixel), uppercase, letter-spacing 0.04em. For headings and the big verdict words. The verdict word sizes itself to its card (container query), so "SUSPICIOUS" always fits.
- **Body:** Inter, 16px, line height 1.5.
- **Regional:** Noto Sans Oriya and Noto Sans Devanagari. Every backend message (explanations, red-flag reasons, quotes) uses them and `dir="auto"`.

All four are loaded through `next/font/google`, self-hosted by Next at build time.

## Shape and components
- 2px radius everywhere, 1px `line-700` borders, no shadows: depth comes from the `ink` steps.
- **Primary button:** `ember-500` with `ink-950` text. **Secondary:** `ink-800` with `text-100`.
- **Nav:** a segmented pill group on `ink-850`, with the active item on `ink-800`.
- **Lists:** every list is paginated by the backend and shown in a fixed-height `ScrollPanel` (it scrolls inside, never stretches the page), with `Paginator` below.

![Verdicts and cover](media-kit/verdicts-cover.jpg)

![Lists](media-kit/lists.jpg)

## Accessibility
- Body text on `ink-950` is above 7:1. Ember on ink (about 5.4:1) is used for large text and buttons only.
- Visible ember focus ring on every control.
- Status is never colour alone: each badge also carries the word (SCAM, ACTIVE, ...).

## Logo
`frontend/public/logo.svg`: an original ember shield holding two waves (sea and storm), on the dark ground. It's also the favicon.

## Note
`plan.md` mentions a `tailwind.config.ts`. This project uses Tailwind v4, where the theme lives in CSS (`@theme`), so there is no config file.

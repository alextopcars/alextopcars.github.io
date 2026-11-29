# ALEX.TOPCARS — Design System

**Approved direction:** Premium Cinematic  
**Catalogue:** Light Editorial  
**Motion:** Premium / restrained  
**Scope:** visual layer only; the live catalogue, filters, pagination, customs calculator, Telegram links, commission flow, reviews, Yandex map, credit and online contract builder remain the source of truth.

## 1. Brand idea

A personal automotive boutique, not a generic car-dealer template. The first screen is cinematic and atmospheric; the inventory is calm, bright and editorial. Gold is a controlled accent, not a decoration applied to every element.

## 2. Colour tokens

| Token | Value | Use |
|---|---|---|
| Night | `#071711` | Deepest video/overlay tone |
| Forest | `#0D2B20` | Primary brand green, buttons |
| Forest 2 | `#173D2D` | Secondary surfaces |
| Forest 3 | `#244B38` | Supporting green |
| Gold | `#C6A46A` | Accent, price, rules |
| Gold light | `#E8D1A2` | Text over dark surfaces |
| Paper | `#F6F4EE` | Catalogue and page background |
| Surface | `#FFFEFA` | Cards, forms |
| Ink | `#17251D` | Main text on light surfaces |
| Muted | `#68756C` | Secondary text |
| Line | `#E6E0D4` | Dividers and card borders |

## 3. Typography

- **Brand wordmark:** use the approved logo asset, not a recreated text logo.
- **Brand tagline:** intended family is `Copyright Bolditalic Studio Extra-light 200`; the repository currently contains no local WOFF/WOFF2/TTF/OTF file for it. The preview declares this family first and falls back to Playfair Display/Georgia until a licensed font file is supplied.
- **Editorial headings:** Playfair Display, 500; large, balanced, tight tracking.
- **UI/body:** Manrope; 500–750 depending on hierarchy.
- **Reading sizes:** body 13–15 px desktop, 12–13 px mobile; labels 9–11 px, with adequate contrast.
- Avoid more than two visible type families plus the supplied brand wordmark.

## 4. Layout and spacing

- Maximum content width: 1,440–1,480 px.
- Desktop page gutter: 40–48 px; tablet 28 px; mobile 13–19 px.
- Section rhythm: 64–76 px desktop, 38–48 px mobile.
- Catalogue: primary inventory column + compact calculator panel on desktop; stacked layout on mobile.
- Vehicle grid: 3 columns desktop, 2 tablet, 1 mobile. Existing pagination controls the number of offers shown per page.

## 5. Shape, surfaces and elevation

- Small radius: 12 px; standard: 20 px; large: 30 px.
- Cards use a fine warm border and soft shadow. Avoid heavy black drop-shadows and thick outlines.
- Gold gradient is reserved for primary CTA and key numeric accents.
- Dark glass panels are reserved for video benefits and navigation.
- Light catalogue cards stay neutral white/ivory; avoid dark cards in the inventory.

## 6. Motion

- Timing: 220–450 ms for controls; 650–900 ms for entrance/hero transitions.
- Easing: `cubic-bezier(.22,.61,.36,1)`.
- Hover: small lift (2–5 px), restrained image zoom, subtle border/shadow shift.
- Scroll: smooth anchors and existing video fade only; no scroll hijacking.
- Respect `prefers-reduced-motion`.

## 7. Component rules

### Header
Transparent over the cinematic opening; becomes a dark glass bar after scroll. Keep approved logo, tagline, phone, Telegram and Instagram destinations.

### Hero
Existing continuous forest video, dark left-to-right readability overlay, one editorial headline, concise first-person description, one gold CTA and one outlined catalogue CTA. Preserve pause/fullscreen controls.

### Benefits / import
Benefits use one glass panel. Korea, China and Europe use three quiet numbered cards; no emoji-led UI.

### Catalogue
Light paper background, large heading, filters in a warm white panel, large image cards, clear price hierarchy, explicit status, existing 8-per-page pagination and Telegram detail links. Keep live JSON feeds and loading/error states.

### Calculator
Keep the existing dialog, field names, calculation logic, legal notes and exact-quote Telegram destination. Only visual styling changes.

### Commission / process
Dark boutique commission panel with four clear stages; light process timeline beneath. Preserve terms and request CTA.

### Trust / footer
Real Yandex reviews/map links, real office-location wording, existing credit/DKP/privacy links and Telegram/Instagram contacts.

## 8. Functional invariants

The design preview reuses the current homepage markup and scripts. It must not replace or alter:
- `data/cars.json` or `data/telegram-cars.json`;
- `assets/catalog-groups.js`, `assets/approved-home.js`;
- `assets/auto-import-calculator.js`;
- `assets/single-hero-video.js`;
- Telegram bot/channel links;
- Yandex map, reviews, analytics, credit or DKP pages.

## 9. Preview files

- `design-preview.html` — full homepage clone for visual review.
- `assets/alex-premium-cinematic.css` — visual layer, loaded after existing styles.
- This document — tokens and implementation rules.

The preview is intentionally isolated from `index.html`. Once approved, the visual layer can be applied to the live homepage in a separate reviewed change.

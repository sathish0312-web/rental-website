---
name: Rent Bee TN
description: A cinematic, bilingual local rental marketplace for Tamil Nadu.
colors:
  ink: "#172a35"
  coastal-blue: "#102b38"
  deep-harbor: "#0b1d2b"
  night-navigation: "rgba(8, 24, 35, 0.96)"
  night-sky: "#091824"
  streetlamp-gold: "#f0c77d"
  sea-glass: "#9bd1c4"
  mineral-paper: "#edf2f1"
  mineral-surface: "#f7f8f3"
  ivory: "#f7f2e8"
typography:
  display:
    fontFamily: "Barlow Condensed, Noto Sans Tamil, Nirmala UI, sans-serif"
    fontSize: "clamp(3.25rem, 7.3vw, 6.5rem)"
    fontWeight: 700
    lineHeight: 0.99
    letterSpacing: "-0.065em"
  body:
    fontFamily: "Noto Sans Tamil, Nirmala UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  button:
    fontFamily: "Noto Sans Tamil, Nirmala UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
rounded:
  pill: "999px"
  panel: "1.3rem"
  hero: "1.75rem"
components:
  button-primary:
    backgroundColor: "{colors.streetlamp-gold}"
    textColor: "{colors.coastal-blue}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0.8rem 1.3rem"
    height: "52px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ivory}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0.8rem 1.3rem"
    height: "52px"
  input-search:
    backgroundColor: "#f5f7f3"
    textColor: "{colors.ink}"
    rounded: "12px"
    padding: "12px 16px"
  navigation:
    backgroundColor: "{colors.night-navigation}"
    textColor: "{colors.ivory}"
    height: "76px"
---

# Design System: Rent Bee TN

## Overview

**Creative North Star: "The Living City Atlas"**

Rent Bee TN presents local rental discovery as a projected view of the city: coastal blue sets the night scene, sea-glass linework traces the urban field, and streetlamp gold marks the next action. Barlow Condensed gives English display headlines a sign-like silhouette; Noto Sans Tamil carries both Tamil and English interface copy.

The Chennai artwork is an original, illustrative vector scene with CSS perspective and restrained motion. It is not a street map or a claim about a shop's precise location. Rental content, prices, account status, and shop actions remain real and easy to scan; the cinematic treatment belongs to the city scene, not to operational data.

**Key Characteristics:**
- Cinematic projected city scene with an explicit illustrative label.
- Deep coastal blues balanced by warm gold actions and mineral surfaces.
- High-contrast, direct controls and readable bilingual copy.
- Flat operational information framed by layered city depth.

## Colors

The palette pairs the dark coast at night with sea-glass projection lines, warm streetlamp markers, and mineral daylight surfaces.

### Primary
- **Coastal Blue** (#102b38): Main action-panel color, operation navigation, and the foundation of the projected scene.
- **Streetlamp Gold** (#f0c77d): Primary actions, city route markers, and the visual cue for a next step.

### Secondary
- **Sea Glass** (#9bd1c4): Projection beam and urban linework; use sparingly against deep blue.

### Neutral
- **Night Sky** (#091824): Deepest city atmosphere and the dark edge of the storefront hero.
- **Deep Harbor** (#0b1d2b): Persistent site navigation, footer, and vendor hero.
- **Ink** (#172a35): Text on light surfaces.
- **Mineral Paper** (#edf2f1): Global page background.
- **Mineral Surface** (#f7f8f3): Product and listing surfaces.
- **Ivory** (#f7f2e8): Foreground text on dark scenes.
- **Night Navigation** (rgba(8, 24, 35, 0.96)): Sticky header surface.

### Named Rules
**The City Is a Scene Rule.** The Chennai projection is illustrative, never a precise map or a claim about a shop's position.

**The Gold Marker Rule.** Reserve streetlamp gold for meaningful actions and city markers; do not scatter it as decoration.

## Typography

**Display Font:** Barlow Condensed, with Noto Sans Tamil and system fallbacks
**Body Font:** Noto Sans Tamil, with Nirmala UI and sans-serif fallbacks
**Label/Mono Font:** No separate mono face is used.

**Character:** Display headlines feel like concise city signage. Body copy prioritizes bilingual clarity and familiar, readable forms.

### Hierarchy
- **Display** (700, `clamp(3.25rem, 7.3vw, 6.5rem)`, 0.99 line-height, -0.065em tracking): Storefront hero, balanced to a narrow measure.
- **Headline** (700, `clamp(2.4rem, 5vw, 4.1rem)`, 1.02 line-height): Vendor workspace identity.
- **Title** (600-700, 1.25-2.25rem): Section and panel headings.
- **Body** (400, 1rem, 1.65 line-height): Main explanations and product details.
- **Label** (700, 0.65-0.8rem, 0.1-0.14em tracking): Compact district and state labels; avoid long all-caps copy.

### Named Rules
**The Two-Script Rule.** Keep Tamil and English content on the same readable hierarchy; allow Tamil labels room to wrap.

## Layout

- The main content frame is capped at 1160px. At mobile widths the shell uses 14px side gutters; wider screens use 20px.
- The public hero is a full-bleed scene with copy and actions on the left and the city projection across the right. Mobile shifts the scene above the copy without hiding its actions.
- Categories use a ruled 2-column, 3-column, then 5-column field as width grows; rental listings use 1-2 columns.
- Vendor overview uses a 4-column metrics ledger that becomes 2 columns on mobile, followed by account status and workflow links.
- English and Tamil share the same structure; allow content to expand naturally rather than clipping labels.

## Elevation & Depth

This is a layered system, not a glass dashboard. CSS perspective, the projected city, route lines, and restrained motion create depth in the hero. Vendor data remains on clear, mostly flat surfaces. The sticky navigation uses a soft shadow; rental images gain a soft, offset shadow only on hover. Respect `prefers-reduced-motion` by holding the city scene still.

## Shapes

Primary and secondary actions use pill silhouettes (999px). Vendor panels use measured rounded corners (1.3rem), with the cinematic workspace hero at 1.75rem. The listing field and category areas rely on thin dividers and open edges rather than rounded nested cards.

## Components

### Buttons
- **Shape:** Pill (999px).
- **Primary:** Streetlamp-gold fill, coastal-blue text, 0.8rem 1.3rem padding, and a 52px minimum height.
- **Hover / Focus:** A small lift on hover; a clear 3px keyboard focus outline with offset.
- **Secondary:** Transparent fill with a light outline and ivory text on the hero.

### Chips
- **Style:** Compact rounded labels with opaque, high-contrast backgrounds.
- **State:** District labels identify the active location; verified-shop labels describe existing listing status.

### Cards / Containers
- **Corner Style:** Listing cards remain square-edged; vendor panels use a 1.3rem radius.
- **Background:** Mineral surfaces for rental content; coastal blue for the account action panel.
- **Shadow Strategy:** Flat by default; reserve a soft, offset shadow for hovered rental imagery.
- **Border:** Thin mineral dividers; use gold only for interactive or route markers.
- **Internal Padding:** 1.25rem for listing detail; vendor panels scale from 1.35rem to 2rem.

### Inputs / Fields
- **Style:** Search uses a mineral-white field with dark ink and a distinct gold submit button.
- **Focus:** Keep the visible 3px focus ring with offset on keyboard navigation.
- **Error / Disabled:** Preserve existing form feedback and disabled states; do not signal state with color alone.

### Navigation
- **Style:** Sticky deep-harbor header, white wordmark, centered search on desktop, and district/language/account controls.
- **Mobile:** Search and district controls move into full-width rows; keep account and language actions reachable.

### City Projection
- An original SVG skyline sits on a perspective plane. A slow drift, scan beam, and moving route marks create one restrained cinematic moment. Treat it as atmosphere, not geographic data; keep reduced-motion users on a static frame.

### Vendor Metrics
- Present real business metrics as a ruled ledger, not decorative metric cards. Keep each label next to its value and preserve the mobile 2-column layout.

## Do's and Don'ts

### Do:
- **Do** keep product listings, prices, and account states tied to live product data.
- **Do** label the Chennai scene as illustrative and keep it separate from precise location claims.
- **Do** keep primary actions obvious and preserve bilingual copy and keyboard focus.
- **Do** keep the vendor's booking, listing, subscription, payout, and support links easy to scan.

### Don't:
- **Don't** add decorative sci-fi effects that obscure rental information, controls, or shop tasks.
- **Don't** imply that the illustrative city projection is a real street map or shop locator.
- **Don't** invent products, prices, customers, or business metrics for visual effect.
- **Don't** use motion without a static reduced-motion presentation.

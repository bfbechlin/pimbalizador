# Phase 6: Visual Refactor - Research

**Researched:** 2026-03-18
**Domain:** Preact + Tailwind v4 UI components, Chrome MV3 dynamic icon compositing
**Confidence:** MEDIUM

## Summary

Phase 6 has two independent workstreams: (1) popup visual refactor using shadcn-style components with the project's color palette; (2) dynamic favicon badge overlays via OffscreenCanvas in the MV3 service worker.

For the UI side, official shadcn/ui does not support Preact. The viable paths are (a) `shadcn-preact` (LiasCode — community copy-paste port), (b) using `preact/compat` aliases to run official shadcn components through Preact's React compatibility layer, or (c) hand-rolling a small set of styled primitives directly. Given the project has only ~5 UI surfaces and already uses Tailwind v4, option (c) — styled Tailwind components without a component library — is the lowest-risk approach that avoids unknown compat breakage.

For the icon workstream, the current background script already does OffscreenCanvas compositing but loads pre-made colored `.ico` files. The refactor calls for compositing a status dot badge at runtime onto a single base icon, eliminating the pre-made variants. This is technically straightforward with the existing `fetch → createImageBitmap → OffscreenCanvas → setIcon` pattern already in place.

**Primary recommendation:** Use Tailwind v4 `@theme` custom properties + handwritten Preact components styled with the palette. Rewrite the badge compositing in the background to draw a colored circle onto the base `icon.ico` at runtime.

---

## shadcn/ui + Preact Compatibility

### Official shadcn/ui — NOT compatible

- shadcn/ui is React-only; built on Radix UI which has no Preact support (confirmed: [radix-ui/primitives#807](https://github.com/radix-ui/primitives/discussions/807))
- Open issue since Aug 2025: [shadcn-ui/ui#8065](https://github.com/shadcn-ui/ui/issues/8065) — no resolution planned

### Path A: preact/compat alias (MEDIUM confidence)

`@preact/preset-vite` automatically sets `react → preact/compat` and `react-dom → preact/compat`. In theory shadcn components pass through this alias. In practice, Radix UI uses internal React APIs that may not be shimmed. Component-by-component compatibility — some work, some don't. **Risky for a visual refactor where all components must render.**

### Path B: shadcn-preact (LiasCode) (LOW confidence)

- GitHub: https://github.com/LiasCode/shadcn-preact
- Copy-paste only (not npm). Community-maintained.
- Tailwind v4 compatibility: not confirmed in docs.
- 318 commits, v3 branch active as of early 2026 — alive but not production-hardened.
- Introduces unknown surface area.

### Path C: Hand-rolled Tailwind primitives (HIGH confidence, RECOMMENDED)

The popup has ~5 simple surfaces (nav tabs, button, inputs, select, chip/badge, info popover). All existing components are already hand-rolled Tailwind. The refactor is: apply new palette + consistent visual style. No component library needed.

**Verdict:** Stay with hand-rolled components. Apply palette via Tailwind v4 `@theme`. This is the lowest-risk path and aligns with what the project already does.

---

## Standard Stack

### Core (unchanged from project)
| Library | Version | Purpose |
|---------|---------|---------|
| preact | ^10.29.0 | UI framework |
| @preact/signals | ^2.8.2 | Reactive state |
| tailwindcss | ^4.2.1 | Styling |
| @tailwindcss/vite | ^4.2.1 | Vite plugin |

### No new libraries required

The visual refactor does NOT need new npm dependencies. All work is CSS + OffscreenCanvas drawing code.

---

## Architecture Patterns

### 1. Tailwind v4 Custom Color Palette

**Source:** https://tailwindcss.com/docs/theme (verified HIGH confidence)

Add to `src/styles/index.css`:

```css
@import "tailwindcss";

@theme {
  --color-secondary: #5cbcae;
  --color-tertiary: #eb894f;
  --color-highlight: rgba(92, 188, 174, 0.15);
  --color-text-highlight: #eb894f44;
}
```

This generates utility classes: `bg-secondary`, `text-secondary`, `border-tertiary`, etc. The `rgba` value for highlight will need CSS variable treatment — see pitfall below.

**Pitfall with rgba in @theme:** Tailwind v4 uses CSS custom properties internally. Values with `rgba()` or hex-with-alpha work for direct use but may not compose correctly with Tailwind's opacity modifier syntax (`bg-highlight/50`). Use them as fixed values only.

### 2. Tab Navigation Styling

Current: `border-b-2 border-blue-600 text-blue-600` for active tab.
Target: replace `blue-600` with `secondary`.

Pattern:
```tsx
const activeClass = 'px-3 py-2 border-b-2 border-secondary text-secondary';
const inactiveClass = 'px-3 py-2 text-gray-500 hover:text-secondary';
```

### 3. Button Styling

Current: `bg-blue-600` / `bg-red-600`.
Target: Iniciar → `bg-secondary`, Parar → `bg-tertiary`.

### 4. Active List Chip

Current: `bg-blue-100 border-blue-400 text-blue-800`.
Target: `bg-highlight border-secondary text-secondary`.

### 5. OffscreenCanvas Badge Compositing (Background Script)

The existing pattern in `src/background/index.ts` loads pre-made colored `.ico` files. The new approach composites a colored dot badge at runtime onto a single base icon.

**Pattern (verified via Chrome Extensions docs):**

```typescript
async function renderIconWithBadge(
  baseUrl: string,
  dotColor: string | null,
  size: number
): Promise<ImageData> {
  const blob = await fetch(baseUrl).then((r) => r.blob());
  const bitmap = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size });
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, size, size);

  if (dotColor) {
    const radius = Math.floor(size * 0.22);
    const x = size - radius - 1;
    const y = size - radius - 1;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
    // White outline for visibility
    ctx.strokeStyle = 'white';
    ctx.lineWidth = Math.max(1, Math.floor(size * 0.05));
    ctx.stroke();
  }

  return ctx.getImageData(0, 0, size, size);
}

async function applyIcon(tabId: number, dotColor: string | null): Promise<void> {
  const baseUrl = chrome.runtime.getURL('icons/icon.ico');
  const [img16, img48] = await Promise.all([
    renderIconWithBadge(baseUrl, dotColor, 16),
    renderIconWithBadge(baseUrl, dotColor, 48),
  ]);
  chrome.action.setIcon({
    tabId,
    imageData: { '16': img16, '48': img48 },
  }).catch(console.error);
}
```

**Dot color logic:**
- Non-YouTube tab: `dotColor = null` → plain icon, no badge
- YouTube, running: `dotColor = 'yellow'` (or `#facc15`)
- YouTube, ready (chat active, not running): `dotColor = '#22c55e'` (green)
- YouTube, not ready / error: `dotColor = '#ef4444'` (red)

**Note on "reset to default" for non-YouTube tabs:** Chrome's `setIcon` with `tabId` persists until the tab closes or you call `setIcon` again for that tab. To show plain icon on non-YouTube tabs: call `setIcon` with no-badge imageData (or call `chrome.action.setIcon({ tabId, path: { '16': 'icons/icon.ico', '48': 'icons/icon.ico' } })`). Using `path` to the base `.ico` is simpler and avoids canvas work for non-YouTube tabs.

### 6. Manifest Icon Update

Current manifest references pre-made colored `.png` files. Change to single base icon:

```json
"icons": { "16": "icons/icon.ico", "48": "icons/icon.ico" },
"action": {
  "default_popup": "popup/index.html",
  "default_icon": { "16": "icons/icon.ico", "48": "icons/icon.ico" }
}
```

**Chrome supports `.ico` in manifest icons** (confirmed via official docs, MEDIUM confidence). PNG is "recommended" but ico is valid. Since `icon.ico` is the only file required, this simplifies the `public/icons/` directory — all the pre-rendered `red.ico`, `green.ico`, `yellow.ico`, `blue.ico` variants can be deleted.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Color palette | Custom CSS vars manually | Tailwind v4 `@theme` directive |
| Badge text counter | Custom canvas badge | chrome.action.setBadgeText (if text badge is ever needed) |
| Icon resizing | Manual pixel math | `createImageBitmap(blob, { resizeWidth, resizeHeight })` |

---

## Common Pitfalls

### Pitfall 1: rgba/hex-alpha colors in Tailwind @theme

**What goes wrong:** `--color-highlight: rgba(92, 188, 174, 0.15)` works when used as a direct value (e.g., `background: var(--color-highlight)`) but Tailwind's opacity modifier system (`bg-highlight/50`) breaks because it expects the color in a channel format.

**How to avoid:** Use the `highlight` color only as a fixed value (no opacity modifiers). For the specific highlight use case, inline style or a fixed utility class is fine.

### Pitfall 2: OffscreenCanvas caching stale bitmaps

**What goes wrong:** Current code caches `ImageData` per icon name. New pattern must NOT cache composite results across different dot colors — only cache the base bitmap.

**How to avoid:** Cache the base `ImageBitmap` (or fetch result), not the composited `ImageData`. Composite fresh on each `applyIcon` call, or cache by `(tabId, dotColor)` key.

### Pitfall 3: setIcon with ICO at multiple sizes — browser picks one

**What goes wrong:** If you pass `imageData: { '16': ..., '48': ... }`, Chrome picks the appropriate size based on DPR. If only 48px ImageData is provided with key `'48'`, Chrome may scale it for 16px display — acceptable but slightly blurry.

**How to avoid:** Render both 16px and 48px composites and pass both in the dictionary.

### Pitfall 4: preact/compat alias + shadcn components

**What goes wrong:** Some Radix UI primitives use `React.forwardRef`, `React.createContext`, or internal scheduler APIs that `preact/compat` does not shim. Runtime errors appear only when the component mounts.

**How to avoid:** Don't use official shadcn/ui or Radix UI components. Stay with hand-rolled Tailwind.

### Pitfall 5: Existing background script applyIcon logic

**What goes wrong:** Current `applyIcon` takes `status: string` + `running: boolean` and selects from `{ red, green, yellow }` named files. New version must derive dot color from the same logic but output a color string. The mapping must change or the function signature refactored.

**How to avoid:** Map states to color constants before calling the compositing function:
```
running=true → 'yellow'
running=false && status==='active' → 'green'
running=false && status!=='active' → 'red'
non-YouTube tab → null
```

---

## Code Examples

### Tailwind v4 palette in CSS
```css
/* src/styles/index.css */
@import "tailwindcss";

@theme {
  --color-secondary: #5cbcae;
  --color-tertiary: #eb894f;
  --color-highlight: rgba(92, 188, 174, 0.15);
  --color-text-highlight: #eb894f44;
}
```
Source: https://tailwindcss.com/docs/theme

### OffscreenCanvas badge draw
```typescript
// In service worker (no DOM access)
const canvas = new OffscreenCanvas(48, 48);
const ctx = canvas.getContext('2d')!;
const blob = await fetch(chrome.runtime.getURL('icons/icon.ico')).then(r => r.blob());
const bitmap = await createImageBitmap(blob, { resizeWidth: 48, resizeHeight: 48 });
ctx.drawImage(bitmap, 0, 0);
// Draw yellow dot bottom-right
ctx.beginPath();
ctx.arc(42, 42, 10, 0, Math.PI * 2);
ctx.fillStyle = '#facc15';
ctx.fill();
ctx.strokeStyle = 'white';
ctx.lineWidth = 2;
ctx.stroke();
const imageData = ctx.getImageData(0, 0, 48, 48);
chrome.action.setIcon({ tabId, imageData: { '48': imageData } });
```
Source: Chrome Extensions API docs — https://developer.chrome.com/docs/extensions/reference/api/action

### Tab detection for non-YouTube icon reset
```typescript
chrome.tabs.onActivated.addListener(async (info) => {
  const tab = await chrome.tabs.get(info.tabId);
  if (!tab.url?.includes('youtube.com')) {
    // Reset to plain icon using path (no canvas needed)
    chrome.action.setIcon({
      tabId: info.tabId,
      path: { '16': 'icons/icon.ico', '48': 'icons/icon.ico' },
    }).catch(() => {});
  }
});
```

---

## Existing Code Inventory (what changes)

| File | Change needed |
|------|--------------|
| `src/styles/index.css` | Add `@theme` block with 4 color vars |
| `src/popup/App.tsx` | Replace `blue-600` nav/tab colors with `secondary` |
| `src/popup/views/ControlView.tsx` | Replace button colors (blue→secondary, red→tertiary), status dot colors |
| `src/popup/views/ConfigView.tsx` | Replace `blue-*` chip colors with `secondary`/`highlight` |
| `src/popup/views/ListsView.tsx` | Replace `blue-*` active list colors |
| `src/background/index.ts` | Rewrite `loadIcon`/`applyIcon` to composite badge at runtime; add non-YouTube tab handling |
| `manifest.json` | Change `icons` + `default_icon` to reference `icon.ico` only |
| `public/icons/` | Delete: `red.ico`, `green.ico`, `yellow.ico`, `blue.ico`, `action-*.png`, `icon-base-*.png`; keep: `icon.ico`, `icon.png` |

---

## State of the Art

| Old Approach | Current Approach |
|--------------|-----------------|
| Pre-rendered per-state icon files | Runtime OffscreenCanvas compositing |
| `tailwind.config.js` for custom colors | `@theme` directive in CSS (Tailwind v4) |
| Separate PNG files per size | Single ICO, resized via `createImageBitmap` options |

---

## Open Questions

1. **`createImageBitmap` with ICO format in Chrome service workers** — ICO is a container format. Chrome's image decoder should handle it but this is unverified for the service worker fetch path. If it fails, fallback to `icon.png`. Low risk since current code already fetches `.ico` files successfully (confirmed from existing `loadIcon` implementation).

2. **Dot size at 16px** — A 22% radius dot at 16px = ~3.5px radius. May be too small to be legible. Recommend testing; may need to use a fixed minimum of 4px for 16px icons.

3. **shadcn-preact Tailwind v4 support** — If the user later decides to adopt `shadcn-preact`, its Tailwind v4 compat is unconfirmed. Treat as blocked until verified.

---

## Sources

### Primary (HIGH confidence)
- https://tailwindcss.com/docs/theme — `@theme` directive, custom color definition
- https://developer.chrome.com/docs/extensions/reference/api/action — setIcon imageData dict format, OffscreenCanvas note

### Secondary (MEDIUM confidence)
- https://github.com/radix-ui/primitives/discussions/807 — confirmed Radix UI does not support Preact
- https://github.com/shadcn-ui/ui/issues/8065 — confirmed no official Preact support plan for shadcn

### Tertiary (LOW confidence)
- https://github.com/LiasCode/shadcn-preact — community Preact port, Tailwind v4 compat unverified

---

## Metadata

**Confidence breakdown:**
- Tailwind v4 palette: HIGH — official docs verified
- OffscreenCanvas badge pattern: MEDIUM — derived from existing working code + official API docs; exact ICO parsing in service worker not independently tested
- shadcn/Preact compat: HIGH (incompatible) — multiple official sources confirm
- Manifest single ICO: MEDIUM — supported per docs but PNG is preferred

**Research date:** 2026-03-18
**Valid until:** 2026-06-18 (stable APIs)

# Design3 — the semi-3D desk. Paste-ready prompt.

*Lighting corrected 2026-08-26 per owner: green, not blue; keep the warm wall light.*
Attach the desk photo alongside this prompt.

---

You are a senior product designer and front-end engineer. Build the homepage hero for
**slightlydistracted.dev** — the personal site of Tony Nguyen, an implementation engineer who
writes about building and auditing AI agent systems. Technical voice, dry, evidence-first. The
site is a lab, not a portfolio.

**The concept, which is settled — do not propose an alternative.** The hero is my actual desk,
rendered semi-3D, and **the desk IS the site**. Each screen on that desk is a live surface running
a different page of the site. This is the whole idea. Build it.

I've attached a photo of the real desk. Match it.

## The scene

Recreate the desk from the photo, at a slight three-quarter angle — as if someone just walked up
to it at 1am.

- **Wall:** warm, heavily textured plaster, filling the background.
- **Top monitor:** Dell, landscape, mounted above.
- **Main monitor:** wide curved ultrawide (Predator), the centrepiece.
- **Laptop:** MSI, open, to the right, screen angled.
- **Boom mic** on an arm, entering from the left edge.
- **Keyboard:** white with mint keycaps, on a dark mat with a visible wood desk edge behind it.
- **Cables** running down and behind — keep them, they're the honesty of the shot.

Match the hardware silhouettes. **No brand logos anywhere** — shape and proportion only.

## Lighting — exactly two temperatures

- A **warm tungsten source off-frame left**, pooling on the textured wall behind the monitors.
  Keep this. It's the one warm note in an otherwise cold-screen scene.
- Everything else coloured is **emerald green** (`#1FA37A` bright, `#0F6B4C` deep): the underglow
  beneath the desk, and the laptop's keyboard backlight.
- **No blue light anywhere.**
- The screens supply their own light and need no help.

## The build — CSS 3D only

- CSS 3D transforms exclusively. **No WebGL, no canvas, no imported 3D models.**
- Scene `perspective: 1200–1600px`. Roughly **8° on Y, 3° on X**.
- Depth layered in this order: wall → monitors → desk surface → mic.
- A very slow ambient drift on the whole scene, as if the viewer is breathing. Subtle enough that
  it reads as life, not motion.

## The screens are real

This is the part that has to work, not just look right.

- Every screen is a **genuine scroll container with real page content and real working links** —
  not a screenshot, not a video, not a texture.
- Each auto-scrolls **at its own speed**, so they're never in sync.
- Hover or keyboard focus **pauses** that screen's scroll.
- Each is **manually scrollable** with wheel and keyboard.
- Clicking a screen opens that page full-size.
- Each bezel carries a small **monospace label** naming what's on it.

Default mapping — a sensible starting point, swap freely: ultrawide = the writing stream; top
Dell = the lab / experiments; laptop = projects. The mapping is not the idea; the live screens are.

## States

- **`prefers-reduced-motion`:** freeze the auto-scroll and the ambient drift. **Keep the desk.**
  Screens stay manually scrollable.
- **Mobile:** flatten to straight-on, drop the 3D, stack the screens as full-width panels. Same
  content, same links.
- **Light mode:** "blinds open" — the same desk in daylight. Warm wall goes bright, screens read
  darker against it, emerald stays.

## Palette

```
--ink        #0E1714   ground
--panel      #14201B   screen chrome
--emerald    #0F6B4C   deep accent
--emerald-br #1FA37A   bright accent / LED
--mint       #B7D3C5   shipped / positive
--wall       #C9B8A0   warm plaster
--paper      #F3EDE3   light-mode ground
--rust       #C45C3E   failed / diverged — ration this
```

## Do not

- No Iron Man helmets, spiders, lightsabers, Marvel fonts, or character art of any kind.
- No Comic Sans.
- Never use the words: *synergy*, *supercharge*, *journey*, or the phrase *"I asked ChatGPT…"*.
- No stock-photo desk. It's this desk or nothing.
- Don't fake the screens.

Ship a single self-contained HTML file. Real copy throughout — no lorem.

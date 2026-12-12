# Assembly Business Systems: design system

The brand is "the Mercedes of business systems": dark, monochrome, chrome. Restraint is the premium signal.
Tokens live in `assets/site.css` (`:root`).

## Colour
- Background `#0A0A0B`; deeper sections `#070708`; raised `#0F0F11` / `#141416`
- Text `#F2F2F4`; secondary `#A6A6AE`; labels `#8A8A92`. `#5E5E66` is decorative only, never for text people need to read
- Hairlines `rgba(255,255,255,.08 / .12 / .18)`
- Chrome: the vertical steel gradient on display type only (`.chrome`). No colour accents, no coloured gradients, no glows

## Type
- Display: Archivo at 125% width (Archivo Expanded), weight 500, tight tracking (-0.035em)
- Accent: Fraunces italic, one or two words per headline at most (`.serif`), always the emotional word ("fix it.", "build.")
- Body: Inter Tight 16 to 19px, line-height 1.7, max 64ch
- Labels: Archivo 11px uppercase, +0.28em tracking (`.eyebrow`); JetBrains Mono for numbers and indexes
- Fonts are self-hosted from `assets/fonts/`

## Layout
- 1320px max width, 40px gutters (22px on phones), sections 168px apart (112px on phones)
- Editorial rows separated by hairlines instead of cards. A box needs a reason (a form, a sticky result)
- One primary action per view: the solid pill. Ghost pill for the secondary

## Motion
- GSAP + ScrollTrigger + Lenis; expo-out easing, 1.2 to 1.5s; nothing bounces except the magnetic button release
- Headlines rise line by line behind a mask (SplitText); body follows 0.25s later
- Signature pieces: bezel ring and glint in the hero, the 3D chrome A, the office-to-factory-floor story film (arrival, desk, doors, floor walk, calm), the BuildTrack screen ring
- Chrome sheen travels with scroll; static film grain at 5.5% opacity
- Fine pointers only: thin ring cursor (difference blend) and magnetic buttons
- Everything respects `prefers-reduced-motion`: motion off, content fully visible

## Never
Node-and-dot diagrams, gradient cards, glassmorphism, pill tags on content, emoji, stock AI imagery, invented numbers or testimonials.

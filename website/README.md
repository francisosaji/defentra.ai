# Defentra marketing hero

Landing/hero source for Defentra.ai’s first viewport.

The production app at [defentra.ai](https://defentra.ai) currently ships from a
separate Lovable/TanStack host (not this Python scanner package). This folder is
the in-repo marketing surface so we can iterate on the hero background in git
and open reviewable PRs.

## What changed

Background only: replace the flat cream + dotted field with an immersive
**cyber scanning / coding-UI atmosphere** while keeping:

- Brand voice and mascot
- Headline / subcopy / CTAs
- Defentra notebook
- Scope chips and stat strip

## Motions

1. Horizontal scan beam sweep  
2. Soft 3D-ish scan-plane drift  
3. Faint terminal/code motif drift  

`prefers-reduced-motion` disables them.

## Develop

```bash
cd website
npm install
npm run dev
```

Open http://127.0.0.1:5173/

```bash
npm run build
npm run preview
```

# Defentra marketing hero

Landing/hero source for Defentra.ai’s first viewport.

The production app at [defentra.ai](https://defentra.ai) currently ships from a
separate Lovable/TanStack host (not this Python scanner package). This folder is
the in-repo marketing surface so we can iterate on the hero background in git
and open reviewable PRs.

## What changed

Background only: replace the flat cream + dotted field with a **static,
semi-transparent coding/scan UI backdrop** (faded terminal + SARIF/probe motifs,
low opacity). No video and no background animation.

Kept:

- Brand voice and mascot
- Headline / subcopy / CTAs
- Defentra notebook
- Scope chips and stat strip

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

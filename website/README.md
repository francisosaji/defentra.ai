# Defentra AI marketing website

Responsive React/Vite homepage with the Defentra AI brand, a simulated scan console, and filterable sample findings. The demo uses bundled examples and makes no scan requests.

The homepage retains the production navigation paths for sign-in, signup, billing, and the other marketing pages. Those routes are provided by the deployed site. The standalone Vite preview serves the homepage.

## Preview and build

```sh
cd website
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to type-check and create the static site in `dist/`.

# LAMMA | لَمّة

من اللي في التلاجة... نعمل لَمّة.

An Arabic recipe site: pick what is in the fridge, press RUN, and get the Egyptian home dishes that can be cooked with it. Matching is plain code over a fixed set of 28 recipes; there is no AI in it.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm test         # matching, quantities, recipe data, database rules
npm run build    # type-check, then a static site in dist/
npm run preview  # serve dist/
```

The site is live at https://merroahmed.github.io/lamma/, served from the `gh-pages` branch, which holds the contents of `dist/`.

Routes use the URL hash, so `dist/` works on any static host without rewrite rules.

## Where data lives

Without configuration everything (ingredients, favourites, shopping list, checked steps, reviews) is saved in this browser's `localStorage`, and the review form says so.

To keep it in Supabase as well:

1. Create a project at supabase.com.
2. Run `supabase/schema.sql` in its SQL editor.
3. Turn on **anonymous sign-ins** (Authentication → Sign In / Providers).
4. Copy `.env.example` to `.env` and fill in the project URL and the anon (public) key. Never put the service-role key there.
5. Restart `npm run dev`, or rebuild.

Each browser gets its own anonymous account. Reviews become public without showing who wrote them; everything else is readable only by its owner. The rules are tested in `tests/schema.test.ts` against an in-memory Postgres; the sync code has not yet been run against a live project.

## Layout

- `src/data`: ingredients, substitutions, recipes, photo credits
- `src/lib`: matching (`match.ts`) and serving maths (`quantity.ts`)
- `src/store`: device storage and optional Supabase sync
- `src/intro`: the opening film, its captions, and the still version used for reduced motion or a failed download
- `tools/film`: the 3D scene the film is rendered from
- `tools/e2e.mjs`: walks the whole site in Chrome. `BASE=http://localhost:4173 node tools/e2e.mjs`

## Re-rendering the film

Only needed when changing the intro. Needs Chrome installed.

```
node tools/fetch-models.mjs && node tools/fetch-textures.mjs
npx vite --config tools/film/vite.config.ts        # leave running
cd tools
node film/render.mjs wide && node film/render.mjs tall && node film/render.mjs extras
# move the two mp4 files out of public/film into a folder, then make the small ones the site serves:
node film/shrink.mjs path/to/that/folder
```

## Recipes and pictures

The recipes were written for this project from common Egyptian home practice. They have not been test-cooked or checked against a published source.

Food photos are from Wikimedia Commons and Flickr under Creative Commons or public domain licences; each is credited at `/#/credits` (data in `src/data/photos.json`). Kitchen models and textures: Poly Haven, CC0. Figures: MakeHuman base mesh, CC0. Fonts: Lalezar and IBM Plex Sans Arabic, SIL OFL. The music is synthesised in `tools/film/score.ts`.

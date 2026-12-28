# The Believing Room: cinematic home (concept)

This folder is the source of the cinematic 3D home page. It is built with esbuild and copied into the Next.js app's `public/` folder as `home.html`, and `next.config.ts` serves it at `/`. The rest of the site (pages, CRM, events, portal, CMS, email) is the Next.js app at the repository root; see `../SETUP-PLATFORM.md`.

To preview the scene alone: `npm install && npm run build && npx serve dist`. To see it inside the site, run `npm run sync` here and then `npm run dev` at the repository root.

This is the 3D home page served at `/`. It is plain HTML, CSS and JavaScript with Three.js, bundled by esbuild, with no framework.

The page is one continuous camera take through a venue built in Blender: the auditorium, the stage and proscenium, the panel desk, a cinema camera rig, a Recruiters' Hall of Fame gallery and a foyer with five doors. Scrolling moves the camera from shot to shot. The shot list is in `SCRIPT.md`.

## Files

- `blender/build_venue.py` builds the whole venue in Blender's Python (`bpy` 4.5) and exports glTF. The script makes the seats, stage, proscenium, desk, camera rig, gallery, doors, coffers, sconces and aisle lights. Poly Haven (CC0) provides the armchairs, chandeliers, picture frames, plants, follow spot and the velvet, jacquard, walnut, plank and marble materials.
- `blender/pack.sh` and `blender/pack.mjs` compress the export for the web: meshopt geometry, WebP textures, and the buffer embedded so it ships as `public/venue/venue.json`. `blender/preview.py` renders Cycles previews.
- `blender/bake_lightmaps.py` bakes the light cues into the architecture, so phones and laptops don't calculate light while you scroll. It starts from the shipped venue (decoded by `blender/lightmap-prep.mjs`), slims the heavy props, cuts large faces into a fine grid, and bakes each cue (house, wash, follow spot on the mic and on the emblem, specials, gallery, doors, footlights, occlusion) with bounce light into vertex attributes `_LM0` to `_LM2`. `blender/pack-venue.mjs` packs it into `public/venue/venue.gltf` plus `lm.json` (the bake's scales and the gains that match it to the live lights, kept in `blender/lm-gains.json`). Steps: `node lightmap-prep.mjs`, then `python bake_lightmaps.py --prep`, `--bake all`, `--export`, then `node pack-venue.mjs` (about 25 minutes on two cores). Add `?live` to the page to see the old live lighting for comparison.
- `src/experience.js` runs the venue. The baked architecture is its own scene with no lights at all (unlit materials that mix the baked cues by the current cue levels; metals and the stage floor keep their reflections). Only the moving pieces and small props are lit live, and live shadows are gone. Static pieces are merged per material, so a frame is about 70 to 170 draw calls instead of 280 to 420. The heavy look (ambient occlusion pass, multisampling, sheen, higher resolution) is only for real graphics cards; laptops with built-in graphics get the lighter version. It also runs:
  - the scripted camera (`SHOTS`, one per page section);
  - the light cues for each shot: house lights, stage wash, footlights, follow spot, the four discipline specials and the gallery;
  - volumetric beams and dust;
  - the live feed from the camera's lens to its monitor;
  - the panel's belief lamps;
  - the documents that rise off the desk;
  - the doors that swing open into the booth;
  - the partner logos in the Hall of Fame frames;
  - click-to-inspect.
- `src/curtain.js` is the house curtain. Each row of velvet is a damped spring that chases the traveller track, so the hem lags, swings and settles.
- `src/props.js` holds the real TBR emblem in gold relief, extruded from the official artwork in `public/logo/`. It also draws everything printed in the room: the offer letter with its wax seal, the participation and attendance certificates, panel feedback, nameplates, door and podium signs, the LED wall and the monitor overlay. All documents are marked as illustrative samples.
- `src/stagecraft.js` holds the interactive moments:
  - clickable info points pinned to real objects;
  - "Whose seat?", where the camera glides to each audience's chair and a sponsor can type their brand onto the stage screen;
  - the "pile or room" comparison;
  - the 30-second pitch practice, with the stage screen as its clock;
  - hold-to-applaud;
  - the Season 02 casting-call sign-up, which posts to `/api/submit/waitlist` with `kind: "updates"`;
  - sharing.
- `src/ui.js` holds the custom cursor, decoding labels, the scene scrubber (an edit timeline along the bottom), the title's letter-by-letter reveal and the sound button.
- `src/audio.js` synthesises all of the sound with WebAudio, so there are no audio files. It is off until the visitor turns it on.
- `src/main.js` handles Lenis smooth scroll, the mapping from scroll to shot, captions, the slate and timecode, pointer look-around, clicks on the set, the menu and the booth.
- `src/audition.js` and `src/booth.css` are "Step into the Room", the forms styled as a camera viewfinder. They post to the existing `/api/submit/<form>` routes with the same fields as `src/lib/validation.ts`.
- `index.html` holds all the copy as real HTML, plus SEO meta and JSON-LD. Search engines and AI answer engines read the full page without WebGL. `public/llms.txt` is a plain summary for AI assistants.

Phones get the same take with lighter settings. A portrait screen also gets a wider lens, with the subject lifted above the caption card. Desktops add ambient occlusion (N8AO), which loads only there. Without WebGL2, or with Data Saver on, the page shows a still and the full text.

## Edit and ship

```bash
cd cinematic
npm install
npm run sync     # builds and copies into ../public (home.html, assets, type, env, partners, venue, logo, tex, llms.txt, og.jpg)
```

Then commit and push as usual. `next.config.ts` rewrites `/` to `/home.html`. Its CSP allows `'wasm-unsafe-eval'` so the meshopt decoder can run; that does not allow JavaScript `eval`.

To change the venue, run `blender/build_venue.py` with the Python `bpy` module, then run `blender/pack.sh`. To change a camera move, edit `SHOTS` in `src/experience.js`.

## When Season 02 opens

In `src/audition.js`, set `candidateOpen: true`, and also `audienceOpen: true` for audience seats. In `src/config/site.ts`, set `candidateClosesAt` and `submissionsOpen` to match. While they are `false`, candidate and audience entries are saved through the contact form as early applications, so nothing is lost.

Update the Season 01 numbers, dates and copy in `index.html`. They also appear in the JSON-LD and in `public/llms.txt`.

Add `?demo` to any URL to try the forms without sending anything. Add `?debug` to expose `window.__exp` for checking camera shots.

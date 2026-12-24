# nicksnexus

My personal website: [nickleigh05.github.io/nicksnexus](https://nickleigh05.github.io/nicksnexus/)

The page is a city of glass skyscrapers lying on their sides, after the inner world in Bleach where the wall is the floor. Every tower stands on the same city floor. You start near the roofs, and scrolling leaps from building to building on the way down. A project's windows light up to draw a picture of it. Drag across the glass to cut it.

The weather turns as you go. Rain starts after about 40 seconds, or sooner if you scroll ahead, and the streets flood until the last buildings are under water. Touch the sword in the sky to start or stop the rain. One of the blades by the entrance does something too, and so does typing its name.

## How it works

- **Astro** renders the real page. Text, links and layout are ordinary HTML and CSS.
- **Three.js** measures each `.panel` and builds a tower around it, so changing the text or CSS changes the building.
- The HTML goes through the same camera with CSS 3D transforms, so text stays on its building.
- Scrolling is native. The view holds at each building, then moves on, and drifts to the nearest one if you stop in between.

| File                            | What it does                                                  |
| ------------------------------- | ------------------------------------------------------------- |
| `src/pages/index.astro`         | The words, and the list of projects                           |
| `src/components/Extra.astro`    | The part of each billboard that belongs to one project alone  |
| `src/scripts/billboards.ts`     | Makes those parts work: the search, the network, the swatches |
| `src/scripts/page.ts`           | The menus and the copy button                                 |
| `src/scripts/tower/main.ts`     | Scrolling, weather, colors and the frame loop                 |
| `src/scripts/tower/view.ts`     | Window size, units and the types everything shares            |
| `src/scripts/tower/stops.ts`    | Where each building is and which way it faces                 |
| `src/scripts/tower/route.ts`    | Where the camera is for any scroll position                   |
| `src/scripts/tower/city.ts`     | Builds the towers around the text and the camera's route      |
| `src/scripts/tower/damage.ts`   | Where the blades, broken glass and slashes go                 |
| `src/scripts/tower/scars.ts`    | What the blades, broken glass and slashes look like           |
| `src/scripts/tower/pictures.ts` | The animated pictures, 36 by 24 windows each                  |
| `src/scripts/tower/weather.ts`  | Rain, bubbles and the sword in the sky                        |
| `src/scripts/tower/cut.ts`      | Cutting the glass                                             |
| `src/scripts/tower/shaders.ts`  | The palettes and every material                               |
| `src/data/`                     | The GitHub graph and the LeetCode count, read at build time   |

To add a project, add it to `index.astro`, then give its `id` a place in `stops.ts`, a picture in `pictures.ts` and something of its own in `Extra.astro`. A screenshot is optional: put it in `public/media` and point `real` at it.

The towers all run along one axis, so `stops.ts` is a street plan: when you move a building, keep its footprint clear of the others and of the view of their signs. The screen is always nine units tall, whatever its size. Each place also sets how high the water is there and how stormy it is.

The GitHub graph and the number of LeetCode solutions update whenever the site is built. If GitHub can't be reached, the build uses the saved copies in `src/data`.

With reduced motion turned on, the camera cuts instead of flying and everything holds still. Without WebGL, the page is a plain document.

Type is [Big Shoulders](https://fonts.google.com/specimen/Big+Shoulders) and [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), both under the SIL Open Font License.

## Develop

```sh
npm install
npm run dev      # localhost:4321/nicksnexus
npm run build    # static build to ./dist
npm run check    # types
npm run format   # prettier
```

Pushing to `main` deploys to GitHub Pages.

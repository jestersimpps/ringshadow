# Ringshadow

A real-time strategy game that runs in the browser. Three factions fight over Landfall, a dry world of thin air, scouring dust and iron falling from its rings.

**[Play it](https://ringshadow.vercel.app)** · **[Field guide](https://ringshadow.vercel.app/guide.html)**

![Low Water, a port town built for a sea that never came](art/concepts/map_lowwater.png)

## Factions

| Faction | Who they are | How they fight |
|---|---|---|
| **Lamplighter Corps** | Humans in scrap armour cut from their crashed ship | Longest range, vehicles, and the most ways to spot hidden enemies |
| **The Gloam** | A blind, burrowing swarm | Heals out of combat and hatches free young |
| **The Keth** | Hunters who bend magnetism and gravity | Few and expensive, vanish when they stand still, earn a bounty for kills |

A match has 21 units, 21 buildings and five maps. Another 18 units are finished and can be tried on the proving ground, but cannot be trained in a match yet. You can play a duel or a three-way fight against the computer at three difficulty levels, or watch the computer play itself. There is no multiplayer.

## Run it

You need Node.js 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173. The field guide is at `/guide.html`.

The proving ground at `/proving.html`, where you can stage test battles, needs one extra art file per unit. Build those once with ImageMagick installed:

```
npm run sprites
```

The full test suite needs them too.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Runs all tests |
| `npm run build` | Type check and production build of every page |
| `npm run build:site` | The game and field guide only, in `dist-site` |
| `npx tsx scripts/clips.ts units=linesman` | Films a unit's field guide clips in the game engine (needs `npm run sprites` and ffmpeg) |
| `npx tsx scripts/clips-sites.ts sites=muster` | The same for a building |
| `npm run simulate` | Plays computer matches without graphics |
| `npm run snapshot` | Renders a picture of a match from the command line |

## How it is made

- `src/sim` holds the rules. It has no graphics code and runs on its own in Node.
- `src/render` draws the battlefield as sprites with three.js.
- `src/ui`, `src/audio`, `src/app` and `src/guide` hold the interface, sound, pages and field guide.
- `art` holds the paintings, sculpts and scripts behind the sprites. Units are sculpted and photographed in Blender. Buildings and scenery are painted over block models drawn with the game's camera, so everything shares one angle.
- `docs` holds the combat plan and design studies.

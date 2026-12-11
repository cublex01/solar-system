# Solar System 3D

**Live site:** https://sensational-tarsier-241264.netlify.app/

An interactive 3D solar system in the browser: every planet, dwarf planet and major moon, plus spacecraft, comets,
belts, eclipses and a time machine. No build step. It uses Three.js from a CDN via an import map.

## Run it

Serve this folder with any static server and open it in a browser (it needs an internet connection for Three.js and fonts):

```powershell
python -m http.server 8766 --directory solar-system
```

Then open <http://localhost:8766/>.

## What is in it

- **Worlds:** the Sun, 8 planets, 5 dwarf planets, 22 moons, the ISS, James Webb, Voyager 1 and 2, New Horizons,
  Halley's, Encke and Hale-Bopp comets, the asteroid belt and the Kuiper belt.
- **Real motion:** Earth and the Moon use real position formulas (Meeus), so phases, seasons, day and night and
  eclipses match the calendar. Earth's rotation locks to the real date at slow time rates.
- **Eclipses:** an eclipse finder for the next 16 years. Pick one and the clock glides to it; the Moon's shadow
  falls on Earth, or Earth's shadow turns the Moon red.
- **True scale:** switch between compressed and real sizes and distances; the change morphs smoothly.
- **Surface view:** stand on any world and watch the sky, with real angular sizes and a coloured sky on Earth, Mars,
  Venus and Titan.
- **Time machine:** the minus button runs the clock backward, and plus runs it forward at speeds up to a billion years a second. Go to any year (type `1914`, `44 BC`, `66 million years ago` or `in 5 billion years`), drag through all of time, or jump to an age: the Big Bang, the molten Earth, the first oceans, the Cambrian, Pangaea, the dinosaurs, the ice age, the pyramids and the world wars. The Earth changes with the date (a glowing molten ball, schematic ancient continents, ice sheets), and nothing exists before the Sun was born. Forward in time it shows scientists' projections (a new supercontinent, boiling oceans, the red-giant Sun, a white dwarf), labelled as predictions. Over 130 real events, from the first cave art to today, each with a short factual story, where it happened (pins on the Earth) and why it matters, including slavery and its abolition, both world wars, the Holocaust and the great discoveries, filtered by topic. Today's country outlines (Natural Earth, public domain) are drawn on the Earth: tap a country to see every event that happened there. About 17 events with a journey (Alexander, Hannibal, Marco Polo, Zheng He, Columbus, Magellan, the Black Death, the slave-trade routes, both world wars, COVID-19 and more) grow a moving trail across the globe as the clock runs; press "Follow the journey" to watch it. Routes are schematic, and the outlines are today's borders. **Today** returns to the present and the usual speed.
- **Wormhole to Nibiru:** a glowing wormhole opens beyond Neptune. Press "Enter the wormhole" (or Tools, then
  "Take the wormhole") for a warp-tunnel trip to the imaginary **Nibiru galaxy**: a 90,000-star spiral with a
  five-world system, including the planet **Nibiru** (violet seas, glowing reefs, two moons). A return gate brings you
  home. Everything there is fiction, and the panels say so.
- **The Nibirans:** an imaginary advanced civilization that travels space with ease. Nibiru has glowing cities, an
  orbital **Aurora Ring** with a hub you can visit, and a **Sky Elevator** whose cable climbs from the equator. About 35
  starships stream between the worlds in seconds, and you can follow the flagship **Solace** on its route. In the Nibiru
  system, picking a world plays a quick **fold jump** streak instead of a slow flight.
  Ships are drawn in code in several classes (cruiser, shuttles, couriers, freighters and golden solar-sail clippers),
  with glowing engines, running lights and ribbon trails. Also there: the stepped **Great Ziggurat**, an orbital
  **shipyard** with a cruiser under construction, and a **solar swarm** of mirror sails around the star. A
  winged-disc emblem, a real Mesopotamian symbol, marks the gates, ships and the Ziggurat.
  Walk through the holy gate before the Ziggurat into **Dilmun, the holy garden** (named after the pure land of the
  Sumerian story of Enki and Ninhursag): a wide flower meadow with pink blossom trees, great old trees,
  tall cypresses, date palms with golden dates and jewel trees with lapis leaves and carnelian fruit (as in the
  Epic of Gilgamesh), sunflowers, dahlias and lupins, turquoise brooks with small falls, butterflies, streams and
  falls of light, clear lotus pools with koi under real-looking waterfalls, white birds, drifting petals, a golden sky and a soft choir. It is our own picture, in an imaginary world.
  Over the capital flies a gallery of **famous UFOs reported on Earth**, modelled on what witnesses, pilots and cameras
  described: the Tic Tac (USS Nimitz, 2004), the cube in a sphere, Gimbal and GoFast (US Navy, 2014–2015), the
  McMinnville saucer (1950), Kenneth Arnold's nine crescents (1947), the Belgian black triangle (1989–1990), the
  Phoenix Lights (1997), the foo fighters of World War II and the Rendlesham Forest craft (1980). Tap one to read what
  was seen and what is known, including which have been explained. None has been shown to be an alien craft.
  On the world map, **the Skyport** is a vast airport of light for all of them, plus Adamski's scout ship (1952), the
  O'Hare airport disc (2006) and the Hessdalen lights: glowing holographic pads with info panels, a parking ring where
  craft take off, circle and land, a runway with racing approach lights, hangars, a glass terminal with gates, a
  control tower, a skyway on pillars, a hologram of the Earth and a skyline all round.
  Armoured guards (drawn in code) patrol and stand at every pad. Under a glass dome, **Crash stories** shows what people
  claimed was found: the Roswell wreck and debris, the 1995 "alien autopsy" film and the Area 51 stories, with grey
  figures in glowing tubes and on a table; beside it, **the three kinds** (Greys, Nordics and Reptilians) stand on a
  stage as lifelike 3D statues, raised in code from reference pictures (`textures/aliens`), turning slowly on their pedestals. Each card says plainly what is known: no alien body has ever been shown, and the autopsy film was a fake.
- **Gate network and the Ark:** a ring gate orbits every Nibiran world, with a **gate network map** (Tools, or any
  gate's panel) to fold-jump to any gate, the Ark or the Home gate. **The Ark** is a huge slow-sailing city ship
  with a stepped prow, three spinning habitat rings, golden sails and seven engines.
- **Anunnaki, honestly:** the Nibirans borrow names and art from ancient Mesopotamia (a made-up **Council of Anu**), but
  they are fiction. A **Legend vs. history** card explains what the real tablets say about the Anunnaki and "Nibiru"
  and why the modern ancient-aliens story is not supported by evidence.
- **Origins, how it all began:** open Earth and press **Origins** (or Tools, then "Origins"). Pick one of three
  narrated, cinematic journeys of about 30 seconds per chapter, all drawn in code: **Science** (Big Bang, first stars,
  the solar system, a molten Earth and the Moon-forming impact, oceans and first life, the Cambrian explosion, the
  dinosaurs and the asteroid, humans), **Genesis** (the seven days, Adam and Eve in Eden) and **the Quran** (the heavens
  and the earth, the seven heavens, Adam from clay, the angels, the Garden, forgiveness). Each is told on its own terms.
  God is shown only as light, Genesis figures are faceless silhouettes, and in the Quran's account Adam and the angels
  are light only. A fourth journey, **Earth's future**, follows scientists' projections: the Moon drifting away, a brighter Sun, the last oceans, Andromeda's arrival, the red-giant Sun and a quiet white-dwarf end. A fifth card, **More creation stories**, retells six traditions: Hindu (Rigveda and Puranas), Māori (Ranginui and Papatūānuku), Norse (Prose Edda), Egyptian (Heliopolis), Babylonian (Enuma Elish) and a brief, general Aboriginal Australian Dreaming, with gods and ancestral beings shown only as light and symbols. A sixth card, **Space missions**, tells Apollo 11, Voyager, Cassini–Huygens, the Mars rovers, New Horizons, the James Webb Space Telescope and Artemis in narrated chapters (schematic paths, real facts). **Life of a star** follows a star from a collapsing nebula through ignition, a long life, a red giant or supergiant, and a supernova, to a neutron star or black hole. **Exoplanets** explains how worlds around other stars are found (a live transit light curve and a planet's spectrum) and visits Proxima b, TRAPPIST-1, Kepler-452b and stranger worlds, labelled as artist's impressions. **Powers of Ten** zooms out from Earth to the cosmic web, then dives into an atom, with a live "view width" readout. The player auto-plays; **‹** restarts the chapter and, pressed again, steps back one chapter at a time; a speaker button (or `M`) mutes the narrator while the music keeps playing. Space pauses, ←/→ skip chapters, Esc closes.
- **Planetarium:** Tools, then Planetarium (or search for it). The real sky from where you are, now or any time within 12 hours: stars, the Milky Way (brightest toward the galactic centre, with the dark Great Rift), constellations, the Sun, the phase and direction of the Moon, and the planets, with a "What's up" list of what is above the horizon and when it rises and sets. Drag to look around and scroll to zoom. Choose a city, use your device's location (asked only when you press the button, kept on your device), or enter coordinates. Planet positions are approximate (about a degree).
- **Settings and install:** Tools, then Settings: graphics (Auto, High, Battery saver), reduced motion, larger captions, and an Install button. On a real (non-local) site it installs as an app and keeps pages offline as you explore.
- **Search:** press `/` or Ctrl+K (or the Search button) to find any world, moon, spacecraft or tool and jump to it.
- **Tools:** guided tour, compare worlds, weight calculator, quiz, constellations, ambient music, read-aloud,
  screenshots, and shareable links that remember the world, date, speed and scale.

## Controls

| Key | Action |
| --- | --- |
| Drag / scroll | Orbit / zoom (pinch on touch screens) |
| Space | Pause or play |
| `[` `]` | Slower / faster time |
| `←` `→` | Previous / next world |
| `Esc` | Back to overview (or leave the surface) |
| `/` or Ctrl+K | Search worlds and tools |
| `O` `L` `B` `S` `C` | Orbits, labels, belts, true scale, constellations |

## Code map

```
index.html                 the page: HTML for the panels, loads the styles and src/main.js
sw.js                      offline cache (service worker)
serve.py                   local server (with optional saving for the narration recorder)
src/
  main.js                  the 3D view: scene, clock, camera, input and the animation loop (see its contents list at the top)
  data/                    plain data, no drawing
    data.js                  worlds, moons, spacecraft, timeline events
    nibiru.js                the imaginary Nibiru galaxy and its worlds
    facts.js                 extra facts shown in the info panel
    origins-data.js          chapters and narration text for the Origins journeys
  world/                   maths and drawing for the 3D world
    astro.js                 real Sun and Moon positions, Moon phase, eclipses
    noise.js                 noise functions for procedural textures
    textures.js              planet textures (photos, or painted in code)
    sky.js                   constellations and the Milky Way
    models.js                ships, spacecraft, gates, the Ark and the portal shader
  ui/                      panels and tools around the 3D view
    ui.js                    Tools menu, guided tour, compare, weight calculator, quiz, screenshots
    search.js                the search box
    settings.js              graphics settings and install / offline
    planetarium.js           the real night sky from your location
    audio.js                 narration, music and sound effects
  origins/                 the narrated "Origins" journeys
    origins.js               the player: chapters, captions, controls
    kit.js                   shared drawing helpers for the scenes
    scenes/                  one file per story (science-genesis-quran.js also holds the shared scene list)
  styles/                  CSS: style.css (base), tools, extras, origins, planetarium
tools/                     narration recorder (make-narration.html)
audio/, textures/          recorded narration clips and planet photos
```

## Narration

Every world has a pre-recorded story, spoken by a natural neural female voice (Kokoro "Heart", open source), in
`audio/<id>.mp3`. Clips start instantly, play smoothly and work offline. If a clip is missing, the browser reads the
same text with the best female English voice installed. To re-record (for example after editing the text in
`src/data/data.js`), delete the clips you want redone, start the server with saving enabled, and open the recorder page
(needs Chrome or Edge with WebGPU; it downloads the ~330 MB voice model once):

```powershell
python serve.py 8780 --allow-save
# then open http://localhost:8780/tools/make-narration.html?auto=1
```

## Textures

Photo-real planet maps live in `textures/` (see `textures/README.md` for credits and licence: CC BY 4.0, Solar System
Scope). They are optional: any missing file falls back to a painted texture generated in code.
The Origins animations use the same maps. Worlds nobody has photographed (the young Earth, exoplanets, Pluto) are still
painted, with the real cloud, crater and Sun maps laid over them for detail.

# Heading Zero

Fly an Airbus A320neo in your browser over the real world: satellite imagery, terrain and 3D buildings, real airports and runways, famous landmarks, and a clickable flight deck.

**Play:** https://headingzero.jieyilian.me

## Ways to fly
- **Explore a city**: start in the air over a city and fly a small plane around its landmarks. Simple controls for all ages, and you can't crash.
- **Casual**: fly airport to airport and learn how a real cockpit works, with tips for every switch and each stage of the flight.
- **Expert**: coming soon.

Desktop with keyboard and mouse recommended. Press **H** in flight for all controls.

## Scenery
Real-world scenery streams from [Cesium ion](https://cesium.com/platform/cesium-ion/) (Cesium World Terrain, Bing Maps imagery, Cesium OSM Buildings). If it can't load, the game switches to its built-in classic scenery. You can also pick Classic under **Scenery** in the menu, which is lighter on older computers.

## Run it yourself
It's a static site with no build step. Serve the folder over http(s), for example `python3 -m http.server`, and open `index.html`. To use your own Cesium ion account, replace `CZ.TOKEN` in `cesiumworld.js`.

## Licence and credits
Heading Zero is open source under the GNU General Public License, version 2 or later (see [LICENSE.txt](LICENSE.txt)). The A320neo exterior comes from the FlightGear A320 Family project (GPL-2.0). See [CREDITS.md](CREDITS.md) for all data and library credits.

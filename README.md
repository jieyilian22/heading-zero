# Heading Zero

Fly an Airbus A320neo in your browser over the real world: photoreal 3D cities, real airports and runways, famous landmarks, and a clickable flight deck.

**Play:** https://headingzero.jieyilian.me

## Ways to fly
- **Explore a city**: start in the air over a city and fly a small plane around its landmarks. Simple controls for all ages, and you can't crash.
- **Casual**: fly airport to airport and learn how a real cockpit works, with tips for every switch and each stage of the flight.
- **Expert**: coming soon.

Desktop with keyboard and mouse recommended. Press **H** in flight for all controls.

## Scenery
Real-world scenery streams from [Cesium ion](https://cesium.com/platform/cesium-ion/) on its free Community plan:
- **Photoreal 3D cities** (default): Google Photorealistic 3D Tiles, with Cesium World Terrain underneath for the flight model's ground. The free plan includes 1,000 Google sessions a month, one per page load.
- **Satellite imagery and simple 3D buildings**: Cesium World Terrain, Bing Maps imagery and Cesium OSM Buildings coloured from OpenStreetMap tags. The game switches to this by itself if the photoreal cities can't load (for example once the month's allowance is used up).
- **Classic**: the built-in scenery, lighter on older computers, and the fallback if Cesium can't start.

Pick under **Scenery** in the menu. The mini-map uses Google Maps while the photoreal cities are on (Google's terms don't allow a non-Google map beside them; it counts as one of the plan's 1,000 imagery sessions a month), and OpenStreetMap's standard tiles otherwise.

## Run it yourself
It's a static site with no build step. Serve the folder over http(s), for example `python3 -m http.server`, and open `index.html`. To use your own Cesium ion account, replace `CZ.TOKEN` in `cesiumworld.js`.

## Licence and credits
Heading Zero is open source under the GNU General Public License, version 2 or later (see [LICENSE.txt](LICENSE.txt)). The A320neo exterior comes from the FlightGear A320 Family project (GPL-2.0). See [CREDITS.md](CREDITS.md) for all data and library credits.

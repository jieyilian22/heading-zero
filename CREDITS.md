# Credits and licence

Heading Zero is open source under the GNU General Public License, version 2 or later (see LICENSE.txt).

- Aircraft model: A320neo exterior from the FlightGear A320 Family project
  (https://github.com/legoboyvdlp/A320-family), GPL-2.0. Converted to a compact binary
  for the browser and repainted in a generic livery: no airline, manufacturer or engine-maker
  logos and no registration. Original licence: models/fg-a320neo/LICENSE-GPL2.txt
- 3D engines: three.js r128 (MIT) for the aircraft and cockpit; CesiumJS 1.148.1 (Apache-2.0,
  see cesium/LICENSE.md) for the real-world scenery.
- Real-world scenery, streamed from Cesium ion on the free Community plan (personal, non-commercial use):
  Google Photorealistic 3D Tiles (Map data © Google and its data providers, shown with the Google Maps logo
  and the providers of the tiles in view), Cesium World Terrain, Bing Maps Aerial imagery, and Cesium OSM
  Buildings from OpenStreetMap data (© OpenStreetMap contributors, ODbL). On-screen credits are shown in flight.
- Mini-map: Google Maps (roadmap, through Cesium ion, with Google's logo and map data credit) while the photoreal
  cities are shown; otherwise OpenStreetMap standard tiles (https://tile.openstreetmap.org), © OpenStreetMap
  contributors, used under the OpenStreetMap tile usage policy.
- Classic scenery (used when the real-world scenery is off or unavailable):
  Natural Earth (public domain); AWS Terrain Tiles (SRTM, GMTED2010, ETOPO1 and others); NASA Blue Marble.
- Airports and runways: OurAirports (public domain).
- Airport time zones: OpenFlights airport data (https://openflights.org/data, ODbL), checked by hand.
- Night sky: Tycho-2 star map shipped with CesiumJS, brightened for the screen. Sun and Moon positions from
  standard low-precision formulas (Astronomical Almanac).
- Title screen Earth: day, night and cloud textures by Solar System Scope (https://www.solarsystemscope.com/textures/, CC BY 4.0),
  as resized in the three.js examples.

## In-flight cockpit hardware (Explore controls)
- Gear lever, flap lever, thrust levers, side stick and pushbutton cap in `ui/hw/` were modelled and rendered for Heading Zero in Blender 4.2 (GPL; renders are our own work).
- Studio lighting for those renders: "Studio Small 09" HDRI by Poly Haven, CC0.
- Panel lettering: B612 typeface by Airbus / Intactile Design, SIL Open Font License 1.1.

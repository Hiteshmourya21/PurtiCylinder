# Google Maps link of a named place (branch `v2/maps-link-fix`)
- A link shared from a shop or school leads to its name and an id, without coordinates. "Find" refused it.
- `parseMapArea` reads the area from the id (`0x<S2 cell>:0x<place>`). Against known places it was 5 m, 72 m, 240 m and about 2.5 km off, so it only moves the map. The person taps the exact spot; nothing is saved from the area.
- The id format is not documented by Google. If it changes, the link is refused as before.
- The Google page itself is not opened or read.
- A link shared after pressing and holding on the map has the exact place; the form says so.

# Wood, stone and plaster surfaces

The trophy hall (the second cabinet, at `/cabinet/v2`) covers its walls, floor and stands with photographed surfaces from [Poly Haven](https://polyhaven.com). All of them are under [CC0](https://polyhaven.com/license): free to use for anything, with no credit required. We credit them here anyway.

| Our files in `apps/web/public/surfaces/` | Poly Haven asset | Maps used | Downloaded |
|---|---|---|---|
| `walnut-*` | [Smoked Walnut Veneer](https://polyhaven.com/a/smoked_walnut_veneer) | Colour, relief, roughness | 30 December 2026 |
| `stone-*` | [Marble 01](https://polyhaven.com/a/marble_01) | Colour, relief, roughness | 30 December 2026 |
| `plaster-*` | [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Relief | 30 December 2026 |

Each is the 1K JPG, resized to 1024 and 512 pixels and saved as WebP, with part of a hash of its contents in the name. The viewer darkens and tints them. To replace one, give the new file a new hash, change its name in `packages/cabinet-viewer/src/hall/surfaces.ts` and update this table.

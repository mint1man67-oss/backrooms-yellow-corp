# Asset licences

Every file under `assets/originals/` is the untouched download. The versions the
game actually loads are in `assets/textures/` and `assets/models/ph/`, re-encoded
from these originals.

## Poly Haven (polyhaven.com) — CC0, public domain

CC0 means no attribution is required. We credit them in the in-game credits anyway.

### Surfaces (downloaded 1k JPG, re-encoded to 1024 colour / 512 normal+rough)

| id | used as | source |
|---|---|---|
| dirty_carpet | `assets/textures/carpet` | https://polyhaven.com/a/dirty_carpet |
| ceiling_interior | `assets/textures/ceiling` | https://polyhaven.com/a/ceiling_interior |
| yellow_plaster | `assets/textures/yellow` | https://polyhaven.com/a/yellow_plaster |
| decrepit_wallpaper | `assets/textures/wallpaper` | https://polyhaven.com/a/decrepit_wallpaper |
| concrete_wall_003 | `assets/textures/concrete` | https://polyhaven.com/a/concrete_wall_003 |
| old_linoleum_flooring_01 | `assets/textures/linoleum` | https://polyhaven.com/a/old_linoleum_flooring_01 |
| linoleum_brown | `assets/textures/linoleum_brown` | https://polyhaven.com/a/linoleum_brown |

Re-encode: colour `-resize 1024x1024 -quality 80`, normal `512 -quality 88`,
roughness `512 -quality 85`, `-strip` (no EXIF), then Three.js generates mipmaps.

### HDRIs (1k .hdr, kept as downloaded)

| id | source |
|---|---|
| debris_basement_corridor | https://polyhaven.com/a/debris_basement_corridor |
| large_corridor | https://polyhaven.com/a/large_corridor |

### Props (1k glTF, textures re-encoded to 512 JPG)

`assets/models/ph/<id>/` holds the .gltf, its .bin and its textures.

metal_office_desk, modern_arm_chair_01, SchoolChair_01, SchoolDesk_01,
drawer_cabinet, steel_frame_shelves_01, metal_trash_can,
mounted_fluorescent_lights, hanging_industrial_lamp,
modular_industrial_pipes_01, cardboard_box_01, wooden_crate_01,
metal_tool_chest, fire_alarm, WetFloorSign_01, wall_clock, portable_generator,
wooden_ladder, security_camera_01, painted_wooden_chair_01

Each one is at `https://polyhaven.com/a/<id>`.

## Earlier packs

The Liminal Spaces Kit props (`assets/models/props/`), the character models
(`assets/models/*.glb`) and the audio in `assets/audio/` come from the earlier
free packs; their licences are recorded in `CREDITS.txt` and `assets-credits.json`.

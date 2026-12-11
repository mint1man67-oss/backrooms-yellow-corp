# Audio licences

Every sound in the game is a real recording. Nothing is synthesised any more:
the Web Audio oscillators and noise buffers that used to make the footsteps,
hum, breathing, scare and click are gone.

`assets/originals/audio/` holds the downloads exactly as they came. The files
the game plays are in `assets/audio/`, converted to mono ogg (Vorbis q2,
44.1 kHz) and trimmed. The whole shipped folder is about 530 KB.

## Shipped sounds and where each came from

| game file | source file | pack | author | licence |
|---|---|---|---|---|
| amb_hum_loop.ogg | sfx100v2_loop_machine_02 | 100 CC0 SFX | rubberduck | CC0 |
| amb_roomtone_loop.ogg | ambient_horror | Ambient Horror | techiew | CC0 |
| amb_drone_loop.ogg | sfx100v2_loop_machine_01 | 100 CC0 SFX | rubberduck | CC0 |
| entity_breath_loop.ogg | ghost_breath | Ghost Breath | qubodup | CC0 |
| heartbeat_loop.ogg | heartbeat_slow | Heartbeat Sounds | bart | CC0 |
| step_carpet_01-04.ogg | 01..04-footstep | Footsteps | GboxMikeFozzy | CC0 |
| step_concrete_01-02.ogg | sfx100v2_footstep_01 | 100 CC0 SFX | rubberduck | CC0 |
| step_wet_01-02.ogg | sfx100v2_footstep_wet_01 | 100 CC0 SFX | rubberduck | CC0 |
| entity_step_thud.ogg | hit_01 | 100 CC0 SFX | rubberduck | CC0 |
| scare_scream.ogg | screams (first 1.8 s) | Female high pitched scream SFX | WuxiaScrub | CC0 |
| flick / light_switch_on.ogg | switch_01 | 100 CC0 SFX | rubberduck | CC0 |
| light_switch_off.ogg | switch_02 | 100 CC0 SFX | rubberduck | CC0 |
| ui_click.ogg | click.3 | 10 Clicks and Switches | StarNinjas | CC0 |
| pickup.ogg | sfx100v2_items_01 | 100 CC0 SFX | rubberduck | CC0 |
| door_open_creak.ogg | door_open | 100 CC0 SFX | rubberduck | CC0 |
| door_close_thud.ogg | door_close_01 | 100 CC0 SFX | rubberduck | CC0 |
| sting_level_transition.ogg | sfx100v2_loop_ambient_03 | 100 CC0 SFX | rubberduck | CC0 |

Also downloaded and kept for later: `sfx1/` (100 CC0 SFX), `woodmetal/`
(100 CC0 metal and wood SFX), `clicks/` (10 Clicks and Switches),
`breathing_tired.ogg`, `heartbeat_fast.wav`, `door_montage.mp3`.

## Sources

- 100 CC0 SFX — https://opengameart.org/content/100-cc0-sfx-2 — rubberduck, CC0
- 100 CC0 metal and wood SFX — https://opengameart.org/content/100-cc0-metal-and-wood-sfx — rubberduck, CC0
- 10 Clicks and Switches — https://opengameart.org/content/10-clicks-and-switches — StarNinjas, CC0
- Footsteps — https://opengameart.org/content/footsteps-0 — GboxMikeFozzy, CC0
- Heartbeat Sounds — https://opengameart.org/content/heartbeat-sounds — bart, CC0
- Breathing Tired — https://opengameart.org/content/breathing-tired — mikeask, CC0
- Ghost Breath — https://opengameart.org/content/ghost-breath — qubodup, CC0
- Female high pitched scream SFX — https://opengameart.org/content/female-high-pitched-scream-sfx — WuxiaScrub, CC0
- Ambient Horror — https://opengameart.org/content/ambient-horror — techiew, CC0
- Door open / door close — https://opengameart.org/content/door-open-door-close — Iwan Gabovitch, CC0

## Not from a library

The intercom voice (`assets/pa/`) is 24 lines recorded for this project in
Egyptian Arabic, and the PA subtitles are the same text.

## Conversion

`ffmpeg -i <source> -af "aformat=channel_layouts=mono" -c:a libvorbis -q:a 2 -ar 44100 <file>.ogg`
Loops keep their full length; one-shots are trimmed to the transient.

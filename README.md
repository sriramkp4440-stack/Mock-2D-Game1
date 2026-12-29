# ROBOT PUNCH

A 2D Arcade game built with **HTML5 Canvas**, **CSS3**, and **Vanilla JavaScript** with live HUD state tracking, synthesized robotic BGM/SFX, and 15 progressively challenging levels.

## Features
- **Custom Robot Identity**: The player robot defaults to **Vettaiyan**. Set a different name from the main menu, or use **DEFAULT** to restore it; the name is saved in the browser and shown above the robot in the arena.
- **Selectable Arena Themes**: Neon Stadium is the default; Cyber City and the original Alien World arena are also available and saved between sessions.
- **Custom Robot Avatars**: Choose Vettaiyan or one of four opponent robot designs, then set the player's display name from the neon-themed main menu.
- **Player Robot** vs **4 Opponent Robot Types**:
  - **Striker**: Balanced crimson training bot with a reinforced chest plate.
  - **Scout**: Fast orange runner bot with swept armor fins.
  - **Hover**: Floating cyan-violet drone with side thrusters.
  - **Bruiser**: Heavy purple armored bot (2 hits) with broad plating.
- **15 Levels & Fair Progression**:
  - Each level has a fixed target of bots to defeat and a **03:00** time limit.
  - You get **two chances per run**; the first loss warns you, and after the second loss an in-game warning precedes a Level 1 restart.
  - Clear a level under **1:30** for a **+500 Speed Bonus** and a **02:00** next-level challenge.
- **HUD State Tracking**: Live Score, Best Score, Combo, Target progress, Level, Timer, HP bar, and Game State (`READY`, `FIGHTING`, `PAUSED`, `GAME OVER`, `VICTORY`).
- **Punchy Synthwave Audio**: A louder locally synthesized Web Audio soundtrack with bass, chords, arpeggios, melody, kick, snare, and hi-hat beats, plus punch SFX. No external audio or image downloads are required.
- **Responsive No-Scroll UI**: The arena and menus fit the viewport across mobile, tablet, laptop, and desktop without page or menu scrolling.

## Controls
- **Punch Left**: `A`, `←`, tap/click left side, or `PUNCH LEFT (A)` button
- **Punch Right**: `D`, `→`, tap/click right side, or `PUNCH RIGHT (D)` button
- **Pause / Resume**: `P`, `Enter`, or the pause button. A fourth pause restarts the current level.
- **Back**: `Backspace` closes open menus or opens the leave-fight options.

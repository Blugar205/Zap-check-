Build "Whistle Stop Academy": a painted, side-scrolling train game that teaches my 4-year-old son letters, numbers, colors and more. This is a fresh rebuild of a game we already made together, live at https://claude.ai/artifact/LHSworYcjYdKzay6WvhcgH. Keep everything that worked, fix what was fragile, and build it on a clean architecture. Work on your own, choose sensible defaults instead of asking, and publish a playable build at the end of every phase so he can keep playing.

How to talk to me: confident, direct and short. Never use em dashes. After each phase, tell me what shipped, what you checked and what you need from me.


1. WHO IT IS FOR (the rules that matter most)

- He is 4 and cannot read yet. Nothing he has to do may depend on reading. Every screen, button and question is spoken out loud, and every tap gets a sound and a visible reaction.
- Letters are taught by first letters and letter sounds, never by reading words. Always say the letter first: "T is for turkey", never "Turkey. T is for turkey." Show the big letter while saying it.
- A wrong answer never repeats the same question. Give a gentle hint, then a different question of the same skill, so guessing never wins. No buzzers, no losing, no game over.
- The train moves only when he solves the station problem. First-try answers add power (5 lamps), and each lamp makes the train 14% faster. Explain it in his words: "Power makes your train go faster!"
- He unlocks things fast, so there must be a lot to earn: engines, cars, paint, wheels, shine, horns and smoke.
- Big targets (at least 64 px), no tiny text, no scrolling during play. It runs full screen on an iPad or Android tablet and on a phone, in both orientations.


2. WHAT TO REUSE

All the art is finished and published as files of the current artifact (125 files). Reuse it. Do not redraw or regenerate any of it.

- trains/: 9 legendary engines
- engines/: 10 regular engines
- cars/: 16 cars, plus a paint mask for each (name_m.webp)
- wheels/: 6 spoked wheels (red, blue, green, gold, purple, silver)
- layers/: sky, hills, track and ground strips for spring, summer, fall and winter, a night sky and 4 cut-out clouds
- mountains/: 5 painted mountains (tunnels and distant landmarks)
- trees/: 16 trees, including fall, blossom and snow versions
- buildings/: 6 kinds plus color variants (20 files)
- ui/: logo, greeting plate, Ride button, Train Yard button, ticket coin, ticket

Copy the files into the repo with the Artifact tool (read with paths), or copy them server side at publish time with files entries of the form {artifact, path}.

Read the current index.html from that artifact for every measured value and port them into a manifest. Use it as a reference, not as code to copy:
- ENG_ART and ENG_H: picture sizes, emitter points (stack, cylinders, headlight, effects) and roof profiles
- LEGEND_ART, MTN_ART and the tunnel picks, TREE_ART and TREE_H, BLD_ART and BLD_VARS (with window rectangles)
- LAY: strip sizes and rail rows
- CAR_ART: size, frame line, body ends, native color, paint lightness, roof, windows
- the wheel list, the GEN lesson generators, POOLS, SKILLS, HORNS and SMOKES

Art still missing. Ask me for these, one pack per message: Crane Car, Dinosaur Car, Rocket Car, a station platform, a crossing gate, a station name sign, a map screen backdrop and a question card frame.


3. ARCHITECTURE

- Work in the GitHub repo blugar205/zap-check- on a branch and commit after every milestone. Nothing may live only in a temporary scratchpad. We lost the game file once when a container restarted.
- Layout: src/ (JavaScript split by system), assets/ (the WebP files), assets/manifest.json (all measurements and content tables), tools/ (the Python art pipeline), tests/ (Playwright), and a build script that inlines src/ into one index.html for publishing.
- Systems: save (versioned, with migrations), learning engine, world generator (seeded per ride), renderer (layered scenery), train (layout, engines, cars, wheels, paint, shine), effects (smoke, legendary effects, particles, weather), audio (WebAudio horns and sounds, speech), and screens (home, map, yard, question, results, grown-ups).
- Canvas 2D at devicePixelRatio up to 2. Scale s = clamp(min(H/560, W/640), 0.5, 1.15). Rail line at 64% of screen height, 66% in portrait.
- Publishing: develop in a new artifact. Once the rebuild beats the old game, publish it to the existing URL above, so the tablet shortcut and his saved progress carry over. Keep the save key whistle-stop-academy-v1 and migrate the old save: tickets, stars, unlocked, engines (color, shine), cars (type, color, shine level, wheel), depot, caboose, horns, smokes, name, voice settings and stats.


4. THE GAME

Screens
- Home: the painted logo (tap the brass whistle to toot), the greeting plate with live text such as "All aboard, Engineer Sam!" that shrinks to fit, the painted Ride and Train Yard buttons, and the ticket coin with a live count that fits anything from 1 to 9999 (tap it to hear "You have 25 tickets!"). A train runs through the scenery behind. Full screen button bottom left, Grown-ups bottom right.
- Map: 5 worlds of 4 rides each: Spring Meadow, Summer Sunshine, Fall Forest, Winter Mountain, Starry Night. Up to 3 stars per ride, next ride highlighted.
- Ride: the scenery scrolls and the train stops at 2 or 3 stations, each with one question. Ride 4 of every world and every night ride pass season gates. Tunnels, woods, bridges over rivers, road crossings with a car waiting, farms, houses, a water tower after each station, a signal after each tunnel, floating stars to collect. The End of the Line station finishes the ride and pays tickets and stars.
- Cab panel: speed gauge, throttle from turtle to rabbit, a big green GO button that turns into STOP (label centered), 5 power lamps, horn cord.
- Train Yard: Engines, Cars, Paint, Shine, Horns and Smoke tabs, with the live train on a stage at the top. Every piece of the train is tappable.
- Grown-ups (press and hold to open): name, voice picker with a Try button, sound on or off, learning report (first-try accuracy per skill), Open every ride, Preview everything (an all-unlocked copy held only in memory, with a banner, never saved), hold 2 seconds to reset, and how to lock the tablet (iPad Guided Access, Android screen pinning).

Content (keep these numbers)
- Regular engines (rides finished to unlock, ticket cost, max cars): Little Puffer (0, free, 3), Tank Engine (1, 30, 4), Country Diesel (3, 50, 4), Mountain Steamer (6, 90, 5), Electric Zipper (9, 120, 6), Bullet Express (11, 150, 6), Silver Streamliner (13, 190, 7), Giant Mallet (15, 240, 8), Rocket Racer (17, 300, 9), Big Boy (19, 380, 10).
- Legendary engines (total stars out of 60, ticket cost, effect): Golden Rocket (3, 60, magic sparkles), Fireball Express (6, 90, fireballs), Frost Flyer (10, 120, freezes the track), Thunder Duck (14, 150, lightning), Sonic Boom (19, 190, sound barrier ring), Clockwork Comet (24, 230, glowing gears), Shadow Thunder (30, 280, purple thunder smoke), Blaze Bolt (36, 340, lightning and fire), Lava Giant (44, 420, volcano). Each has its own horn.
- Cars (rides finished to unlock, ticket cost): Boxcar (0, 5), Coal Car (0, 8), Tank Car (1, 10), Passenger Car (2, 12), Log Car (3, 10), Animal Car (4, 15), Mail Car (5, 15), Tractor Car (6, 15), Fruit Car (7, 18), Ice Cream Car (8, 20), Circus Wagon (9, 25), Crane Car (10, 25), Dinosaur Car (11, 30), Rocket Car (12, 30), Fire Truck Car (14, 35), Balloon Car (16, 40), Candy Car (18, 45), Treasure Car (20, 60), and the Caboose (1, 15), which always rides at the end.
- 11 paint colors: red, orange, yellow, green, blue, purple, pink, brown, black, white, gray. Cars repaint through their masks and keep their painted shading. Painted engines keep their own colors.
- Wheels: the 6 painted wheels spin with distance. By default they match the car's paint, the gold shine sets them gold, and he can pick any of them in the Paint tab.
- Shine (10, 20 and 35 tickets): 1 a polish gleam that sweeps across, 2 gold wheels and sparkles, 3 party lights along the roof (never above balloons, cones or lollipops).
- 14 horns, synthesized with WebAudio: Classic Whistle, Big Deep Whistle, Toot Toot, Air Horn, Station Bell, Duck Quack, Elephant Trumpet, Fire Siren, Cow Moo, Space Zap, Royal Fanfare, Dinosaur Roar, Party Horn, Thunder Horn.
- 14 smokes: Puffy, Rainbow, Bubble, Heart, Pickle, Butter, Star, Llama, Water Splash, Confetti, Fire, Snowflake, Unicorn, Dino. Rainbow means real red, orange, yellow, green, blue, indigo and violet plumes, never rainbow emoji. Novelty smokes stay light and airy.
- Tappable world: animals ("C is for cow" with the big letter), trees (shake, then leaves, petals or snow fall), the sun and the moon, the car at a crossing, stars, and every train car (says its color and name).


5. LEARNING DESIGN

- Lesson types: color, count, shape, big or small, cargo, letter, season, number, first letter, more or less, letter picture, pattern, add, next number, lowercase letter, subtract, rhyme.
- By world: Spring (colors, counting to 5, shapes, big and small, cargo, letter names, seasons), Summer (numbers to 10, letter names, first letters, more or less), Fall (first letters, letter pictures, patterns), Winter (adding, next number, lowercase letters), Night (taking away, rhymes, number order). No word reading at any level.
- New this time: adapt each skill from first-try accuracy (step it up after 4 first-try wins in a row, down after 2 misses), and bring back letters he missed more often until he gets them.
- Every question is spoken, every answer choice speaks when tapped, and praise is specific: "Yes! That car is red!"


6. LOOK AND FEEL

- Painted scenery in four layers: sky with drifting cut-out clouds (parallax 0.03), hills (0.4), the painted track (the top of the near rail is where the wheels roll), and the grass and soil cutaway in front. Season versions crossfade over 320 px at each gate. Night uses the night sky, twinkling stars, a crescent moon, a dark overlay and a glow pass for windows, lamps and the headlight.
- Painted mountains for tunnels and the distant skyline, painted trees and buildings with seasonal and color variants that change by level, rivers cut into the soil under trestle bridges.
- Fonts: Lilita One for display, Andika for spoken and read text (it was designed for early readers), Bitter for plates and numbers. Ink #1b2747, brass and warm paper.
- Speech: pick the best installed voice (Enhanced or Premium first), say letter names phonetically ("dee", "ay"), and offer a voice picker. Bigger upgrade: pre-generate every spoken line as audio files with a high-quality TTS voice during the build. Ask me for the API key through the credential form. Fall back to speech synthesis when a line has no file.


7. ART PIPELINE (for any new art I send)

Python with Pillow, numpy and scipy in a venv, run with -I, scripts kept in tools/.
- My sheets come on flat gray. Cut by flooding from the edges through a color-distance barrier (about 26 to 34), also clear enclosed background pockets (between spokes, under balloons, between logs), unblend the edge alpha against the fitted background, trim, and save WebP at about quality 85.
- Measure and store as fractions in the manifest: emitter points, a 40-sample roof profile, the frame bottom line, body ends, windows, and a paint mask with the native color and its mean lightness.
- Make seasonal variants offline: a hue remap for fall, a lightness-to-snow ramp for winter, snow bands under evergreen tiers.
- Scenery strips: mirror-tile organic strips. Trim the track to a whole number of tie spacings so it loops cleanly. The ties lean, so mirroring the track breaks them.
- Pictures I send while you are mid-task are not saved as files, only in the session transcript. If that happens, extract them from the transcript JSONL (base64 image blocks) instead of asking me to resend.
- Show me a contact sheet of every cut before wiring it in.


8. HARD-WON RENDERING RULES

- Paint the whole canvas every frame. Stale pixels smear when the scene scrolls.
- Emoji drawn on a canvas take on the fill color's transparency. Set an opaque fill before drawing one. This bug left the tappable animals almost invisible in the old game.
- No ctx.filter (Safari ignores it). Clamp drawImage source rectangles inside the image. Round tile seams to whole pixels.
- Never use getImageData on images: the artifact frame can taint the canvas. Recolor with blend modes instead: screen or multiply toward the target lightness, then the color blend, all inside the mask. Cache each car and color combination once.
- Glow passes draw on top of everything, so mask scenery windows wherever the train is in front of them.
- Load every image asynchronously with a drawn fallback, and never block a frame.
- Hit boxes come from the drawn art sizes, not from fixed numbers.
- Budget: under 12 ms per frame in headless Chromium with a full, fully shined 10-car train.


9. BUILD ORDER (publish a playable build after each phase)

1. Skeleton: repo, build script, manifest, save with migration, home screen, map. Done when home and map show the painted art and an old save loads correctly.
2. Ride core: scenery layers, track, painted engines and cars on spinning wheels, cab panel, stations, every lesson type, power, stars, tickets, results.
3. World: tunnels, bridges and rivers, crossings, woods, buildings, trees, animals, season gates, night.
4. Train Yard: engines, cars, paint through masks, wheels, shine, horns, smoke, legendary engines with their effects.
5. Grown-ups, preview mode, learning report, adaptive difficulty, voice upgrade.
6. Polish: sounds, particles and transitions, plus the missing art as I send it.


10. TESTING (every phase)

- Playwright with the preinstalled Chromium. Screenshots at phone 390x844 and 844x390, tablet 820x1180 and 1180x820, laptop 1100x700 and monitor 1920x1080, covering every season, night, a bridge, a crossing, a tunnel and a season gate. Zero console errors.
- Flow tests: a station opens a question, a wrong answer brings a different question, a right answer adds power, a finished ride pays out, preview mode never writes the save, and an old save migrates cleanly.
- Look at the screenshots yourself and fix anything that looks wrong before you publish.

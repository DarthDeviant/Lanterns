# Green Lantern Corps · Sector 2814

Three virtual rings, three matching lanterns and twelve 3D constructs. The app runs as a static website. All fonts, artwork and tracking files are included.

## Run locally

From the extracted project folder, run `python3 -m http.server 3000 --bind 127.0.0.1` and open http://localhost:3000 in a recent browser. For other devices, serve this directory over HTTPS. The JavaScript modules and camera API require a server.

On first launch the browser asks for camera and microphone access together. The app immediately closes the test stream. On later visits it skips this initial check if permission was granted. Your browser may ask again if you chose one-time access or permissions have expired. If the request was blocked, allow the devices in site settings. You can still use the visual demo without either device.

## Controls

- Select **Hal Jordan**, **Guy Gardner** or **2011** at the top, or press **R** to switch rings. Hal Jordan is the default. Each ring remembers its last selection during a session.
- **Try demo** starts a preview without camera permission. Move your mouse or drag on the viewer to position the ring. Press and hold to project, then release to dismiss the projection.
- **Activate ring** opens the camera. Show one open hand first, with the fingers separated and the entire hand in view. Close your fist and hold for about two seconds to project the chosen construct. Open your hand to release most projections. The tools and wearables have their own controls below.
- Select **Ring fit** in camera mode to choose a finger and adjust the diameter and position. Position runs from the base knuckle toward the first finger joint. Settings are saved in this browser. Reset restores the middle finger at 100% size and 47% position.
- **Snap with either hand** to cycle forward. Touch your thumb to your middle finger, then flick your middle finger into your palm. Keep both fingertips visible. The camera reads movement, so no microphone is needed. Lower both hands briefly to change the ring hand.
- Keep your fist closed for about three seconds to expand Hal’s shield or Guy’s cube around you.
- Choose a construct using the cards, the arrows in the viewer or keys 1–6. In demo mode, the keyboard arrow keys also cycle through the choices.
- The switch beside Constructs leaves the ring visible while disabling projections. Sound starts after you activate the camera or demo. Use the speaker button to mute it. The browser remembers this setting.
- Use Stop camera to release the camera. Frames are processed locally. The app has no analytics, upload endpoint or video recording.

## Ring charge and the oath

| Ring | Charging lantern | Constructs |
| --- | --- | --- |
| Hal Jordan | Original green glass lantern with brass trim | Hal Jordan |
| Guy Gardner | Black ribbed glass and gold, with a recessed square socket | Guy Gardner |
| 2011 | Sculpted alien lantern with a circular iris | Hal Jordan |

Guy’s lantern stays black and gold while you slide the ring. Docking starts a green and lime pulse inside the glass. The pulse fades on withdrawal. Reduced motion replaces the pulse with steady illumination. The effect runs in the charging scene. The GLB shows the unpowered state.

The ring starts at 100%. All three rings share one reserve while the page is open. Keeping a construct active consumes charge. Releasing it or turning off constructs stops the drain. A full charge can sustain the cube for 18 seconds or the shield for 22 seconds. The band lasts 180 seconds. Other constructs fall between these extremes.

When charge reaches zero, the lens light and warning blink, and the voice alert plays if sound is on. The lantern stays in the **Charge rings** section below the construct menu. Tap the warning to jump there, including from fullscreen. The ring body stays solid, including in the charger. With reduced motion enabled the warning and light stay steady.

Drag the ring right into the lantern socket, tap the socket or focus the ring and press End. The camera can stay on. You can also use the charger without a camera. The microphone starts when the ring connects. At **Listening**, read the displayed oath aloud. The lantern lights up on contact, and words turn green as charge returns. Repeat from the underlined word if the highlight stalls. Disconnect or drag the ring back to pause, then reconnect to continue. After the last word, the mic closes and the ring returns to 100%. The ring glows as it slides out of the socket automatically. Select **Back to ring** and open your ring hand before forming a new construct.

You can top up before reaching zero or practice with a full ring. Using a construct during an interrupted top-up keeps the partial charge and starts a fresh oath next time. A depleted ring stays locked until you finish the oath.

The speech engine and English model start loading below 40% charge or when the ring connects, whichever comes first. Allow time for roughly 47 MB on first use. Recognition runs in this browser without a speech service. No microphone audio is stored or uploaded. An up-to-date browser with microphone access and WebAssembly is required.

## Using the constructs

To get started, show the ring hand first. Once the ring appears, bring your other hand into view. Use camera mode to wear or grab constructs. The demo previews the models and supports live microphone playback.

- **Hal’s blade and hammer** appear in the air while you hold a ring fist. Move your other palm over the handle, then close that hand. Once the grip is attached, you can relax your ring hand. Move and turn the gripping hand to wield the tool. Open it to let go. Keeping the ring fist closed summons the floating tool again.
- **Hal’s band** starts as a floating strap. Grab its center with your free hand. It wraps around that wrist and stays there after you open your hand. Select **Dismiss** to take it off.
- **Guy’s oven mitts** form on each visible hand. Keep the ring fist closed until **Dismiss** appears, then open and move both hands freely. Each mitt follows its own wrist and curls as you make a fist. Keep your fingers close together for the best fit. Select **Dismiss** to remove both mitts.
- **Guy’s muzzle** can become a helmet in camera mode. Form it with a closed fist, then bring the muzzle or your ring fist near your face. You can also select **Wear helmet** once your face is in view. Open your hand after fitting. The helmet follows your head until you select **Dismiss**, change constructs, run out of power or leave the frame for more than a moment.
- **Guy’s megaphone** plays your voice live through the device speakers with a filtered, amplified tone and a short echo. With sound on, close your ring fist to broadcast. The microphone is already armed. Start with a low speaker volume and use the Level slider to adjust playback. Headphones help prevent feedback. Open the ring hand to stop the microphone. The mic releases when you change constructs, hide the tab or exit. Tap the mic to disable automatic playback. In the demo, selecting the megaphone with sound on starts a short live preview. Hold the viewer to speak again. Audio stays on your device and is never recorded.

## Hidden interaction

Grab Hal’s hammer and swing it to the edge of the viewer or bring it to a sharp stop. The page cracks and nearby interface pieces break apart. Select the drill and hold the spinning tip over the damage to rebuild it. You can also tap a spot in the viewer with the hammer or drill formed. In the demo, use keys 3 and 6 to switch between the tools. Switching rings or leaving the viewer restores all pieces.

## 3D constructs

| Key | Hal Jordan | Guy Gardner |
| --- | --- | --- |
| 1 | Shield | The Finger |
| 2 | Blade | Megaphone |
| 3 | Hammer | Cube |
| 4 | Lance | Oven mitts |
| 5 | Band | Claw |
| 6 | Drill | Muzzle |

Constructs float a short distance from the ring. The shield and cube grow around the visible wearer. The app estimates the wearer’s outline locally with MediaPipe Selfie Segmenter and uses a frame-sized approximation when the outline is unavailable. A shader reveals the surface from the attachment point and dissolves it on release. The web app uses prerendered views while loading and on browsers without WebGL 2.

## Project files

- `index.html` contains the interface and SVG icons.
- `style.css` contains responsive layout and typography.
- `access.js` requests both permissions on first use. `charging.js` controls the interactive charging station. `model-source/lantern.js` renders the selected ring and its matching battery, including the contact alignment and lighting. The charging scene uses a still fallback when WebGL is unavailable.
- `battery.js` sets the available seconds for each construct. `oath.js` coordinates the spoken recharge with the local Vosk engine in `speech/`.
- `damage.js` handles impact detection and reversible particle effects.
- `app.js` handles the camera, demo, controls and canvas rendering.
- `interaction.js` controls free-hand pickup, placement, release and the independent fit of each mitt. `megaphone.js` handles mic permission, audio processing and cleanup.
- `detection.js` and `hand-worker.js` process one frame at a time. Browsers without the required worker support use the main thread. `fitting.js` handles hand selection, fit, smoothing and gesture recognition.
- `hardlight.js` defines all twelve meshes and their shaders. `sound.js` mixes two short effects in `assets/` with a synthesized hum and release.
- `assets/` contains the 3D rings, fallback renders, construct thumbnails, logo and fonts.
- `vision/` contains MediaPipe Tasks Vision 0.10.21 and the float16 Hand Landmarker model v1. The tracking runtime loads on camera use.

For static hosting, keep the folder structure and serve .mjs as JavaScript, .wasm as application/wasm, and .task as binary data. Use a top-level secure page or an iframe with camera and microphone permissions for the corresponding features.

## Tracking and sound

The camera view pairs each displayed frame with its own measurements. Dark lighting, motion blur, very close hands and hidden knuckles can interrupt tracking. Start with one hand near the center. The face and lens appear on the back of the hand. Turning your palm toward the camera reveals the silver underside. The orientation comes from handedness, knuckle order and depth. A very tight fist or an edge-on hand can make that estimate ambiguous.

The charge and snap use short excerpts from the supplied Lanterns compilation near 00:10 and 00:13, trimmed and retimed. The release combines a descending synthesized tone with the slowed snap. The source videos are not bundled. For public redistribution, make sure you have rights to use the audio and branding.

## Credits

- [Vosk](https://alphacephei.com/vosk/) small US English model 0.15 and [vosk-browser](https://github.com/ccoreilly/vosk-browser) 0.0.8, Apache 2.0. See speech/NOTICE.txt and speech/LICENSE.txt.
- The depletion warning was synthesized using the CMU Flite RMS voice through FFmpeg with additional audio processing.

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.21) from Google, Apache 2.0. The license is included in vision/LICENSE.txt.
- [Selfie Segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite) from Google runs in body-worker.js. The coverage.js module sizes the shield and cube.
- [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) from Google, [model bundle](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task). The muzzle loads this on demand. Face landmarks are fitted in face.js and stay on the device.
- [Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) from Google, [model bundle](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task).
- Manrope, Barlow Condensed and Exo 2 via Fontsource, SIL Open Font License 1.1. Font licenses are in assets/.

## 3D rings

Select the opening ring or the 3D button to view the model. Drag in either direction to rotate, use + and − to zoom, and use the reset arrow to return to a straight-on view. The arrow keys also rotate the model. Select Save GLB to download it or Done to return to the camera controls.

The default model is `assets/Emerald.glb`. The second model, `assets/Gardner.glb`, uses layered translucent emerald rails, a recessed lens, textured silver shoulders and a polished bore. The 2011 ring is in `models/GildedEmerald.glb`. All three include physical materials, textures and normals at the standard glTF meter scale. `ring.js` applies the studio lighting and masks the back of the band against a finger-shaped depth surface. To limit camera lag, the live view uses 288 angles for each model in `assets/emerald-360.webp`, `assets/guy-360.webp` and `assets/legacy-360.webp`. The app draws the emerald glow at the projected position of the lens. The app uses renders of the same model while loading or when WebGL 2 is unavailable. The fallback has four viewing angles.

The visible proportions come from the supplied photos. All three rings assume a 20 mm bore. Hal’s ring has a 20.4 × 21.6 mm face and a tapered underside. The back and internal construction are estimates. The cracks and metal pitting use surface textures. This visual model contains separate, overlapping parts and is intended for rendering. Fabrication would require a separate manufacturing model and measured dimensions.

Three.js r177 is bundled for local use under its MIT license in assets/three-LICENSE.txt.

### Editing the geometry

The GLBs are ready to use. The web app does not require a package installation. To rebuild the models, run `npm install` inside `model-source` and serve that folder over HTTP. Open `index.html` to generate Hal’s ring or `gardner.html` for Guy’s ring. Save the downloaded model into `assets`.

After replacing a model, open the served app in Chromium and select the matching ring. Run `import("./model-source/bake.js")` in the browser console. Save the downloaded WebP file into `assets` and reload. This regenerates the 32 by 9 atlas of camera views.

## Additional model files

Open http://localhost:3000/models/ to inspect or download each new design. Drag to rotate and scroll to zoom. These are the same GLBs used in the main experience.

- DarkLantern.glb is Guy’s ribbed obsidian battery with gold seams, a pivoting bail design and a recessed brass coupling.
- PrismLantern.glb is the 2011 battery with an open handle, divided foot and four concentric emitters.
- GildedEmerald.glb is the 2011 ring with a stepped emerald bezel, gold collet and hammered shank.

These are display models in meters, with proportions estimated from reference images and a 20 mm ring bore. Each GLB includes its own materials and textures. Open the files directly in Blender or a compatible glTF viewer. Reflective and translucent parts look best with environment lighting.

The generator is in model-source/collection.js. To edit and export, run `npm install` and `npx esbuild collection.js --bundle --outfile=collection.bundle.js` inside model-source. Serve the project locally and open the models page. In the browser console, run the following with the desired file name.

```js
await import('../model-source/collection.bundle.js')
const name = 'GildedEmerald'
const data = await window.buildModel(name)
const link = document.createElement('a')
link.download = name + '.glb'
link.href = 'data:model/gltf-binary;base64,' + data
link.click()
```

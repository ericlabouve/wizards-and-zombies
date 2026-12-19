# Nightward native audio

The packaged game reads two 24 kHz banks. Everything plays offline.

* `Content/AstraData/Tide.pcm` supplies the title and Astra’s World. Its 149 clips include 44 musical cues, 20 percussion layers, 59 spoken readings and 26 effects.
* `Content/AstraData/Realms.pcm` loads on first entry to Adventure or the other Endless maps. It adds 29 two-layer scores, 56 spoken readings and 27 effects. The Unreal procedural stream decodes each score as needed, so a frame spent loading the next room can still have continuous music.

## Music and combat

The title uses a music box. The Salt Wake opens with a lilting sea march, the Inverted Sea uses submerged voices and glass, the Dead Engine runs on a syncopated clockwork bass, and the salt plain of Astra’s World opens in five beats with felt piano and strings. The return journey uses the browser’s alternate arrangements. Each guardian has a separate battle theme with a second instrumental passage. Nearby enemies and low guardian health bring up the percussion.

After 180 seconds of playback in one musical setting, the mixer crossfades to another piece over four seconds. Pausing a solo run stops that clock. A cinematic or fight can interrupt the fade. The three travel cues follow the 10.5, 14 and 10.5 second camera sequences. A surf swell crests at the sky reveal.

Nacre sings, Sirocco shrieks, and Asterion bellows. Dawn and Dusk call at different pitches during their entrance and telegraph their attacks by sound. [Procession](Art/procession.mjs) synthesizes these calls using pitch contours, breath noise and resonant filters. [Audio.inl](Source/Astral/Audio.inl) mixes them under speech. Music cycles through Full, Soft and Off. Sound mutes the whole mix while preserving the master slider and music setting.

## Adventure and the other Endless maps

Nine scores use Nightward’s [original browser arrangements](../Tools/compose-score.mjs). [Realms audio](Art/realms-audio.mjs) adds 20 original movements, including separate boxing, smoke duel and aerial dragon music. The same script synthesizes the environmental loops, impact sounds and creature calls. [RealmAudio.inl](Source/Astral/RealmAudio.inl) selects the theme, soundscape and spoken cue for each scene. A short fade softens skips and scene changes.

Adventure uses the project’s rendered [story voices](../Tools/compose-story-voices.mjs) from the same Kokoro model documented below. Aster uses bm_george, Elara bf_emma, Orren am_michael, Ivara af_heart and Sable am_fenrir. Regenerate Sable’s eight native dialogue clips separately with `node Tools/compose-story-voices.mjs --native-sable` before rebuilding the Realms bank. The browser recordings stay in their original archive. Only the rendered audio is included in the game.

From the project root, rebuild with `node Astra/Art/realms-audio.mjs`, then run `node Astra/Tests/realm-audio.test.mjs` with a C++20 compiler. The test checks for bank key collisions, verifies all dialogue windows, compares both native music channels sample by sample to the browser decoder and checks the loop seams. Regenerate the source recordings with `node Tools/compose-story-voices.mjs` only when changing the Adventure script. Set up the voice studio first as described below.

## Rebuild Astra’s World

Run from the project root. For music or effects edits, run `node Astra/Art/audio.mjs`. It uses the checked-in voice recordings and the project’s [browser score](../Web/tideBook.js). No speech model is needed for this step.

For *dialogue changes*, edit [lines.mjs](Art/lines.mjs), then run the following commands in order.

```sh
npm install --prefix .web-build/voice-studio kokoro-js@1.2.1
node Astra/Art/lines.mjs
node Astra/Art/speech.mjs
node Astra/Art/audio.mjs
```

[Speech synthesis](Art/speech.mjs) uses the quantized [Kokoro-82M v1.0 ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) on CPU. The generator uses [kokoro-js](https://www.npmjs.com/package/kokoro-js) 1.2.1, whose package declares Apache-2.0. For offline synthesis, place the model’s config.json, tokenizer.json, tokenizer_config.json and onnx/model_quantized.onnx in the model subdirectory of the installed voice studio. Ship the audio bank and keep the model in the authoring environment.

The Bell Prior uses bm_daniel with metallic resonance, the Last Hour uses am_onyx with a leading echo, the Last Astronomer uses bf_alice, and the shore child uses af_bella. Commit the regenerated `Lines.inl`, `court-speech.adpcm`, `court-speech.json` and `Tide.pcm` together. The bank compiler rejects missing readings. If the clip count changes, update [the packaged-client check](verify.py). Restage the package after every bank change and run `python3 Astra/Tests/check_package.py` against the new build.

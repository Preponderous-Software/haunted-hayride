# Haunted Hayride

![A spook found in the cornfield: the flashlight beam on a little ghost, from the hay wagon](docs/media/hayride.png)

A gentle Halloween game for little ones. You ride a hay wagon along a winding
road through a cornfield at night. Friendly spooks peek out of the stalks,
from behind the scarecrows and over the pumpkins. Shine your flashlight on
them before they duck away. Each one you find waves, giggles and pops. The
ride ends back at the barn with a score card: "You found 14 spooks!"

Nothing is scary: no jump scares, no losing, no timer to beat. A ride lasts
about one and a half to two and a half minutes.

**Play it in a browser:** https://haunted-hayride.play.danielstephenson.dev
(desktop and phone).

## How to play

- **Mouse:** move the mouse to point the flashlight. Keep the light on a spook
  for a moment, and it is found.
- **Touch:** touch the screen where you want the light, or drag your finger
  across it.
- Esc or P pauses the ride and M turns the sound on or off. Both have buttons at
  the top of the screen too.

There are three rides:

| Ride | Length | What hides there |
|---|---|---|
| Pumpkin Patch | about 1.5 minutes | mostly pumpkins; slow and easy |
| Scarecrow Lane | about 2 minutes | tall corn and scarecrows |
| Moonlight Maze | about 2.5 minutes | a twisting road with lots of spooks |

There are four kinds of spook: ghosts, black cats, pumpkin-headed jacks and
bats. Each ride remembers its best score in your browser, with no sign-in. Each ride also
has its own leaderboard, for the most spooks found: a player who is signed in to
the arcade goes on it when the ride ends, and the score card shows its top five.

![A pumpkin-headed jack pops up over a pumpkin, beside a scarecrow](docs/media/pumpkin-and-scarecrow.png)

![The score card at the barn](docs/media/score.png)

## How it is made

The game is C++17 on the [Strata](https://github.com/Preponderous-Software/strata)
engine (v0.14.0), built for the browser with Emscripten and Strata's WebGL 2
backend.

- `src/ride/`: the ride itself. This covers the road (a smooth closed loop),
  the hiding places, how each spook peeks and ducks, and the flashlight's
  catch test. It is plain arithmetic with no engine, so it is tested on its own
  (`tests/test_ride.cpp`). It is deterministic: the same ride plays out the
  same way every time.
- `src/view/`: what you see. This covers the field, the corn (crossed leafy
  cards in chunks), the barn, the scarecrows, the wagon and the tractor that
  pulls it. Each frame it also draws the spooks out of Strata's primitives,
  the beam (a translucent cone) and its pool of light, the candles, the stars
  and the confetti.
- `app/web_main.cpp`: the browser entry point and the page hooks.
- `web/shell.html`: the menus, the HUD, the score card and all the sound. Every
  sound is synthesized with Web Audio (no recordings): crickets, wind, the
  tractor's putt-putt, a bouncy tune, and a peek, giggle and pop for each kind
  of spook.

### Build and test

The ride's tests need only a C++17 compiler and CMake 3.20 or newer:

```sh
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
```

CI builds with warnings as errors. Add `-DHAYRIDE_WARNINGS_AS_ERRORS=ON` to the
first command to see what it sees.

For the browser game, use emsdk 6.0.11 (Strata's pin) and CMake 3.24 or newer:

```sh
emcmake cmake -S . -B build-web -DHAYRIDE_WEB=ON
cmake --build build-web
# serve build-web/haunted-hayride.html with its .js and .wasm
```

Three CI workflows check every pull request. `.github/workflows/ci.yml` builds
the ride and runs its tests on Linux. `.github/workflows/strata-web.yml` checks
that the vendored Strata web files still match their pins.
`.github/workflows/browser.yml` builds the page and runs the tests as wasm
under Node. It then smoke-tests the page in headless Chromium on a desktop
profile and an iPhone 13 profile (`web/smoke/smoke.cjs`): it starts a ride,
catches a spook with the real mouse or touch input, and rides to the score
card. On `main` it deploys to the arcade.
The smoke test runs on Strata's web kit smoke harness, vendored in `web/strata-kit/smoke/` through
`web/strata-kit/SOURCES`; `smoke.cjs` keeps only Haunted Hayride's own checks.

## Leaderboard and personal best

The page uses `web/arcade-scores.js`, an unchanged copy of
[arcade-social](https://github.com/Stephenson-Software/arcade-social)'s `clients/js/arcade-scores.js` 0.2.0,
which the build puts inline. Each ride's best lives in `localStorage` under `arcade-best:<board>`, beside the keys
the game already used. The boards are `pumpkin-patch`, `scarecrow-lane` and `moonlight-maze`, one for each ride because
the rides hide different numbers of spooks. They are declared in the gateway's `config/play/boards.yaml`; the service
refuses a score for a board that is not, and the game carries on. The score card lists the board's top five whenever
the service answers. Nothing is
sent from anywhere but `https://haunted-hayride.play.danielstephenson.dev`, or for a signed-out player.

## Releases

A release is a bare version tag (`0.1.0`, no `v`) that matches `project(... VERSION ...)` in
`CMakeLists.txt`. Pushing one makes `.github/workflows/release.yml` build the browser game and
attach `HauntedHayride-<version>-web.zip` (the page, its `.js` and `.wasm`, and the licences) and its
`.sha256` to the GitHub release. The arcade still deploys every push to `main`; a release does not
change what it serves.

## Licence

MIT. See [LICENSE](LICENSE).

_drafted by Claude on behalf of Daniel Stephenson_

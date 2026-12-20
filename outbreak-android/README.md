# Outbreak Protocol for Android

The game is bundled in `app/src/main/assets/index.html`. The launcher uses `app/src/main/res/drawable-nodpi/mark.png`. Builds package these two files directly and require no web server. The Android host uses the installed Android System WebView with hardware acceleration. No Internet permission, accounts, advertising or analytics SDKs are included.

| Build | Application ID | Version | Intended use |
| --- | --- | --- | --- |
| Gradle debug APK | `au.com.cheynebennett.outbreakprotocol.debug102` | 0.102-debug · 102 | Local test installation |
| Release bundle | `au.com.cheynebennett.outbreakprotocol` | 0.102 · 102 | Unsigned unless a private upload key is supplied |

The v102 preview has its own package and saves so v96 through v101 can remain installed. The earlier previews were signed on disposable build runners. Each variant has its own saves. Uninstalling an app clears that app's data. Keep one signing identity when updating a test installation. Separate CI runners can create different debug certificates.

## Class evolution and reinforcements

Newly turned zombies and incoming mercs have three seconds of protection in game time. They can move and collect essence or packs, but cannot attack or take damage. The cyan countdown is visible in battle and in the two rosters. The starting garrison is unprotected.

Each merc class has a distinct conversion and two possible class traits. A zombie gains a random class trait on conversion and at every second star, alongside its random general traits. After aiming the opening cloud, select Mercs to preview which defenders will turn. The Classes tab in the Field Guide lists all seven pairs.

Each completed radio call splits its squad across the four exterior doors. The countdown shows how many mercs will arrive at each door. Defeat the caller before the countdown ends to cancel the entire wave. The game waits for four free spaces before announcing the next squad.

## Build on a development machine

Use JDK 17, Android SDK Platform 36, SDK Build Tools 35.0.0 and current Android SDK Platform Tools. Set `JAVA_HOME` and `ANDROID_HOME` or configure the SDK in Android Studio. The minimum device version is Android 8.0 (API 26). Use an updated Android System WebView.

From the folder containing `settings.gradle`, run one of these commands.

```sh
# Python 3 downloads and verifies Gradle 8.13 on the first run
python3 build.py

# Equivalent if Gradle 8.13 is already on your PATH
gradle --no-daemon :app:lint :app:assembleDebug :app:bundleRelease
```

On Windows use `py -3 build.py`. An initial build needs internet access to fetch build dependencies. To generate the standard Gradle wrapper before opening the project in Android Studio, run `python3 build.py wrapper --gradle-version 8.13 --gradle-distribution-sha256-sum 20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78`.

| Path | Output |
| --- | --- |
| `app/build/outputs/apk/debug/app-debug.apk` | Installable debug build after a successful build |
| `app/build/outputs/bundle/release/app-release.aab` | Unsigned by default |
| `app/build/reports/` | Android lint reports |

For an attached USB debugging device, run `adb install -r app/build/outputs/apk/debug/app-debug.apk`. The equivalent Gradle task is `python3 build.py :app:installDebug`.

## Game development

Work in the `game` directory. The simulation is a 30 Hz fixed-step model in `sim.js`. The renderer uses `actors.js`, `terrain.js` and `draw.js`. The touch interface, local progress and Android lifecycle hooks are in `ui.js`. Audio is synthesised by `sound.js`. Fonts and their licence files live under `game/assets`.

```sh
node game/test.cjs
python3 game/pack.py
```

Open `game/dist/index.html` in a browser to test the packed game offline. Commit the changed sources alongside `app/src/main/assets/index.html`. The automated Android build verifies that the packed game matches the source before it runs Gradle.

The repository workflow `.github/workflows/outbreak-android.yml` builds only on the isolated preview branch, checks the APK signature, compares both packaged games with the source and retains the build outputs for seven days. It has read-only repository permissions and no upload key. The separate one-off emulator check references a specific workflow artifact. To repeat it after expiry, select a new successful Android build and change the run ID in the device workflow.

## Sign a release privately

Before creating the Play listing, confirm the application ID and choose a version code higher than any prior upload. Keep the upload keystore and passwords outside this project. Back them up securely.

1. Open the project in Android Studio. Use **Build → Generate Signed Bundle / APK → Android App Bundle**.
2. Use your existing upload key or create one for this app. Select the `release` variant.
3. For a command-line build, set the four private environment variables `OUTBREAK_KEYSTORE` (absolute path), `OUTBREAK_STORE_PASSWORD`, `OUTBREAK_KEY_ALIAS` and `OUTBREAK_KEY_PASSWORD` in a secure local environment. Run `python3 build.py :app:bundleRelease`. Skip this step when signing in Android Studio.
4. Run `jarsigner -verify -verbose -certs` against the resulting AAB and check the signer. Validate the bundle with `java -jar bundletool.jar validate --bundle=app/build/outputs/bundle/release/app-release.aab` using your local bundletool and actual output path.
5. Use Play Console internal testing to test the delivered APKs. Complete device testing, content rating, privacy, store declarations and eligibility review before an approved launch.

## Device checks

- Launch in airplane mode, verify that all art, sound and controls load, and deploy the opening gas cloud.
- Rotate mid-battle in both directions and check camera cutouts, gesture edges and the system bars. Verify that the mission stays in progress.
- Use Back during combat and while a panel is open. Use Home or lock the phone. Verify that the game pauses and the battle waits for the player after returning.
- Finish a mission, change a setting, close and relaunch. Check that saved progress and settings survive.
- Play through several reinforcement waves on the target phone and an older supported device. Check for blocked controls, unstable frame timing and audio problems.
- Test the separately signed release on the internal track. Verify that an update with an increased version code retains progress.

The host calls `window.gamePause()` on pause. Back calls `window.gameBack()` and backgrounds the task if the game does not consume the action. The HTTPS base URL supplies only a stable local storage origin. The single-file build contains every playable resource.

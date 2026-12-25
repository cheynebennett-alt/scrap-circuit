# Outbreak Protocol for Android

The game is bundled in `app/src/main/assets/index.html`. The launcher uses `app/src/main/res/drawable-nodpi/mark.png`. Builds package these two files directly and require no web server. The Android host uses the installed Android System WebView with hardware acceleration. No Internet permission, accounts, advertising or analytics SDKs are included.

| Build | Application ID | Version | Intended use |
| --- | --- | --- | --- |
| Gradle debug APK | `au.com.cheynebennett.outbreakprotocol.debug128` | 0.128-debug · 128 | Local test installation |
| Release bundle | `au.com.cheynebennett.outbreakprotocol` | 0.128 · 128 | Unsigned unless a private upload key is supplied |

The v128 preview has its own package and saves so v96 through v127 can remain installed. The earlier previews were signed on disposable build runners. Each variant has its own saves. Uninstalling an app clears that app's data. Keep one signing identity when updating a test installation. Separate CI runners can create different debug certificates.

## Classes and movement

| Merc | Merc abilities | Zombie | Zombie abilities |
| --- | --- | --- | --- |
| Heavy Gunner | Heavy armour, machine gun, incendiary grenades and a final grenade on death | Brute | High armour and HP, slow movement, slam and toxic gas on death |
| Scout | Fast movement, long-range sniper rifle and frost traps | Leaper | Fast bites and movement, sprint, leap over terrain and units |
| Medic | First aid, group healing and reinforcement calls | Witch | Summons Thralls and turns dropped essence into necrotic pools |

Ground units block one another. Reinforcements and freshly turned zombies can pass through enemies for the three seconds of their entry shield. Allies and terrain stay solid. Opponents separate when the shield ends. Normal combatants have a radius of 14. Siege Mechs and Blood Golems use 19. Large artwork can extend beyond those limits. Leapers reserve a legal landing point beside their target and jump across the intervening space. Snares prevent takeoff. Ranks never change the footprint size.

The Gunner drops a grenade with a 1.6-second fuse when incubation begins. A grenade that was already in flight still explodes. A Brute releases gas on death, with 74 base radius, 2.6 seconds of duration and 4 damage per pulse before armour. Each star adds 10% of the base to all three values. Death cloud upgrades amplify the Brute’s own gas.

Scouts fire at up to 354 units and leave frost traps when retreating. A trap arms after 0.4 seconds. When a zombie steps on it, the burst damages nearby zombies in sight, slows them and interrupts sprints.

Medics prioritise a wounded ally, can use first aid on themselves below 60% health once between ally treatments and have a separate area heal for groups. Defeating the designated Medic during a three-second call cancels that wave. When no Medic is available, automatic radio calls keep reinforcements coming.

Each Witch can maintain two living Thralls, with a maximum of ten on the map. At base rank, raising a Thrall has an eight-second cooldown. Summoning does not count as a conversion or a chain. Thralls drop one-star essence but never award kill stars, even after levelling. They share the horde path and have no personal class skills. From 8★, a merc aiming at a Thrall looks for its Witch and can shoot her if she is in range and visible.

Witches can spend one ready essence drop within sight to create a necrotic pool. At base rank the field lasts five seconds. Twice a second it heals zombies and damages mercs. Mercs inside it also move more slowly and deal less damage. Cover blocks the effect. Overlapping pools use the strongest field. The essence is spent once.

## Shared zombie upgrades

Combat pauses for the first zombie to reach 1★, 2★, 4★, 8★, 16★, 32★, 64★, 128★ and each doubling thereafter. The choice locks for the whole run. Every other zombie unlocks the same ability when it reaches that milestone. New conversions keep their stars and inherit all eligible choices instantly. For example, a 200★ merc turning after 64★ is locked only prompts for 128★. The next milestone is 256★. Choices persist across deaths and waves and reset on a new run. Ordinary levels still improve stats and every other star still grants a class gene.

Each offer includes one card from each school. Mix schools freely or specialise. Within each school, later draws avoid the last offer when another eligible power exists. The separate team bonus after seven conversions also offers one choice per school.

| School | Opening choice | Other upgrades | Appearance |
| --- | --- | --- | --- |
| Blood | Leeching fangs | Iron hide, Rapid healing, Blood feast, Vitality, Bone shield, Last gift, Blood link | Scarlet horns and fangs |
| Unholy | Death cloud | Death blast, Toxic bite, Essence pull, Dread shriek, Class evolution, Shed skin | Acid sacs and vents |
| Frost | Run speed | Razor fangs, Feeding frenzy, Long claws, Spiked hide, Grave echo, Pack tactics, Icy grip | Ice claws and crystalline spikes |

The preview shows the next change to the leader’s appearance. Every form keeps its own silhouette. Earlier choices remain visible on mixed builds and lower-level zombies show only the features they have earned.

Every card compares the current and upgraded values for the leading zombie at its actual star level. Other zombies use their own class and stars. Death cloud shows damage per tick, radius and duration. Iron hide shows its bonus and the resulting armour, including the 99% cap. An older, lower-level choice can still help new recruits even if the leader has reached the cap.

There are 23 powers across the three schools. Toxic bite refreshes a three-second poison. Bone shield grants the difference in shield HP on a repeat, so spent HP stays spent. Essence pull collects visible puddles at a distance. Dread shriek delays nearby guns once at half health. Last gift heals nearby allies on death. At rank 1, Blood link heals one wounded ally for 18% of the fraction of health lost to a bite, capped at 18% of the damage dealt. Pack tactics boosts bites near another zombie. Shed skin removes burning and snares. Grave echo hits other mercs on every fourth bite.

## Ability ranks

A first pick or roll unlocks an ability at 100%. Repeating the same ability adds 10% of its original strength and size. Rank 2 gives 110%, rank 3 gives 120% and rank 4 gives 130%. Star growth applies separately. Single unlocks, rank limits, the 99% armour cap and cover still apply. Passives scale their own bonus. Skills with an area, reach or shot width scale those dimensions as well. The upgrade screen compares current and next values. Inspect a fighter to see its current abilities.

At equal stars, rank 2 Leeching fangs drains 11% of HP taken. Rank 2 Grave echo deals 8.8 base damage across a radius of 92.4. Rank 2 Ricochet bounces for 44% of the shot over 110% of its original reach before any Mech gear. Repeats that modify the same grenade or heal add their improvements together. A Squad leader saves fractional reinforcement credit across completed calls.

The arenas have animated turbines, service lights and vents. Class gear moves during attacks and travel. Shot trails, shield effects and milestone flashes identify combat powers. Reduced motion limits decorative movement.

Most abilities have four ranks. Passive regeneration restarts after 1.5 seconds without HP damage. Direct healing from kills or bites still works during combat.

Open Horde → Shared upgrades to review each locked milestone. The menu shows the current star and the remaining choices. Back and rotation leave the cards open. Combat and shield timers remain frozen until all choices are made.

## Horde commands

- **Blood Golem** summons a single guardian on clear floor at the leading zombie’s rank. When it loses health, each wounded zombie within 145 units and in sight recovers that much HP, up to full health. Armour and overkill reduce the amount available. The Golem gives no stars or essence. The cooldown lasts 22 seconds.
- **Frenzy** raises movement and bite speed by 60% for four seconds across the horde. The base cooldown lasts 15 seconds.
- **Wither** targets one eligible Merc. The first dose deals 100% of maximum HP over five seconds, bypassing armour. Promotions and healing cannot save the first host. If the host dies during the infection, the nearest eligible Merc gets a fresh five-second dose at 80% of the previous strength. The first jumps deal 80%, 64% and 51.2% of the new host’s maximum HP. A survivor ends the chain. The base cooldown lasts 22 seconds.

## Stars and gear

A Merc earns the fallen zombie’s current level on a kill, with a minimum of one star. Thralls and Blood Golems award no kill stars. A zombie or Siege Mech earns one star for its own kills. Every Merc drop awards exactly one star, even if the Merc had collected Mech gear. Essence grants one star.

Each Merc automatically rolls one upgrade at 1★, 2★, 4★, 8★, 16★ and every doubling thereafter. A single large gain grants a roll for every milestone crossed. Each roll selects one of three class specialities or ricochet, penetration or multishot. Each Merc builds an individual loadout. When a Merc turns it keeps its level and switches to the zombie form’s abilities.

Heavy Gunners and Brutes start at 14% base mitigation. Other fighters start at 5%. Each star adds 10% of the default value up to 99% total mitigation. The opening infection and Wither bypass armour. Damage and attack rate grow with stars, while health accounts for their combined effect. To balance the less frequent upgrades, Merc primary weapons gain up to 6.5% extra damage by 3★.

## Lockdown in v128

Lockdown starts with six reinforcements. Each wave's base squad is the nearest whole number to `6 × 1.10^(wave − 1)`. Squad leader bonuses apply afterwards. Wave 5 has nine regular recruits, wave 10 has fourteen and wave 20 has thirty-seven. The 72-fighter arena queues excess recruits at the four entrances. They join as space opens and the next wave waits for the queue to drain. Campaign squads retain their previous progression.

Every fifth completed Lockdown call adds a Siege Mech in the centre. Its starting level matches the wave. A wave 5 mech starts at 5★ even if the map is covered in packs. Landing leaves all loot in place, including packs under its feet. Mercs keep their pickup targets. All gear, pickup delays and expiry timers carry on as usual.

The mech stands still and cannot fire or take damage for five seconds of game time. It then pursues the horde and fires twin cannons. Base HP is 440. Each barrel deals 12 damage per 0.9-second volley before star bonuses and defences. It gains one star per kill. Destroying it grants 500 points.

When no zombie is in its clear 240-unit firing range, the mech seeks a safe ordinary pack within the same travel range. When a merc has already targeted the pack, the mech defers if the merc’s route is as short or shorter. The boss bar shows “Seeking pack”. If a zombie comes into the firing lane, the mech immediately stops scavenging to fight. It can still collect an ordinary pack it walks over while pursuing a distant zombie. The same pickup range, line of sight, timers and turning-merc safety checks apply to mechs and regular mercs. Each ordinary pack gives the Mech one star.

The wreck scatters five new gold packs across reachable floor tiles. Each pack grants one star, a random weapon, an ability and an ammo upgrade. A living Merc can claim one starting 1.5 seconds after destruction. Unclaimed packs expire after 44 seconds. Zombies and Mechs cannot collect them. The Mech cannot turn into a zombie.

Gold gear works alongside a Merc’s class and milestone powers until defeat. When the carrier falls, the gear is lost and an ordinary one-star pack drops. Mercs wait while a teammate is turning nearby.

In both campaign and Lockdown, Top LVL shows the highest current level on each side. The display excludes Siege Mechs, casualties and mercs that are turning. A dash means no active fighter, and zero means an unranked fighter leads that side. The panel lets taps reach the arena beneath it.

## Build on a development machine

Use JDK 17, Android SDK Platform 36, SDK Build Tools 35.0.0 and current Android SDK Platform Tools. Set `JAVA_HOME` and `ANDROID_HOME` or configure the SDK in Android Studio. The minimum device version is Android 8.0 (API 26). Use an updated Android System WebView.

From the folder containing `settings.gradle`, run one of these commands.

```sh
# Python 3 downloads and verifies Gradle 8.13 on the first run
python3 build.py

# Equivalent if Gradle 8.13 is already on your PATH
gradle --no-daemon :app:lint :app:assembleDebug :app:bundleRelease
```

On Windows use `py -3 build.py`. An initial build needs internet access to fetch build dependencies. To generate the standard Gradle wrapper before opening the project in Android Studio, run `python3 build.py wrapper --gradle-version 8.13 --gradle-distribution-sha256-sum 20f1b1206237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78`.

| Path | Output |
| --- | --- |
| `app/build/outputs/apk/debug/app-debug.apk` | Installable debug build after a successful build |
| `app/build/outputs/bundle/release/app-release.aab` | Unsigned by default |
| `app/build/reports/` | Android lint reports |

For an attached USB debugging device, run `adb install -r app/build/outputs/apk/debug/app-debug.apk`. The equivalent Gradle task is `python3 build.py :app:installDebug`.

## Game development

Edit the sources in `game/` and run `node game/test.cjs` to exercise classes, collision, shared evolution, ordinary and endless matches, gear, waves, high-rank armour, death effects and equal-level fights. Run `node game/duel-test.cjs --veterans` for longer fights at 64 to 200 stars. Run `python3 game/pack.py` and commit the updated Android asset alongside the game sources. The Android build checks that they match.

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

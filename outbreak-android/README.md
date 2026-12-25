# Outbreak Protocol for Android

The game is bundled in `app/src/main/assets/index.html`. The launcher uses `app/src/main/res/drawable-nodpi/mark.png`. Builds package these two files directly and require no web server. The Android host uses the installed Android System WebView with hardware acceleration. No Internet permission, accounts, advertising or analytics SDKs are included.

| Build | Application ID | Version | Intended use |
| --- | --- | --- | --- |
| Gradle debug APK | `au.com.cheynebennett.outbreakprotocol.debug125` | 0.125-debug · 125 | Local test installation |
| Release bundle | `au.com.cheynebennett.outbreakprotocol` | 0.125 · 125 | Unsigned unless a private upload key is supplied |

The v125 preview has its own package and saves so v96 through v124 can remain installed. The earlier previews were signed on disposable build runners. Each variant has its own saves. Uninstalling an app clears that app's data. Keep one signing identity when updating a test installation. Separate CI runners can create different debug certificates.

## Unit collision

Mercs and zombies each occupy a circle of radius 14. Mechs use radius 19. A turning merc still blocks the lane. Both sides can move around a blocked path, and a dash or pounce stops at contact. Oversized character art and equipment can overlap visually. Reinforcements use free positions near their gate, try another gate when crowded, and wait if all four are blocked.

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

There are 23 powers across the three schools. Toxic bite refreshes a three-second poison. Bone shield adds a fresh layer of protection per rank. Essence pull collects visible puddles at a distance. Dread shriek delays nearby guns once at half health. Last gift heals nearby allies on death. Blood link heals one wounded ally for 18% per rank of the fraction of health lost to a bite, capped at the same percentage of damage dealt. Pack tactics boosts bites near another zombie. Shed skin removes burning and snares. Grave echo hits other mercs on every fourth bite.

Most abilities have four ranks. Unlimited upgrades grant smaller gains after the fourth pick. Passive regeneration restarts after 1.5 seconds without HP damage. Direct healing from kills or bites still works during combat.

Open Horde → Shared upgrades to review each locked milestone. The menu shows the current star and the remaining choices. Back and rotation leave the cards open. Combat and shield timers remain frozen until all choices are made.

## Star rewards in v125

A merc earns the defeated zombie’s current star level, with a minimum of one star for an unranked zombie. For example, a 3★ merc killing a 20★ zombie reaches 23★. There is no extra star on top. Each victim counts as one kill. One grenade can earn multiple rewards. The kill indicator shows the number of stars earned for each victim.

The merc gains one class skill roll per star plus the usual increases in max HP, attack and defence. Existing wounds carry over. If the merc later turns, its zombie form retains the new star level. The reward transfers no equipment, zombie powers or class traits.

Zombies and Siege Mechs still receive one star per kill. The finishing hit counts once, including the start of a merc’s five-second turn. Completing the turn gives no second reward. Unowned clouds and damage from a dead or converted attacker grant no kill stars.

All ordinary packs, scattered mech packs, recovered carrier packs and zombie essence puddles grant one star each. Mercs keep the equipment from every pack they collect until conversion. Turning preserves the merc’s entire level, including stars gained through kills and pickups.

## Equipment and class masteries in v125

Each fresh gold pack rolls a weapon, an ability and one of two equally likely ammo upgrades. The ammo roll has its own seeded stream. It leaves the existing weapon, ability, combat and class rolls unchanged. Open Mercs during a fight to inspect unclaimed packs and their approximate locations, or tap a fighter to check equipped gear. A collector gets one star plus the weapon, ability and ammo upgrade. Distinct items each have a recharge timer alongside the main weapon and class abilities. Each duplicate adds another 25% of the item's base power without restarting the timer. A merc loses the entire loadout on conversion. The horde still collects essence.

Penetration sends a blue tracer through the first target to the next zombie in line for 50% of the original shot damage. Ricochet bounces to another visible zombie for 40%, shown in gold. If a fighter owns both, the bounce starts from the penetration hit when possible. Duplicates add 25% of the upgrade’s base effect, up to the original damage per extra hit. Armour applies to each hit separately. Walls, closed doors and spawn protection prevent damage.

All merc classes can collect these passive upgrades. They work alongside class perks, once per firearm shot, pack weapon discharge or mech cannon shell. Flame cones, grenades, lingering damage and skills cannot trigger extra chains. The Mercs panel lists upgrades, stacks and damage per extra hit. A carrier’s recovered gear includes all existing stacks without an extra roll.

Mercs back away from visible teammates during the five-second turn, aiming for 82 map units of space. Walls and closed doors block this response. In tight spaces, mercs take a safe step or hold position. They can still fire on active zombies, and will reconsider unsafe packs after the turn. Packs keep their normal timers.

Run `node game/avoidance-test.cjs`, `node game/ammo-test.cjs` and `node game/ballistics-test.cjs` for movement, all 72 loadout combinations, inheritance and projectile checks.

Each merc class and zombie form unlocks one group tactic at 3★ and a second at 7★. These 28 masteries activate automatically with a visible enemy and a nearby ally or second enemy, subject to individual conditions and cooldowns. They coexist with random skills, the 2★ signature and its 5★ elite upgrade. See the field guide for activation details.

Run `node game/gear-test.cjs` to verify all 36 pairings and simultaneous attacks. Run `node game/mastery-test.cjs` for every unlock, cooldown, protection and cover check.

## Lockdown in v125

Lockdown starts with six reinforcements. Each wave's base squad is the nearest whole number to `6 × 1.10^(wave − 1)`. Squad leader bonuses apply afterwards. Wave 5 has nine regular recruits, wave 10 has fourteen and wave 20 has thirty-seven. The 72-fighter arena queues excess recruits at the four entrances. They join as space opens and the next wave waits for the queue to drain. Campaign squads retain their previous progression.

Every fifth completed Lockdown call adds a Siege Mech in the centre. Its starting level matches the wave. A wave 5 mech starts at 5★ even if the map is covered in packs. Landing leaves all loot in place, including packs under its feet. Mercs keep their pickup targets. All gear, pickup delays and expiry timers carry on as usual.

The mech stands still and cannot fire or take damage for five seconds of game time. It then pursues the horde and fires twin cannons. Base HP is 440. Each barrel deals 12 damage per 0.9-second volley before star bonuses and defences. It gains one star per kill. Destroying it grants 500 points.

When no zombie is in its clear 240-unit firing range, the mech seeks a safe ordinary pack within the same travel range. When a merc has already targeted the pack, the mech defers if the merc’s route is as short or shorter. The boss bar shows “Seeking pack”. If a zombie comes into the firing lane, the mech immediately stops scavenging to fight. It can still equip an ordinary pack it walks over while pursuing a distant zombie. The same pickup range, line of sight, timers and turning-merc safety checks apply to mechs and regular mercs. Each pack gives the mech one star plus its weapon, ability and ammo upgrade. Tap the boss meter to inspect its current gear.

The wreck scatters five new gold packs across reachable floor tiles. Each pack grants one star, a random weapon, ability and ammo upgrade plus one fifth of every item effect the mech collected. The share uses the stacked effect after ammo caps, before the recipient’s rank multiplier. A living merc can claim one starting 1.5 seconds after destruction. Unclaimed packs expire after 44 seconds. Zombies and mechs cannot collect them. The mech cannot turn into a zombie.

A merc who picks up any mech pack carries its gear until defeat. At zero HP that merc drops a single gold pack at their position. It grants one star and contains every collected weapon, ability and ammo stack. The next merc adds everything to their own loadout and keeps their own class skills. For example, a 3★ survivor who claims a 200★ carrier’s gear becomes 4★. This can repeat across multiple carriers without losing gear or rolling extra pairs. Regular mercs who never picked up mech loot retain the standard drop rule.

The recovered pack unlocks after 1.5 seconds and expires after 44 seconds. Mercs now wait while a teammate is turning nearby. Only mercs can claim it. The Mercs panel marks carriers with “Mech gear” and lists every recovered stack under unclaimed packs. The zombie retains the exact level of the former merc and starts without gear. Run `node game/relay-test.cjs` to check repeated pickups and conversion.

In both campaign and Lockdown, Top LVL shows the highest current level on each side. The display excludes Siege Mechs, casualties and mercs that are turning. A dash means no active fighter, and zero means an unranked fighter leads that side. The panel lets taps reach the arena beneath it.

## Death clouds in v125

Each star adds 10% of the base cloud radius, pulse damage and lifetime. Carriers start at 2.6 seconds with 5 damage per pulse. Plague Bombers start at 2 seconds with 2 damage per pulse. Fallout and Rupture modify their respective base values before the star multiplier. A 10★ Carrier leaves a 5.2-second cloud. A 10★ Plague Bomber without Fallout leaves a 4-second cloud.

## Veteran growth in v125

Each star adds 10% of base damage, attack frequency, class power and size. If S = 1 + stars / 10, base damage output grows with S². In live games mercs also gain training for their maximum HP and primary weapon. It depends on their own class and stars. A Rifleman starts at 100 HP, reaches 13,673 HP at 100★ and about 51,818 HP at 200★. A promotion adds the extra HP immediately and preserves existing wounds.

Each form has its own health curve to account for melee reach, class traits and closing distance. Passive zombie defences taper after 100★ as base armour approaches the 99% cap at 188★. Lab bonuses and Vitality apply to the resulting zombie health. The Siege Mech keeps its separate boss rule.

Bite healing is based on the actual HP removed after armour. Siphon and Leech can each recover at most 10% of that loss, subject to their individual limits. Blocked damage and overkill cannot fuel extra healing.

Crossfire activates from 9★ with a second active merc in sight within 96 units. Mercs focus on targets at 40% HP or less. Primary fire gains 0.15% per star above 8, to a maximum of 6%. The extra damage stops growing at its 100★ value. Multiple teammates do not stack this bonus. Mechs and protected reinforcements do not count.

The smaller bonuses to merc health, primary fire and Crossfire reflect the reduced number of zombie upgrades. Combat stats depend on the fighter’s class and level. The game does not inspect the opposing player’s choices to tune damage.

Equal-level duels can still go either way based on class, equipment, cover and range. Combat takes much longer once both fighters have 99% armour. The opening infection cloud retains its guaranteed first pulse.

Rank multiplies ability damage, healing and support effects. Fire retains its original damage when it spreads. A stolen grenade uses the saboteur’s rank instead of multiplying two ranks. Defensive fractions, combat range, movement and control durations have limits so attacks cannot heal enemies, controls remain usable and the map stays playable. The three-second spawn shield and five-second turn time are unchanged.

Tap a fighter in Horde or Mercs to compare size and stats. Map sprites grow to twice their unranked size by default. Settings → Full-size veterans shows uncapped growth with a small marker to locate giants. Both views use the same movement, collision, combat and pathfinding rules.

Run `node game/test.cjs` for the full suite. The shared upgrade tests use 980 duels at each of 0★, 1★, 2★, 4★, 8★, 16★, 20★, 32★, 50★, 64★, 100★ and 128★. Run `node game/duel-test.cjs --shared-veterans` to add 188★ and 200★. Each level covers 49 class pairings, four maps, five distances, varied attack readiness and random selections from real offers. No extra equipment, Lab upgrades, player commands or outside help. Mutual knockouts give half a point to each side. The original automatic evolution tests remain as a separate control.


## Class signatures and chains

At 2★ each class unlocks an automatic signature when it attacks with a suitable ally or additional enemy in sight. At 5★ the signature becomes elite. Mercs continue to roll a class upgrade at every star. Zombie upgrades follow the shared choices for this run. A conversion clears the merc ability and its cooldown. The signature cooldown is five seconds divided by the star multiplier, giving 2.5 seconds at 10★ and 1 second at 40★. The in-game Field guide and expandable Mercs and Horde rows show the details. A chevron marks a signature and two mark an elite. Grey means charging.

| Merc | Signature | Zombie | Signature |
| --- | --- | --- | --- |
| Rifleman | Fire command | Walker | Blood scent |
| Heavy | Covering shield | Brute | Fault line |
| Scout | Bola shot | Runner | Drive-by slash |
| Grenadier | Splinter round | Plague Bomber | Spore mine |
| Medic | Field surgery | Witch | Soul drain |
| Sniper | Crossfire | Stalker | Storm claws |
| Flamer | Flashover | Carrier | Acid rain |

A new conversion within four seconds of the previous one keeps the chain alive. The third turn and every third turn thereafter give one extra DNA at the end of the run and remove up to two seconds from both Bloom and Surge cooldowns. The meter tracks game time and freezes on pause.

The first wave brings ordinary recruits. Starting with wave two, a specialist joins each wave. Every fifth Lockdown wave has an elite leader. Fighters arriving through the doors keep their three seconds of protection. The two optional medal goals scale from 55 seconds and six losses in Intake Depot to 80 seconds and 16 losses in The Citadel.

Pathfinding now distinguishes visible local threats from opponents behind walls. Mercs check their firing line again after moving. Movement penalties apply when collecting gear.

## Class evolution and reinforcements

Each non-Runner zombie starts at 75% of the normal speed of its former merc class. Run speed adds 12% of that starting speed per rank, up to four ranks. This includes Rally, hunting, collecting essence, protection and crowd movement. Snares reduce speed further. The Runner keeps its sprint and can evolve Pounce. Fast twitch, Stampede, Surge and Howl increase movement speed for Runners and bite rate for other zombies.

Mercs fall back in short bursts against slower attackers and keep retreating from Runners. The six slower forms have extra base HP to survive the longer approach. Grenades have a 4.2-second fuse. Rally behind cover or outside the marked radius. The blast ignites survivors. Each star adds 10% of the base blast radius, impact damage, burn damage, burn duration and spread range. The burn deals 3 damage per half second for 3 seconds at base rank.

Newly turned zombies and incoming mercs have three seconds of protection in game time. They can move and collect essence or packs, but cannot attack or take damage. The cyan countdown is visible in battle and in the two rosters. The starting garrison is unprotected.

Mercs roll one of two class skills per star. Mercs gain the fallen zombie’s star level on a kill, with a minimum of one star. Every pack and every essence puddle grants one star, regardless of the fallen fighter’s level. Class weapons and abilities remain available alongside equipment. Heavies set traps, Grenadiers throw grenades, Medics heal and Flamers spread fire. A Rifleman with Squad leader can call extra troops from three stars onward.

When a merc turns, its level stays the same. Its zombie form starts with full zombie health at that level and new class traits. Merc skills and equipment are cleared. Zombies start with a fixed trait and gene for their class. The two innate genes alternate every second star, in addition to the chosen upgrades. Each of the seven classes has two exclusive skills, two mutations and two genes. The separate team bonus at seven conversions applies for the rest of that battle.

After aiming the opening cloud, select Mercs to preview which defenders will turn. The Classes tab in the Field Guide lists all seven pairs. The Mercs and Traits tabs show their individual upgrades.

Every star adds current and maximum HP to both mercs and zombies. Health gains account for the combined increases in damage and attack rate. Mercs keep their existing wounds. Each essence puddle also heals up to 42 HP. Kills grant no extra essence healing.

Armour on both teams and on the Siege Mech starts at 5%. Each star adds 10% of this default, or 0.5 percentage points. At 10★, ordinary armour blocks 10% of incoming damage. At 100★ it blocks 55%, and at 188★ it reaches 99%. Armour traits, conditional defences and the 43% Surge bonus combine multiplicatively, with one 99% limit on their combined reduction. The timed spawn shields keep their full immunity. The opening cloud lasts four seconds. Every 0.2 seconds, each unprotected merc exposed to a pulse loses 100% of maximum HP through armour and wards. Walls and closed doors block the cloud. Incubation still takes five seconds. Bloom and clouds left by dying zombies use normal damage rules. Rank changes are reflected in the roster. Run `node game/armour-test.cjs` to check the damage floor and shield behaviour.

Each star adds 10% of the base firing, biting and class ability recharge rates. The time between uses is the original interval divided by the star multiplier. Existing cooldown progress carries through promotion. Status durations, conversion, shields and player command cooldowns keep their own timers. Larger zombies gain melee reach with a clear line of sight. Long strikes leave green claw trails. Sector, wave and pack count do not provide additional weapon damage at a given star rank. Firing lanes favour mercs. Corners, tight spaces and ambushes favour the horde.

Each completed radio call splits its squad across the four exterior doors. The countdown shows how many mercs will arrive at each door. Defeat the caller before the countdown ends to cancel the entire wave. The game waits for one free space per door and an additional space on a boss wave.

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

Work in the `game` directory. The simulation is a 30 Hz fixed-step model in `sim.js`. The renderer uses `actors.js`, `terrain.js` and `draw.js`. The touch interface, local progress and Android lifecycle hooks are in `ui.js`. Audio is synthesised by `sound.js`. Fonts and their licence files live under `game/assets`.

```sh
node game/test.cjs
python3 game/pack.py
```

Run `node game/choice-test.cjs` for interactive evolution checks. The game enables choices before deployment. Non-interactive benchmark simulations retain automatic rolls so earlier balance measurements remain reproducible. Run `node game/walkover-test.cjs` for mech pursuit and pickup checks. Run `node game/rewards-test.cjs` for star rewards and kill attribution. Run `node game/salvage-test.cjs` for merc-only mech pack checks, `node game/mech-test.cjs` for the wave queue, shield, pack and wreck checks and `node game/rate-test.cjs` for attack and skill timing. Run `node game/durability-test.cjs` for the health, resistance and promotion tests. The full test command runs 4,900 reproducible duels with kill rewards and another 4,900 at fixed rank across all 49 class matchups at ranks 0, 1, 4, 8 and 20. Each matchup runs at five starting distances on four layouts. Fighters start at full health after spawn protection expires, with ordinary random class rolls. The test excludes outside help, pickups, reinforcements and lab upgrades. A mutual knockout scores half a point for each side. It checks the overall score, each rank, each class and individual matchups. The Plague Bomber’s death blast can land just after a merc gains HP from the kill. Mercs scored 59.1% against that form with rewards enabled, above the usual 57% limit. The suite checks the 57% limit at fixed rank, reports live deviations for forms with death effects and compares all 4,900 pairs of results. Every decisive duel must keep its winner. Mutual knockouts can turn into zombie wins or merc wins against a death effect. Run just this check with `node game/duel-test.cjs`.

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

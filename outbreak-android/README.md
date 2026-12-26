# Outbreak Protocol for Android

The game is bundled in `app/src/main/assets/index.html`. The launcher uses `app/src/main/res/drawable-nodpi/mark.png`. Builds package these two files directly and require no web server. The Android host uses the installed Android System WebView with hardware acceleration. No Internet permission, accounts, advertising or analytics SDKs are included.

| Build | Application ID | Version | Intended use |
| --- | --- | --- | --- |
| Gradle debug APK | `au.com.cheynebennett.outbreakprotocol.debug133` | 0.133-debug · 133 | Local test installation |
| Release bundle | `au.com.cheynebennett.outbreakprotocol` | 0.133 · 133 | Unsigned unless a private upload key is supplied |

The v133 preview has its own package and saves so v96 through v132 can remain installed. The earlier previews were signed on disposable build runners. Each variant has its own saves. Uninstalling an app clears that app's data. Keep one signing identity when updating a test installation. Separate CI runners can create different debug certificates.

## Classes and movement

| Merc | Merc abilities | Zombie | Zombie abilities |
| --- | --- | --- | --- |
| Heavy Gunner | Heavy armour, machine gun, incendiary grenades and a final grenade on death | Brute | High armour and HP, slow movement, slam and toxic gas on death |
| Scout | Fast movement, long-range sniper rifle and frost traps | Leaper | Fast bites and movement, sprint, leap over terrain and units |
| Medic | First aid, group healing and reinforcement calls | Witch | Summons Thralls and turns dropped essence into necrotic pools |
| CQC | Closes to sword range, parries and lunges | Abomination | Pulls a visible Merc toward its body with a tentacle and stuns the victim |
| Commander | Command aura and carbine | Consumer | Devours zombies on contact and splits on death |

The Commander uses a carbine. Nearby Mercs in sight gain attack speed and damage. Command auras use the strongest values in each category. Inspire boosts damage, Fortify protects allies, Rally order speeds up fire, and Field standard extends range and reduces the duration of slows and chills.

A turned Commander becomes a Consumer. It moves at 14 units per second before bonuses, absorbs every non-Consumer zombie it touches including Thralls, and takes their entire level. The summoned Blood Golem is a guardian and stays separate. Devouring grants no kill, essence or bonus star. Killing a Consumer produces two offspring with the stars split evenly. The first receives any odd star. At the arena limit a cocoon holds a delayed fragment until space opens. A fragment must reach 2★ and devour a zombie or kill a Merc to split again. Splitting uses the whole body. Only terminal fragments leave essence. This prevents refeeding on the same split. The Merc that killed the Consumer still earns the normal bounty.

Ground units block one another. Reinforcements and freshly turned zombies can pass through enemies for the three seconds of their entry shield. Allies and terrain stay solid. Opponents separate when the shield ends. Normal combatants have a radius of 14. Siege Mechs and Blood Golems use 19. Large artwork can extend beyond those limits. Leapers reserve a legal landing point beside their target and jump across the intervening space. Snares prevent takeoff. Ranks never change the footprint size.

The Gunner drops a grenade with a 1.6-second fuse when incubation begins. A grenade that was already in flight still explodes. A Brute releases gas on death, with 74 base radius, 2.6 seconds of duration and 4 damage per pulse before armour. Each star adds 10% of the base to all three values. Death cloud upgrades amplify the Brute’s own gas.

Scouts try to keep the longest clear firing lane they can. They retreat during reloads, avoid hazards and leave frost traps. Their base rifle range is 354 units. Deadeye extends it. A trap arms after 0.4 seconds. When a zombie steps on it, the burst damages nearby zombies in sight, slows them and interrupts sprints.

A hooked Merc stops at walls and other bodies. After the stun ends, the Merc gets three seconds of immunity to another pull. Siege Mechs cannot be pulled.

Medics prioritise a wounded ally, can use first aid on themselves below 60% health once between ally treatments and have a separate area heal for groups. Defeating the designated Medic during a three-second call cancels that wave. When no Medic is available, automatic radio calls keep reinforcements coming.

Each Witch can maintain two living Thralls, with a maximum of ten on the map. At base rank, raising a Thrall has an eight-second cooldown. Summoning does not count as a conversion or a chain. Thralls drop one-star essence but never award kill stars, even after levelling. They share the horde path and have no personal class skills. From 8★, a merc aiming at a Thrall looks for its Witch and can shoot her if she is in range and visible.

Witches can spend one ready essence drop within sight to create a necrotic pool. At base rank the field lasts five seconds. Twice a second it heals zombies and damages mercs. Mercs inside it also move more slowly and deal less damage. Cover blocks the effect. Overlapping pools use the strongest field. The essence is spent once.

## Shared zombie upgrades

Combat pauses for the first zombie to reach 1★, 2★, 4★, 8★, 16★, 32★, 64★, 128★ and each doubling thereafter. The choice locks for the whole run. Every other zombie unlocks the same ability when it reaches that milestone. New conversions keep their stars and inherit all eligible choices instantly. For example, a 200★ merc turning after 64★ is locked only prompts for 128★. The next milestone is 256★. Choices persist across deaths and waves and reset on a new run. Ordinary levels still improve stats and every other star still grants a class gene.

Each offer includes one card from each school. Mix schools freely or specialise. Within each school, later draws avoid the last offer when another eligible power exists. The separate team bonus after seven conversions also offers one choice per school.

| School | Opening choice | Other upgrades | Appearance |
| --- | --- | --- | --- |
| Blood | Leeching fangs | Iron hide, Blood Bath, Blood feast, Vitality, Bone shield, Last gift, Blood link, Rupture, Blood tether, Feeding armour, Hemorrhage, Bloodlust, Crimson Resurrection, Overheal, Cannibalism | Scarlet horns and fangs |
| Unholy | Death cloud | Death blast, Toxic bite, Essence pull, Dread shriek, Class evolution, Shed skin, Corpse explosion, Pandemic, Necrosis, Plague Carrier, Festering Wounds, Graveborn | Acid sacs and vents |
| Frost | Run speed | Execute, Feeding frenzy, Frostbite, Spiked hide, Grave echo, Pack tactics, Icy grip, Icefall, Shatter, Permafrost, Glacial Armour, Cold Snap, Avalanche | Ice claws and crystalline spikes |

The preview shows the next change to the leader’s appearance. Every form keeps its own silhouette. Earlier choices remain visible on mixed builds and lower-level zombies show only the features they have earned.

Every card compares the current and upgraded values for the leading zombie at its actual star level. Other zombies use their own class and stars. Death cloud shows damage per tick, radius and duration. Iron hide shows its bonus and the resulting armour, including the 99% cap. An older, lower-level choice can still help new recruits even if the leader has reached the cap.

There are 43 powers across the three schools. Toxic bite refreshes a three-second poison. Bone shield grants the difference in shield HP on a repeat, so spent HP stays spent. Essence pull collects visible puddles at a distance. Dread shriek delays nearby guns once at half health. Last gift heals nearby allies on death. At rank 1, Blood link heals one wounded ally for 18% of the fraction of health lost to a bite, capped at 18% of the damage dealt. Pack tactics boosts bites near another zombie. Shed skin removes burning and snares. Grave echo hits other mercs on every fourth bite.

Tap Horde or Mercs and expand the upgrade summary. Merc entries list each carrier, the roll milestones and rank. The Horde summary shows each shared choice, how many zombies qualify, Lord forms, team and boss rewards. Expand a ranked fighter for portraits and live ability values.

Three choices in one school or one choice in each unlock a Lord form automatically. The first qualifying form stays for the run. Each zombie must qualify through its own level. Blood grows health from excess healing, Unholy spreads poison, Frost produces a freezing shockwave, and Death speeds class recovery and shortens debuffs. A specialist ascends at six matching picks. Death ascends at two of each. The bonus at seven conversions consumes no milestone and does not count towards forms.

## Ability growth

Every star increases the potency and size of every unlocked ability by 10% of its base. This works on both teams and includes levels between choices. Each unit uses its own star count. A repeat selection also adds a separate 10% of base per extra rank. The full multiplier is `(1 + stars / 10) × (1 + (rank − 1) / 10)`.

For example, a first-rank Grave echo at 5★ does 12 damage over a radius of 126. At 6★ it does 12.8 damage over a radius of 134.4, even though there is no choice at 6★. The same change takes a first-rank Ricochet from 60% of the shot over 135 units to 64% over 144 units. Total armour is capped at 99%. Walls still block effects. Projectiles and lingering fields keep the stats they had at release.

A class card can appear when the zombie leading the choice belongs to that form. Once chosen, the card applies to every matching zombie that reaches its milestone. Other forms keep their normal powers. The first choice always offers Leeching fangs, Death cloud and Run speed.

| Merc | New random ability | Zombie | New selectable ability |
| --- | --- | --- | --- |
| Heavy Gunner | Suppressive fire slows groups | Brute | Rupture widens the slam and hits its primary victim |
| Scout | Pinning shot stops sprints and slows nearby targets | Leaper | Icefall damages and slows Mercs on landing |
| Medic | Rescue beacon heals nearby wounded allies | Witch | Corpse explosion consumes Thrall essence to blast Mercs |
| CQC | Intercept guards an endangered ally | Abomination | Blood tether heals when allies bite a hooked target |
| Commander | Field standard strengthens the command aura | Consumer | Feeding armour shields it after a meal |

The new models have layered armour plates, textured skin, jointed weapon arms and moving tentacles. The sword arc and retracting hook track attacks. An amber ring marks stunned Mercs. The Golem’s outer dashed line marks the taunt area and its inner line marks healing range. A red chevron identifies each taunted Merc. Reduced motion limits decorative movement.

Passive regeneration restarts after 1.5 seconds without HP damage. Immediate healing from kills and bites still works during combat.

Open Horde → Shared upgrades to review each locked milestone. The menu shows the current star and the remaining choices. Back and rotation leave the cards open. Combat and shield timers remain frozen until all choices are made.

## Horde commands

- **Blood Golem** takes one tap. It spawns a guardian beside the highest-level living zombie at the same level, favouring the side facing incoming fire. Active Mercs and Siege Mechs within 180 units with a clear view focus on it. A blocked summon does not spend the cooldown. When it loses health, each wounded zombie within 145 units and in sight recovers that much HP, up to full health. Armour and overkill reduce the amount available. The Golem gives no stars or essence. The cooldown lasts 22 seconds.
- **Frenzy** raises movement and bite speed by 60% for four seconds across the horde. The base cooldown lasts 15 seconds.
- **Wither** targets one eligible Merc. The first dose deals 100% of maximum HP over five seconds, bypassing armour. Promotions and healing cannot save the first host. If the host dies during the infection, the nearest eligible Merc gets a fresh five-second dose at 80% of the previous strength. The first jumps deal 80%, 64% and 51.2% of the new host’s maximum HP. A survivor ends the chain. The base cooldown lasts 22 seconds.

## Stars and gear

A Merc or Siege Mech earns the fallen zombie’s current level on a kill, with a minimum of one star. Thralls and Blood Golems award no kill stars. A zombie earns one star for its own kills. Every ordinary Merc drop awards exactly one star, even if the Merc had collected Mech gear. Essence grants one star. All unclaimed packs and zombie essence remain on the ground for the rest of the battle. A Witch can still spend essence to make a temporary necrotic pool.

Each Merc automatically rolls one upgrade at 1★, 2★, 4★, 8★, 16★ and every doubling thereafter. A single large gain grants a roll for every milestone crossed. Ranged Mercs roll four class specialities or Ricochet, Penetration or Multishot. CQC Mercs roll Parry, Honed edge, Lunge, Sweeping cut, Skewer, Double cut or Intercept. The first three rolls are different. Each Merc builds an individual loadout. When a Merc turns it keeps its level and switches to the zombie form’s abilities.

Heavy Gunners and Brutes start at 14% base mitigation. Other fighters start at 5%. Each star adds 10% of the default value up to 99% total mitigation. The opening infection and Wither bypass armour. Damage and attack rate grow with stars, while health accounts for their combined effect. To balance the less frequent upgrades, Merc primary weapons gain up to 6.5% extra damage by 3★. Brutes and Leapers gain extra bite training from 150★ through 200★ as armour approaches its cap. The individual inspection panel shows the effect.

## Lockdown in v133

Lockdown starts with six reinforcements. Each wave's base squad is the nearest whole number to `6 × 1.10^(wave − 1)`. Squad leader bonuses apply afterwards. Wave 5 has nine regular recruits, wave 10 has fourteen and wave 20 has thirty-seven. Only one group enters per call. If the arena’s 72-fighter limit or blocked entrances prevent all recruits from fitting, the new Mercs share the missing recruits’ star levels. A missing zero-star recruit counts as one star. Whole stars are split as evenly as possible, with the remainder going to the first arrivals. Existing Mercs and the Siege Mech receive none. If nobody can enter, the call waits for space. After the group arrives, freed slots stay empty until another call. Campaign squads retain their previous progression.

For example, if 36 of 105 recruits cannot enter and those recruits represent 372 stars, the 69 arrivals get five stars each and the first 27 get one more. Tap a new Merc to inspect their bonus.

Every fifth completed Lockdown call brings a Mech to the centre. On landing it absorbs all unclaimed packs, even those still landing or reserved by a Merc. Ordinary packs grant one star each. Every gold pack grants its full marked star value and every weapon, ability and ammo upgrade inside it. Claimed packs cannot be absorbed again. Zombie essence stays on the ground.

For example, if three gold packs worth 3★, 3★ and 2★ remain beside two ordinary packs when wave 10 arrives, the boss starts at 20★ with all three equipment sets. Tap its meter to see the star breakdown, weapons, abilities and ammo. Duplicate weapons and abilities gain 25% of base power per extra copy. Ammo stacks follow the same rules as Merc equipment.

The mech stands still and cannot fire or take damage for five seconds of game time. It then pursues the horde and fires twin cannons. Inherited gear activates alongside the cannons after the shield expires, with a separate cooldown for each item. Base HP is 440. Each barrel deals 12 damage per 0.9-second volley before star bonuses and defences. It earns the same kill stars as a Merc. A 5★ Mech that kills a 40★ zombie reaches 45★. Thralls and Blood Golems give no stars. Each promotion preserves its remaining HP percentage. Destroying it grants 500 points, five DNA and a five-second reduction on command cooldowns. A slot stays free for the Golem while a boss is present.

Bosses progress through Siege, Inferno, Cryo, Harvester and Titan. Elite units mix two modules from wave 30 and three after wave 50. Every multiple of 50 brings Apocalypse with all five modules. At 70% HP Assault deploys two damage-intercepting repair drones. At 35% HP Meltdown begins. Watch for the warning patterns, redirect targeting with a Golem and use Frenzy when overheated. Open vents last three seconds and take 50% extra damage. Repeated attacks activate temporary adaptive armour.

Each Mech kill starts a ten-second Blood Moon with +25% bite damage and +15% movement and bite speed. The horde gains a stacking 5% bonus to health, bite damage or movement and bite speed in rotation. Every fifth destroyed Mech pauses the game for a legendary choice. The pool includes Undying Legion, Titan Blood, Endless Hunger, Mass Hysteria, Black Death, Blood Colossus and Winter’s Wrath. When fewer than three unique mutations remain the choice includes additional stat bonuses. All these effects reset on a new run.

When no zombie is in its clear 240-unit firing range, the mech seeks a safe ordinary pack within the same travel range. When a merc has already targeted the pack, the mech defers if the merc’s route is as short or shorter. The boss bar shows “Seeking pack”. If a zombie comes into the firing lane, the mech immediately stops scavenging to fight. It can still collect an ordinary pack it walks over while pursuing a distant zombie. The same pickup range, line of sight, timers and turning-merc safety checks apply to mechs and regular mercs. Each ordinary pack gives the Mech one star.

When destroyed, the Mech splits its entire level across five gold packs scattered over reachable floor tiles. Every pack contains whole stars. For example, a wave 5 Mech that absorbed eight packs lands at 13★. If it dies at that level, it drops 3★, 3★, 3★, 2★ and 2★. Later kills and ordinary pickups count toward the final split. Tap the Mech meter to see the current breakdown.

The Mech also divides its exact equipment among those five packs. Each kit keeps its original weapon, ability and ammo upgrade together. Duplicate kits count separately. Seven kits split 2, 2, 1, 1, 1. Two kits leave three packs with only stars. When a Mech inherits no equipment at all, it arrives with five sealed starter kits for salvage. Those kits do not fire during combat. Tap its meter to see the contents before the fight ends. Destruction and collection never reroll gear.

A living Merc can collect all the stars and kits in a gold pack starting 1.5 seconds after destruction. Gold packs stay on the map until a Merc picks them up or a new Mech lands. Zombies cannot take them. Active Mechs only pick up ordinary packs as they walk. The Mech cannot turn into a zombie.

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

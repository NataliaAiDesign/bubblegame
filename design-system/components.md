# Components

Every Figma component of Bubble Burst: Dragon Rescue, with its properties and the function in the app that draws it. A screen in
Figma is built only from instances of these. Properties follow the repo's rule (CLAUDE.md): a boolean for a part that shows or
hides, a text property for words and numbers, a variant only where the drawing or the layout changes.

## Kit (`app/src/ui/kit.js`)

| Figma name | Properties | App |
|---|---|---|
| `Button` | Kind = Primary (yellow), Secondary (blue), Buy (green: a price in the shop); Size = Hero (PLAY), Large, Small, Long (the legal links), Price (a shop card's price); Label (text); Lead (boolean + instance swap: an icon, a coin and price, a powerup, the level); Ad (boolean: the AD tag); Disabled (boolean). With no label, a square icon button (Home beside Restart) | `Button` |
| `Ad tag` | — | `AdTag` (the play mark on a rewarded button's corner) |
| `Icon button` | Icon (instance swap) | `IconButton` (Pause, Settings: the round jewel) |
| `Close` | — | `Close` (the jewel close control on popups) |
| `Coin capsule` | Pill (boolean: on the map; bare in a level); Add (boolean: the green plus on the map's, which opens the shop); Coins (text). In motion, on the map: the coins count up as the map comes into view from none at a launch; coins won later (a level, the Egg Chest) fly up into it, out of the level just won (the first thing back on the map after a win) or the middle of the screen, and it counts up by each coin's share as it lands, the coin popping (`flyCoins`, ui/fly.js: motion only, no Figma component) | `CoinCapsule` |
| `Toggle` | On (boolean); Icon (instance swap) | `Toggle` |
| `Divider` | — | `Divider` (the rule under a popup's toggles) |
| `Badge` | Kind = Tag (the white count on a powerup slot), Round (the blue count on a reward in the chest); Count (text) | `Badge` |
| `Bubble` | Colour = Red, Orange, Yellow, Green, Blue, Purple, Rainbow, Mega, and the blocks Rock, Thorns (a dark bramble ball, pale spikes), Vine (a ball of leaves, a curling tendril); Chained (boolean, a `Chains`); Cracked (boolean); Frozen (boolean, an `Ice` over the colour); Shifting (boolean, a `Shift` round it); Next (the colour of Shifting's dot); Shape (boolean: the colour-blind shapes setting). In motion: Shifting's arrows turn | `Bubble` |
| `Difficulty tag` | Kind = Hard (red), Super hard (purple); Size = Small (the level's top bar), Large (under the level's bubble on the journey map) | `DifficultyTag` |
| `Banner ad` | — | `BannerAd` |
| `Icon` | Name = pause, back, gear, home, restart, play, locate, lock, plus, close, check, sound, music, vibrate, shapes, clock, swap | `Icon` |
| `Hand` | — (the white pointing hand; where it points and how it moves are its screen's: level 1's drag to aim, the first launch's tap on the bubble) | `Hand` |

## Art (`app/src/ui/art.js`; painted pictures, see `art.json`)

| Figma name | Properties | App |
|---|---|---|
| `Dragon` | Mood = Idle, Happy, Sad, Wondering; Pose = Standing, Flying (on the map, opening the next level), Shooter (gameplay); Eyes = Open, Closed (its blink; Pose=Shooter's happy hop after each shot too; Happy's eyes are closed already, so it has Open only). In motion, everywhere: it breathes and sways a little, and blinks now and then, each mood at its own pace; Happy waves its raised paw (two motion-only pictures cut from its own, `dragon-happy-body` and `dragon-happy-paw`: not in Figma, which keeps the whole one). On the map, Pose=Flying is there only after a win: it flies in from off the left of the screen, taps the next level open with its raised paw, waves (its forearm swings from halfway up the arm: `dragon-flying-body` and `dragon-flying-paw`, motion only), then flies on, off the right of the screen, facing the way it flies all along (it is not on the map when the game opens, nor when the map opens after a win). In the first launch's story it flies up out of the hatchling's shell to a perch on the left, waves and talks (`Intro/Speech`), then swoops down to level 1 and opens it the same way. On You won!, Mood=Happy pops up from behind the ribbon as the popup opens, then floats | `Dragon` |
| `Egg` | State = Lit, Grey, Empty; Tint = Red, Yellow, Blue | `Egg` |
| `Coin` | — | `Coin` |
| `Coin pack` | Size = 1–6 (a heap of coins, bigger with the pack: the shop's coin packs) | `CoinPack` |
| `Star` | — | `Star` (Rate us) |
| `Chest` | Open (boolean) | `Chest` |
| `Powerup icon` | Kind = Swap, Rainbow, Fire, Mega, Plus10 | `PowerupIcon` |
| `Level bubble` | State = Open (glass), Current (gold), Locked (dim) | `LevelBubble` |
| `Trail light` | — | `TrailLight` |
| `Ripple` | — | `Ripple` (the rings under the current level, and under the loading screen's hatchling) |
| `Confetti` | — | `Confetti` |
| `Ribbon` | — | `Ribbon` (the pink ribbon behind the "You won!" title) |
| `Hatchling` | — | the dragon peeking out of its egg in a bubble: `.hatchling` in app/index.html on the loading screen (it shows before any script), and `Hatchling` on the first launch's story. In motion it is four pictures cut from it (`tools/cut_hatchling.py`, motion only; Figma keeps the whole one): the bubble's film, which wobbles, then bursts at a tap into droplets; the egg, which drops a little and shakes three times; then its shell and cap, which fall away as the dragon flies out. The story's frames `intro-pop` and `intro-hatch` hold the burst and the hatch, so those two draw the parts (the egg, the film; the shell and the cap), each a picture of its own |
| `Logo` | — | the Bubble Burst wordmark: `.game-name` in app/index.html |
| `Studio logo` | — | `.studio-logo` in app/index.html |
| `Chains` | Cracked (boolean) | `Chains` |
| `Ice` | — (the faceted frost over a frozen bubble; its colour shows through) | `Ice` |
| `Shift` | Next (colour: the dot at its foot) (the two turning arrows round a shifting bubble) | `Shift` |
| `Sky` | — | the `.sky` background (`art/sky.png`) of the loading screen and the map |

## Journey map (`app/src/screens/home.js`)

| Figma name | Properties | App |
|---|---|---|
| `Map/Level` | State = Done (glass, played again on a tap), Current (gold), Next (glass, the three after the current), Locked (dim); Level (text); Difficulty (boolean + `Difficulty tag`, Large: HARD or SUPER HARD under a level not yet won, the current one and the next ones); Egg 1–3 = Lit, Grey (Done: the eggs won, the game's stars, along the bubble's foot; an `Egg` each); Opening (boolean: the gold flash as the dragon taps it open, the bubble mid-pop: frame `home-tap`). In motion: after a win the map opens on the level just won, its eggs already there; the coins won fly up into the capsule first, then the eggs into the chest bar, then the map climbs to the next level, still glass; the map's dragon flies in and taps it with its raised paw, and it turns gold with a pop and PLAY bounces, the dragon waving, then flying off the screen; as the game opens, the eggs pop in, the nearest level first. In the first launch's story the levels appear one after another, level 1 first, each with its trail of lights after it, and the dragon taps level 1 open | `MapNode` |
| `Map/Chest bar` | Locked (boolean: before the chest unlocks; its text says when, and the chest has a lock `Badge`, as a locked powerup slot has); Eggs (text, "17/25"); Time (text). In motion, on the map: it fills up as the map comes into view (from empty at a launch), the count ticking up with a pop; after a level, once the coins have flown, the eggs won lift off the level's egg row and fly into the bar's egg one by one, each landing filling its share; its timer counts down as it shows | `ChestBar` (on the map and in the Egg Chest popup) |

## Story (`app/src/screens/intro.js`)

A new player's first look at the journey map: the loading screen fades and its `Hatchling` floats on over the lake; the levels
and the map's controls wait. A tap bursts the bubble, the dragon flies out of its shell and talks, then the levels appear and the
dragon opens level 1. Frames (group First launch): Story - Trapped dragon, Bubble pops, Dragon hatches, Dragon freed, Let's rescue
them, Level 1 opens.

| Figma name | Properties | App |
|---|---|---|
| `Intro/Caption` | Title (text, `Baloo 2/ExtraBold/36`); Text (text, `Baloo 2/ExtraBold/20`): outlined, where the loading screen's wordmark was; with a `Hand` tapping the bubble | `Caption` |
| `Intro/Speech` | Text (text, `Baloo 2/ExtraBold/20`): what the dragon says, in a white bubble whose tail points down at it. In motion: each line pops out of the tail; a tap moves it on | `Speech` |

## Gameplay (`app/src/screens/game.js`)

| Figma name | Properties | App |
|---|---|---|
| `Game/Top bar` | Level (text); Difficulty (boolean + `Difficulty tag`, Small); Coins (text) | `TopBar` |
| `Game/Egg bar` | Progress (percentage and fill width); Egg 1–3 = Lit, Grey, Rescued | `EggBar` |
| `Game/Shooter` | Loaded (Bubble instance); Next (Bubble instance); Swap enabled (boolean); Shots left (text); Low (boolean). In motion: the dragon blinks now and then and hops after each shot, eyes shut (Dragon Eyes=Closed) | `Shooter` |
| `Game/Aim line` | Kind = Dots, Fire; End = Ghost (the dashed circle where the bubble lands), Thorns (a red cross: the bubble would burst there) | `Guide` |
| `Game/Powerup slot` | Kind (as `Powerup icon`); State = Owned, Locked, Armed, Dim; Count (a `Badge`); Glow (boolean) | in `PowerupBar` |
| `Game/Colour picker` | Colours (Bubble instances) | `ColorPicker` |
| `Game/Hint` | Title (text); Text (text); Icon (instance swap: a `Powerup icon` for a powerup that unlocks, a `Bubble` for an obstacle's first level: Chained, Rock, Frozen, Thorns, Shifting, Vine) | `Hint` |
| `Game/Tutorial` | Text (text) | `Tutorial` |

## Shop (`app/src/screens/shop.js`)

The one-time Starter pack and free video lead the shop. Bundles, coins and boosters each show a featured offer, with one text button at the bottom to expand the full shop.

| Figma name | Properties | App |
|---|---|---|
| `Shop/Header` | Coins (text) | `Header` (Back, the title, the `Coin capsule`) |
| `Shop/Free coins` | Left (text, "3 left today"); None (boolean: none left today, "Come back tomorrow", greyed) | `FreeCoins` |
| `Shop/Bundle` | Name (text); Coins (text); Items (the powerups and their counts); Tag (boolean + `Shop/Tag`); Bonus (boolean + `Shop/Bonus`); Timer (boolean: a one-time offer's time left); Price (text) | `Bundle` |
| `Shop/Coin pack` | Size (as `Coin pack`); Coins (text); Tag (boolean + `Shop/Tag`); Bonus (boolean + `Shop/Bonus`); Price (text) | `CoinPackCard` |
| `Shop/Booster pack` | Powerup (instance swap: `Powerup icon`); Count (text, "×3"); Owned (text, "You have 2"); Price (text, in coins) | `BoosterPack` |
| `Shop/Tag` | Kind = Popular, Best value, One time | `Tag` |
| `Shop/Bonus` | Text (text, "+30%", "x2.4 value") | `Bonus` |

## Popups (`app/src/ui/popup.js`, `app/src/screens/popups.js`)

| Figma name | Properties | App |
|---|---|---|
| `Popup` | Kind = Panel (the blue panel), Plain (straight over the dimmed screen); Title (text); Small (boolean: a long title, smaller); Ribbon (boolean: the title on the pink `Ribbon`, with a second line); Top (boolean + instance swap: the dragon standing on the panel); Close (boolean) | `Popup` |
| `Popup/Reward` | Icon (instance swap); Amount (text); Big (boolean: the amount at the picture's lower right). In motion, on You won!: as it opens, the eggs the level gave lift off the Egg rescue bar behind it and fly into the egg, the amount counting up from +0 as each lands, the egg popping; after the x2 coins ad the second lot of coins flies from the button into the coin, the amount counting up by each coin's share as it lands, the coin popping | `Reward` |

Each popup frame (You won!, with and without the coins doubled, You failed! with and without a continue, Pause, Exit?, a powerup, with and
without the coins for it and with no free videos left this level, the Egg Chest locked
and filling, the chest opening, Rate us, Settings, a legal page, Debug) is a `Popup` instance with its content, over the screen it opens on.

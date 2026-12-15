# Components

Every Figma component of Bubble Burst: Dragon Rescue, with its properties and the function in the app that draws it. A screen in
Figma is built only from instances of these. Properties follow the repo's rule (CLAUDE.md): a boolean for a part that shows or
hides, a text property for words and numbers, a variant only where the drawing or the layout changes.

## Kit (`app/src/ui/kit.js`)

| Figma name | Properties | App |
|---|---|---|
| `Button` | Kind = Primary (yellow), Secondary (blue); Size = Hero (PLAY), Large, Small, Long (the legal links); Label (text); Lead (boolean + instance swap: an icon, a coin and price, a powerup, the level); Ad (boolean: the AD tag); Disabled (boolean). With no label, a square icon button (Home beside Restart) | `Button` |
| `Ad tag` | — | `AdTag` (the play mark on a rewarded button's corner) |
| `Icon button` | Icon (instance swap) | `IconButton` (Pause, Settings: the round jewel) |
| `Close` | — | `Close` (the jewel close control on popups) |
| `Coin capsule` | Pill (boolean: on the map; bare in a level); Coins (text). In motion, on the map: the coins count up as the map comes into view from none at a launch; coins won later (a level, the Egg Chest) fly up into it, out of the level just won (the first thing back on the map after a win) or the middle of the screen, and it counts up by each coin's share as it lands, the coin popping (`flyCoins`, ui/fly.js: motion only, no Figma component) | `CoinCapsule` |
| `Toggle` | On (boolean); Icon (instance swap) | `Toggle` |
| `Divider` | — | `Divider` (the rule under a popup's toggles) |
| `Badge` | Kind = Tag (the white count on a powerup slot), Round (the blue count on a reward in the chest); Count (text) | `Badge` |
| `Streak` | Count (text); Slashed (boolean: the streak is lost) | `Streak` |
| `Bubble` | Colour = Red, Orange, Yellow, Green, Blue, Purple, Rainbow, Mega, Rock; Chained (boolean); Cracked (boolean); Shape (boolean: the colour-blind shapes setting) | `Bubble` |
| `Banner ad` | — | `BannerAd` |
| `Icon` | Name = pause, back, gear, home, restart, play, locate, lock, plus, close, check, sound, music, vibrate, shapes, clock, swap | `Icon` |

## Art (`app/src/ui/art.js`; painted pictures, see `art.json`)

| Figma name | Properties | App |
|---|---|---|
| `Dragon` | Mood = Idle, Happy, Sad, Wondering; Pose = Standing, Flying (on the map, opening the next level), Shooter (gameplay); Eyes = Open, Closed (its blink; Pose=Shooter's happy hop after each shot too; Happy's eyes are closed already, so it has Open only). In motion, everywhere: it breathes and sways a little, and blinks now and then, each mood at its own pace; Happy waves its raised paw (two motion-only pictures cut from its own, `dragon-happy-body` and `dragon-happy-paw`: not in Figma, which keeps the whole one). On the map, Pose=Flying is there only after a win: it flies in from off the left of the screen, taps the next level open with its raised paw, waves (its forearm swings from halfway up the arm: `dragon-flying-body` and `dragon-flying-paw`, motion only), then flies on, off the right of the screen, facing the way it flies all along (it is not on the map when the game opens, nor when the map opens after a win). On You won!, Mood=Happy pops up from behind the ribbon as the popup opens, then floats | `Dragon` |
| `Egg` | State = Lit, Grey, Empty; Tint = Red, Yellow, Blue | `Egg` |
| `Coin` | — | `Coin` |
| `Star` | — | `Star` (Rate us) |
| `Flame` | — | `Flame` (the streak's picture; `Streak` puts the number on it) |
| `Chest` | Open (boolean) | `Chest` |
| `Powerup icon` | Kind = Swap, Rainbow, Fire, Mega, Plus10 | `PowerupIcon` |
| `Level bubble` | State = Open (glass), Current (gold), Locked (dim) | `LevelBubble` |
| `Trail light` | — | `TrailLight` |
| `Ripple` | — | `Ripple` (the rings under the current level, and under the loading screen's hatchling) |
| `Confetti` | — | `Confetti` |
| `Ribbon` | — | `Ribbon` (the pink ribbon behind the "You won!" title) |
| `Hatchling` | — | `Hatchling` (the loading screen's dragon in its egg) |
| `Logo` | — | `Logo` and the loading screen (the Bubble Burst wordmark) |
| `Studio logo` | — | `StudioLogo` |
| `Chains` | Cracked (boolean) | `Chains` |
| `Sky` | — | the `.sky` background (`art/sky.png`) of the loading screen and the map |

## Journey map (`app/src/screens/home.js`)

| Figma name | Properties | App |
|---|---|---|
| `Map/Level` | State = Done (glass, played again on a tap), Current (gold), Next (glass, the three after the current), Locked (dim); Level (text); Hard (boolean: on the levels ahead); Egg 1–3 = Lit, Grey (Done: the eggs won, the game's stars, along the bubble's foot; an `Egg` each). In motion: after a win the map opens on the level just won, its eggs already there; the coins won fly up into the capsule first, then the eggs into the chest bar and the flame into the streak, then the map climbs to the next level, still glass; the map's dragon flies in and taps it with its raised paw, and it turns gold with a pop and PLAY bounces, the dragon waving, then flying off the screen; as the game opens, the eggs pop in, the nearest level first | `MapNode` |
| `Map/Chest bar` | Locked (boolean: before the chest unlocks; its text says when, and the chest has a lock `Badge`, as a locked powerup slot has); Eggs (text, "17/25"); Time (text). In motion, on the map: it fills up as the map comes into view (from empty at a launch), the count ticking up with a pop; after a level the eggs won lift off the level's egg row and fly into the bar's egg one by one, each landing filling its share, before the coins fly | `ChestBar` (on the map and in the Egg Chest popup) |
| `Map/Streak` | Count (text). In motion: the count goes up as the map comes into view (from none at a launch), the flame flaring with each step; after a win a flame rises out of the level won and flies into it, growing into its flame, and the count goes up by one as it lands, after the coins and the eggs | the streak button in `Home` (a `Streak`) |

## Gameplay (`app/src/screens/game.js`)

| Figma name | Properties | App |
|---|---|---|
| `Game/Top bar` | Level (text); Hard (boolean); Coins (text) | `TopBar` |
| `Game/Egg bar` | Progress (percentage and fill width); Egg 1–3 = Lit, Grey, Rescued | `EggBar` |
| `Game/Shooter` | Loaded (Bubble instance); Next (Bubble instance); Swap enabled (boolean); Shots left (text); Low (boolean). In motion: the dragon blinks now and then and hops after each shot, eyes shut (Dragon Eyes=Closed) | `Shooter` |
| `Game/Aim line` | Kind = Dots, Fire | `Guide` |
| `Game/Powerup slot` | Kind (as `Powerup icon`); State = Owned, Locked, Armed, Dim; Count (a `Badge`); Glow (boolean) | in `PowerupBar` |
| `Game/Colour picker` | Colours (Bubble instances) | `ColorPicker` |
| `Game/Hint` | Title (text); Text (text); Icon (instance swap) | `Hint` |
| `Game/Tutorial` | Text (text) | `Tutorial` |

## Popups (`app/src/ui/popup.js`, `app/src/screens/popups.js`)

| Figma name | Properties | App |
|---|---|---|
| `Popup` | Kind = Panel (the blue panel), Plain (straight over the dimmed screen); Title (text); Small (boolean: a long title, smaller); Ribbon (boolean: the title on the pink `Ribbon`, with a second line); Top (boolean + instance swap: the dragon or the flame standing on the panel); Close (boolean) | `Popup` |
| `Popup/Reward` | Icon (instance swap); Amount (text); Big (boolean: the amount at the picture's lower right). In motion, on You won!: as it opens, the eggs the level gave lift off the Egg rescue bar behind it and fly into the egg, the amount counting up from +0 as each lands, the egg popping; after the x2 coins ad the second lot of coins flies from the button into the coin, the amount counting up by each coin's share as it lands, the coin popping | `Reward` |

Each popup frame (You won!, You failed! with and without a continue, Pause, Exit?, Restart?, a powerup, Streak, the Egg Chest locked
and filling, the chest opening, Rate us, Settings, Debug) is a `Popup` instance with its content, over the screen it opens on.

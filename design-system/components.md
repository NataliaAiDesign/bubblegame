# Components

Every Figma component of Bubble Burst: Dragon Rescue, with its properties and the function in the app that draws it. A screen in
Figma is built only from instances of these. Properties follow the repo's rule (CLAUDE.md): a boolean for a part that shows or
hides, a text property for words and numbers, a variant only where the drawing or the layout changes.

## Kit (`app/src/ui/kit.js`)

| Figma name | Properties | App |
|---|---|---|
| `Button` | Kind = Primary, Secondary, Ad, Gold, Danger; Size = Large, Small; Label (text); Icon (boolean + instance swap); Ad tag (boolean); Disabled (boolean) | `Button` |
| `Icon button` | Icon (instance swap) | `IconButton` (pause, settings) |
| `Close` | — | `Close` (the jewel close control on popups) |
| `Capsule` | Icon (instance swap); Value (text); Plus (boolean) | `Capsule`, `CoinCapsule` |
| `Bubble` | Colour = Red, Orange, Yellow, Green, Blue, Purple, Rainbow, Mega, Rock; Chained (boolean); Cracked (boolean); Shape (boolean: the colour-blind shapes setting) | `Bubble` |
| `Toggle` | On (boolean) | `Toggle` |
| `Egg row` | Eggs (0–3, as three `Egg` instances); Size = L, M | `EggRow` |
| `Banner ad` | — | `BannerAd` |
| `Icon` | Name = pause, back, gear, home, restart, play, locate, lock, plus, close, check, sound, music, vibrate, shield, doc, shapes, star | `Icon` |

## Art (`app/src/ui/art.js`; painted pictures replace them, see `art.json`)

| Figma name | Properties | App |
|---|---|---|
| `Dragon` | Mood = Idle, Happy, Sad | `Dragon` |
| `Egg` | State = Lit, Grey, Empty; Tint = Red, Yellow, Blue; Wings (boolean) | `Egg` |
| `Coin` | — | `Coin` |
| `Chest` | Open (boolean) | `Chest` |
| `Island` | Kind = Dawn, Ember, Moon; Landmark (boolean) | `Island` |
| `Nest` | — | `Nest` |
| `Powerup icon` | Kind = Swap, Rainbow, Fire, Mega, Plus10 | `PowerupIcon` |
| `Chains` | Cracked (boolean) | `Chains` |
| `Logo` | Bubble Burst wordmark (image); Dragon Rescue subtitle (text) | `Logo` and the loading screen |

## Title and journey map (`app/src/screens/title.js`, `app/src/screens/home.js`)

| Figma name | Properties | App |
|---|---|---|
| `Title/Hero` | Title and subtitle (text); Terrace artwork (image) | `Title` |
| `Map/Node` | State = Done, Current, Locked; Level (text); Hard (boolean) | `MapNode` |
| `Map/Path` | Kind = Trail, Done; Direction = Right, Left. One step of the trail between two levels, only the part that shows between their islands; the map places one per step, Done up to the current level | `MapPath` |
| `Map/Current level shortcut` | Level number (text); Visible when current level is outside the viewport (boolean) | in `Home` |
| `Map/Island header` | Name (text); Landmark (instance) | `MapIsland` |
| `Home/Chest bar` | State = Locked, Filling; Eggs (text, "17/25"); Time (text) | `ChestBar` |
| `Home/Top bar` | Coins (text) | in `Home` |

## Gameplay (`app/src/screens/game.js`)

| Figma name | Properties | App |
|---|---|---|
| `Game/Top bar` | Level (text); Hard (boolean); Coins (text) | `TopBar` |
| `Game/Egg bar` | Progress (percentage and fill width); Egg 1–3 = Lit, Grey | `EggBar` |
| `Game/Shooter` | Loaded (Bubble instance); Next (Bubble instance); Swap enabled (boolean); Shots left (text); Low (boolean) | `Shooter` |
| `Game/Eyrie` | Eggs (0–3) | `Eyrie` |
| `Game/Aim line` | Kind = Dots, Fire | `Guide` |
| `Game/Powerup` | Kind (as `Powerup icon`); State = Locked, Owned, Buy, Armed, Dim; Count (text); Glow (boolean) | in `PowerupBar` |
| `Game/Colour picker` | Colours (Bubble instances) | `ColorPicker` |
| `Game/Hint` | Title (text); Text (text); Icon (instance swap) | `Hint` |
| `Game/Tutorial` | Text (text) | `Tutorial` |

## Popups (`app/src/ui/popup.js`, `app/src/screens/popups.js`)

| Figma name | Properties | App |
|---|---|---|
| `Popup` | Tone = Win (gold), Warn (coral), Lose (violet), Info (blue), Debug (violet); Title (text); Compact title (boolean); Rays (boolean); Close (boolean) | `Popup` |
| `Popup/Art stage` | Kind = Standard, Large, Powerup; Artwork (instance swap) | `PopupArt` |
| `Popup/Reward tile` | Icon (instance swap); Amount (text) | in `ChestInfo`, `ChestOpen` |
| `Popup/Coin amount` | Amount (text) | `CoinAmount` |

Each popup frame (Level complete, Continue?, Level failed, Paused, Buy powerup, Egg Chest locked, Egg Chest, Egg Chest open, Rate
us, Settings, Debug) is a `Popup` instance with its content, over the screen it opens on dimmed by the glass scrim.

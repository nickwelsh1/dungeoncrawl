# The Ashen Vault

A short, turn-based, first-person dungeon crawler in pure black and white, made for e-reader browsers and phones. Pick one of four heroes, explore ten random rooms, find the key, slay the Cinder Warden and carry the Ember Crown back to the stairs.

## Put it online
Upload everything inside `game/` to one folder on your web host. There is nothing to build or install.

- `index.html` is the game.
- `links.html` is a large-print page of links for e-readers, in groups that open and close.
- `lights.html` is an experiment with lighting and dithering, not yet part of the game.
- `art.html` shows every drawing on one page.
- `check.html` is a device check. Open it first on a new e-reader: it shows the browser, screen size and what is supported.

### Cloudflare Pages
Connect this repository with these settings, and every push to `main` goes live:

- Production branch: `main`
- Framework preset: None
- Build command: leave empty
- Build output directory: `game`

If you change a file later, raise the `?v=` numbers in `index.html`; e-readers hold on to old copies.

## Try it on this PC
```
python -m http.server 8123 --bind 127.0.0.1 --directory game
```
Then open http://localhost:8123

## Controls
| Buttons | Keyboard |
|---|---|
| Turn left / right (free) | Q / E or left / right arrows |
| Forward / back | W / S or up / down arrows |
| Step left / right | A / D |
| Attack, Skill, Potion | Space, F, P |
| Use (pick up, open or close doors, shrine, stairs, or wait) | U |
| Map, Menu | M, Esc |
| Hero and inventory (or tap your health) | I |

The game saves after every move where the browser allows it. **Menu > Refresh screen** clears ghosting. The dungeon number rebuilds the same dungeon, so it can be shared.

## Change it
- `game/js/story.js`: story pages and death messages
- `game/js/data.js`: hero and monster numbers
- `game/js/dungeon.js`: room layout and contents
- `game/js/rules.js`: turns and combat
- `game/js/art.js`: all pictures and wall and floor decals, drawn from simple shapes
- `game/js/view.js`: first-person view and map
- `game/js/main.js`: screens, buttons, layout, saving

Keep the code to old-style JavaScript (ES5: `var` and `function`, no `let` or arrows), because older Kobo browsers stop at anything newer.

```
node tests/test.js
```
checks 1,000 dungeons, drawing, saving, and how often a simple computer player wins with each hero. `node tests/record.js warrior win` prints the moves of one such run.

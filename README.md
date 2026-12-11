# Chess.c0m

A Chess.com-style chess site: five Stockfish bots (Martin, Nelson, Wally, Li, Antonio), live move history, a full **Game Review**, and a public sandbox admin menu on **F5**. Plain HTML, CSS and JavaScript, no build step.

## Run it
- **GitHub Pages:** push the files to a repo (they are already at the root, `.nojekyll` included), then Settings > Pages > deploy from the branch root.
- **Locally:** open `index.html` (works from disk because `js/sf-embed.js` carries the engine) or run `python3 -m http.server`.

## Files
| File | What it is | Size |
|---|---|---|
| `index.html` | Page shell and script order | 2k |
| `css/style.css` | All styling, including the `.rv-*` review styles | 35k |
| `js/core.js` | Chess rules (perft-tested), SAN/FEN, built-in fallback search | 16k |
| `js/art.js` | Icons, avatars, piece loader with fallback | 17k |
| `js/book.js` | 79 opening lines (used for the Book label and opening name) | 10k |
| `js/app.js` | Screens, board, bots, clocks, move history | 57k |
| `js/review.js` | Game Review: analysis, classification, accuracy, graph | 39k |
| `js/admin.js` | F5 admin menu, tabs A to D | 40k |
| `js/main.js` | Starts the app | tiny |
| `sf.js` | Stockfish 10 (asm.js) | 958k |
| `js/sf-embed.js` | The same engine as base64, only for opening from disk | 1.3M |
| `assets/pieces/*.svg` | The 12 piece images | small |

Every code file is under 64,000 characters. To paste the project into a chat, replace the content of `js/sf-embed.js` with `window.__SF_SRC="";` and leave out `sf.js`; the site then loads `sf.js` over http. `python3 tools_make_sf_embed.py` rebuilds the embed.

## Using your own piece set
Pieces load from `assets/pieces/{color}{Piece}.svg`: `wK wQ wR wB wN wP bK bQ bR bB bN bP`. Replace those files with any set using the same names and they appear at once. If a file is missing, the built-in piece is drawn instead. To use another folder, set `window.PIECE_PATH = 'my/folder/'` before `js/art.js`.

## Move history
Every move is listed in SAN with the latest highlighted. Click any move, use the arrow buttons or Left/Right/Home/End to look at an older position. Viewing the past never touches the real game: the bot keeps playing, and "Back to live" (or End) returns to the latest position. A dot on the next button shows moves you have not seen.

## Game Review
After a game ends, press **Game Review**. Stockfish analyses every position (default depth 14, two lines). Nothing is guessed: if the engine cannot run, the review says so and shows no scores.

- Win chance from a score: `50 + 50 * (2 / (1 + e^(-0.00368208 * cp)) - 1)`.
- Loss of a move = win chance of the engine's best move minus win chance after the move played.
- Move accuracy = `103.1668 * e^(-0.04354 * loss) - 3.1669` (0 to 100).
- Player accuracy = average of the volatility-weighted mean and the harmonic mean of move accuracies.

| Label | Rule |
|---|---|
| Brilliant | Best or near-best (loss <= 1.5) and a real material sacrifice that the engine confirms, not already losing, and the next-best move is clearly worse. Rare. |
| Great | The engine's top move when the next-best is at least 15 win-chance points worse (an only move), in a position that is not already decided. |
| Best | The engine's top move (or loss <= 0.25). |
| Excellent | Loss <= 2 |
| Good | Loss <= 5 |
| Book | Still inside a known opening line |
| Inaccuracy | Loss <= 10 |
| Mistake | Loss <= 20 |
| Blunder | Loss > 20 |
| Miss | Loss >= 10 right after the opponent erred (or missing a short forced mate) while not yet lost |

The review shows accuracy per player, an evaluation graph (click to jump), counts per label, key moments, the engine's alternative for every Inaccuracy, Mistake, Miss and Blunder, and a best-move arrow. "Play the line" steps through the engine's continuation and lets you play on from it. "Retry" lets you try a better move for your own errors. All of this uses a separate copy of the game, so your real game and its history are never changed. Positions edited with the admin menu are marked "not analysed".

## Admin menu
F5 opens or closes it (it does not reload the page). Tabs: Pieces, Placement, Best move (real Stockfish arrows and eval), Controls. During a Game Review, edits are blocked so the review stays consistent.

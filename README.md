# Lintelgotchi

Hatch a Lintel and a Prowler from The Secrets of Silver Clouds. Both companions share supplies and a journal, with their own growth, outfits and care.

This is a static single-page browser game. The playable site lives in `index.html`, with image assets in `images/` and sound assets in `sounds/`.

## Run locally

From a checked static export, run this command.

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:8000/`.

## Project layout

- Serve `index.html`, the adjacent JS and CSS, the WebPs in `images/art` and `images/cosmetics`, and the MP3s in `sounds`. All paths are relative to the game.
- `home.js` handles the rooftop, `progress.js` handles rewards and `collection.js` contains the wardrobe and journal content.
- Starfall and Adventure load their own assets on entry. Test both from the rooftop and after a reload.

## Saves

The cloud button exports and restores a code for both companions. Keep the same hosting origin and embed context for browser saves. A new origin, a different browser or an embedded frame may have separate storage. A code can carry progress between them.

`save.js` reads the original localStorage records. Test an older code, a cancelled import and a malformed code before releasing changes to the format. Keep the original records intact if loading fails.

# Two Shots

A two-player word-guessing game for phones. Each player secretly picks a
category and a word for the other, then you both guess at the same time.
Guesses reveal together, you keep going until you both get it, and the
fewest guesses wins the round. First to 5 round wins takes the game.

Phones connect directly to each other with WebRTC (PeerJS), so there is no
backend or database: the host's phone holds the game state.

## Run locally

```bash
npm install
npm run dev
```

Open the printed Network address on two phones on the same Wi-Fi.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages via
`.github/workflows/deploy.yml`.

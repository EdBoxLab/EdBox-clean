# EdBox

Ask Genie about anything. It explains by drawing you something to play with, and keeps going until it makes sense.

## Run it on your own computer

Everything runs locally and the AI uses **your own** Claude subscription through Claude Code. No API keys, and nobody else pays for your questions.

You need:

- [Node.js](https://nodejs.org) 22 or newer
- [Go](https://go.dev/dl) 1.25 or newer
- [Claude Code](https://code.claude.com/docs), signed in with your own account: run `claude` once and follow the steps
- On Windows only: [PostgreSQL](https://www.postgresql.org/download/windows/), just installed. EdBox borrows a file from it

Then:

```
git clone -b rebuild-frontend-and-security https://github.com/EdBoxLab/EdBox-clean.git
cd EdBox-clean
npm install
npm run local
```

Open http://localhost:3000 and sign in with `dev@edbox.local` / `edbox-local`. The first start takes a few minutes.

Your chats stay on your computer, in the `.local` folder. Your questions count towards your own Claude limits.

## The public site

`npm run build:site` builds the front page on its own into `site/out`. That folder is what runs at https://edbox.rimbra.live. It has no sign-in, database or AI.

## Host the whole app

The `Dockerfile` builds one container with the website and the Go backend. Set the variables in `.env.example`. A public site can't run on a personal Claude subscription, so it needs its own AI keys.

## Work on it

- `backend/`: Go service for lessons, Genie and saved chats
- `src/`: Next.js app
- `npm run studio`: design canvas on http://localhost:4400
- `npm test`, `npm run type-check`, and `go test ./...` inside `backend/`

## Licence

[AGPL-3.0](LICENSE). Use it, change it and share it. If you run a changed version for other people, share your code under the same licence.

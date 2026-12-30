# Chat Wrapped

[![CI](https://github.com/akrishhb-wq/chat-wrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/akrishhb-wq/chat-wrapped/actions/workflows/ci.yml)

Story cards for your WhatsApp group chat, made entirely in your browser.

![Three story cards made from a fake chat: the year in numbers, the yapper and the peak day](public/preview.png)

Open a chat, step through its [8 cards](docs/stats.md), then save or share them as images. You can hide names, and search for old messages. What comes next is in the [roadmap](ROADMAP.md).

## Privacy

There is no server, account or upload. Once the page has loaded, opening a chat makes no network requests, and a [test](e2e/privacy.spec.ts) checks that on every push. A strict [content policy](vercel.json) also stops the page from sending anything to another site.

To check it yourself, load the page, turn off your internet, then open your chat.

## Export a chat

Choose the option **without media**. It is smaller and has everything the cards need.

- **iPhone:** open the chat, tap its name, then **Export Chat**.
- **Android:** open the chat, tap the three dots, then **More** and **Export chat**.

## How it works

1. **Parser** (`src/parser`): turns an iPhone or Android export, zipped or not, into messages. [What it handles](docs/export-formats.md).
2. **Stats** (`src/stats`): works out all [8 cards](docs/stats.md).
3. **Search** (`src/search`): finds old messages by word, person and date.
4. **Worker** (`src/worker`): runs all of that off the main thread, so a big chat never freezes the page.
5. **Cards** (`src/cards`, `src/export`): React components, saved as 1080 x 1920 images.

Built with React, TypeScript, Tailwind CSS, Vite and JSZip.

## Run it locally

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

| Command                 | What it does                   |
| ----------------------- | ------------------------------ |
| `npm test`              | Runs the tests                 |
| `npm run test:e2e`      | Tests the built page in Chrome |
| `npm run lint`          | Checks the code                |
| `npm run typecheck`     | Checks the types               |
| `npm run samples`       | Rebuilds the fake sample chats |
| `npm run preview-image` | Rebuilds the picture above     |

Never commit a real chat. Git ignores `.txt` and `.zip` files, apart from the generated samples.

## Contributing

Found an export it reads wrongly? Open an issue with a made-up line in the same format. Please don't paste real messages.

## Licence

[MIT](LICENSE). Not connected to WhatsApp or Spotify.

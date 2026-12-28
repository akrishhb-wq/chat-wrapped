# Chat Wrapped

Story cards for your WhatsApp group chat, made entirely in your browser.

> Early build. You can open a chat, step through the [8 cards](docs/stats.md) and save or share them as images, and search for old messages. See the [roadmap](ROADMAP.md).

## Privacy

There is no server, account or upload. Once the page has loaded, opening a chat makes no network requests, and a [test](e2e/privacy.spec.ts) checks that on every push. A strict [content policy](vercel.json) also stops the page from sending anything to another site.

To check it yourself, load the page, turn off your internet, then open your chat.

## Export a chat

Choose the option **without media**. It is smaller and has everything the cards need.

- **iPhone:** open the chat, tap its name, then **Export Chat**.
- **Android:** open the chat, tap the three dots, then **More** and **Export chat**.

## Run it locally

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

| Command             | What it does                   |
| ------------------- | ------------------------------ |
| `npm test`          | Runs the tests                 |
| `npm run test:e2e`  | Tests the built page in Chrome |
| `npm run lint`      | Checks the code                |
| `npm run typecheck` | Checks the types               |
| `npm run samples`   | Rebuilds the fake sample chats |

Never commit a real chat. Git ignores `.txt` and `.zip` files, apart from the generated samples.

## Licence

[MIT](LICENSE)

# Chat Wrapped

Story cards for your WhatsApp group chat, made entirely in your browser.

> Early build. The parser reads the iPhone and Android sample chats, as text or zip files, and the [stats for all 8 cards](docs/stats.md) work. You cannot open a chat in the page yet. See the [roadmap](ROADMAP.md).

## Privacy

There is no server, account or upload. The app is being built so that it makes no network requests once the page has loaded, and an automated test for that is on the roadmap.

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
| `npm run lint`      | Checks the code                |
| `npm run typecheck` | Checks the types               |
| `npm run samples`   | Rebuilds the fake sample chats |

Never commit a real chat. Git ignores `.txt` and `.zip` files, apart from the generated samples.

## Licence

[MIT](LICENSE)

# WhatsApp export formats

What the parser needs to handle. "Check" means it still needs comparing with a real export. Real exports must never be added to this repo.

| Variation                     | Example                                            | Status |
| ----------------------------- | -------------------------------------------------- | ------ |
| iPhone, 12-hour               | `[21/12/2026, 7:30:15 PM] Name: message`           | Known  |
| iPhone, 24-hour               | `[21/12/2026, 19:30:15] Name: message`             | Known  |
| Android, 24-hour              | `21/12/2026, 19:30 - Name: message`                | Known  |
| Android, US                   | `12/21/26, 7:30 PM - Name: message`                | Known  |
| Narrow space before AM        | U+202F instead of a normal space                   | Known  |
| Hidden left-to-right mark     | U+200E before attachments and system text          | Known  |
| Lower-case am/pm              | `7:30 pm`, `7:30 p.m.`                             | Check  |
| Dots or dashes in dates       | `21.12.26`, `2026-12-21`                           | Check  |
| iPhone system lines           | Group name shown as the author                     | Check  |
| Exports with media            | `<attached: file.jpg>`, `file.jpg (file attached)` | Check  |
| Edited messages               | `<This message was edited>` at the end             | Check  |
| Deleted messages              | Exact wording and full stop on each phone          | Check  |
| View-once media, polls, calls | Wording on each phone                              | Check  |

The parser already accepts both phones' forms of every row marked "Check", except the exact wording of view-once media and polls. Those rows stay on "Check" because the wording is an assumption until it is compared with a real export.

On iPhone, text written by WhatsApp itself starts with the hidden U+200E mark. The parser relies on that, so a person typing "image omitted" still counts as a normal message.

Android has no such mark, which limits what the parser can know:

- Someone who types exactly `<Media omitted>` or `This message was deleted` is counted as media or a deleted message.
- `<Media omitted>` does not say what was left out, so its type is `other`.
- System lines are the ones without a `Name:` part. A colon inside a quoted group name is allowed for.

In a zip, the parser looks for `_chat.txt`, then `WhatsApp Chat ….txt`, then any other `.txt` file.

The sample files cover iPhone 12-hour, Android 24-hour and Android US. Run `npm run samples` to rebuild them.

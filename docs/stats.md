# How the cards are worked out

System lines, such as someone joining, are never counted. Photos, voice notes and deleted messages count as messages.

The page starts with the latest year in the chat. If the chat ends in January, it starts with the year before.

| Card            | Rule                                                                                                                 | If there is a tie                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Year in numbers | Messages, words, media and active days. Links, email addresses and @mentions are not words                           |                                         |
| Yapper          | Most messages                                                                                                        | More words                              |
| Fastest replier | Lowest median reply time. Needs 5 replies. A reply follows someone else's message within 12 hours                    | More replies                            |
| Ghost           | Longest gap between two messages from the same person, in whole days                                                 | Fewer messages                          |
| Peak day        | Date with the most messages, and its busiest hour                                                                    | The earliest                            |
| Night owl       | Most messages from 00:00 to 03:59                                                                                    | Bigger share of their messages at night |
| Top 5s          | Emojis and words. Common English words, words under 3 letters and the names of people in the chat are left out       | The one used first                      |
| Personality     | Six rules in [`personality.ts`](../src/stats/personality.ts). The one beaten by the most wins, and the card says why | The earlier rule                        |

If people are still tied, the one who posted first wins.

Only the first word after the @ is left out, so the rest of a longer name can still be counted.

Android exports without media do not say what was left out, so photos and voice notes cannot be counted separately.

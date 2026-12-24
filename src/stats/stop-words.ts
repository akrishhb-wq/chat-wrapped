/** Common English words that say nothing about a chat. Words under 3 letters are skipped anyway. */
const COMMON = `
  about after again all already also although always and another any anyone anything are around
  away back because been before being both but came can cannot come coming could did does doing
  done down each either else even ever every everyone everything few for from get gets getting
  give goes going gonna gone got gotta had has have having her here hers him his how however
  into its itself just kinda let like literally look lot made make many maybe might more most
  much must myself need never next not nothing now off okay once one only other our ours out over
  own probably put quite rather really said same saw say see seen she should since some someone
  something sometimes soon still stuff such sure take tell than that the their theirs them then
  there these they thing things think this those though thought through too took two under until
  upon use used very wanna want was way well went were what whatever when where which while who
  whole whose why will with within without would yeah yep yes yet you your yours yourself
  ain't aren't can't couldn't didn't doesn't don't hadn't hasn't haven't isn't mustn't shouldn't
  wasn't weren't won't wouldn't he'd he'll he's how's i'd i'll i'm i've it'd it'll it's let's
  she'd she'll she's that'll that's there's they'd they'll they're they've we'd we'll we're
  we've what's when's where's who's you'd you'll you're you've could've should've would've
`

const words = COMMON.trim().split(/\s+/)

/** Also covers contractions typed without the apostrophe, such as "dont". */
export const STOP_WORDS: ReadonlySet<string> = new Set([
  ...words,
  // Without an apostrophe, these three are the real words "hell", "shell" and "shed".
  ...words
    .filter((word) => !["he'll", "she'll", "she'd"].includes(word))
    .map((word) => word.replace("'", '')),
])

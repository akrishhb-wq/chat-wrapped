import type { Winner, WrappedStats } from '../stats/types.ts'

/** 0 becomes A, 25 becomes Z and 26 becomes AA, like spreadsheet columns. */
function letters(index: number): string {
  const last = String.fromCharCode(65 + (index % 26))
  return index < 26 ? last : letters(Math.floor(index / 26) - 1) + last
}

/** Swaps every name for "Person A", "Person B" and so on, so a card can be shared safely. */
export function hideNames(stats: WrappedStats): WrappedStats {
  const aliases = new Map(
    stats.people.map(({ name }, index) => [name, `Person ${letters(index)}`] as const),
  )
  const alias = (name: string) => aliases.get(name) ?? 'Someone'
  const hideWinner = (winner: Winner | null) =>
    winner && { ...winner, name: alias(winner.name), tiedWith: winner.tiedWith.map(alias) }

  return {
    ...stats,
    people: stats.people.map((person) => ({ ...person, name: alias(person.name) })),
    yapper: hideWinner(stats.yapper),
    fastestReplier: hideWinner(stats.fastestReplier),
    ghost: hideWinner(stats.ghost),
    nightOwl: hideWinner(stats.nightOwl),
  }
}

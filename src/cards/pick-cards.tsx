import type { ReactElement } from 'react'
import type { WrappedStats } from '../stats/types.ts'
import { NumbersCard, PeakDayCard, PersonalityCard, TopFivesCard } from './chat-cards.tsx'
import { FastestReplierCard, GhostCard, NightOwlCard, YapperCard } from './person-cards.tsx'

export interface Card {
  /** Also useful as a file name. */
  id: string
  element: ReactElement
}

/** The cards in story order. A card with nothing to say, such as a night owl in a chat that sleeps, is left out. */
export function pickCards(stats: WrappedStats): Card[] {
  const { people, yapper, fastestReplier, ghost, nightOwl, peakDay, personality } = stats
  const { topEmojis, topWords } = stats
  const cards: (Card | null | false)[] = [
    stats.totals.messages > 0 && {
      id: 'numbers',
      element: <NumbersCard period={stats.period} totals={stats.totals} />,
    },
    yapper && { id: 'yapper', element: <YapperCard winner={yapper} people={people} /> },
    fastestReplier && {
      id: 'fastest-replier',
      element: <FastestReplierCard winner={fastestReplier} people={people} />,
    },
    ghost && {
      id: 'ghost',
      element: <GhostCard period={stats.period} winner={ghost} people={people} />,
    },
    peakDay && { id: 'peak-day', element: <PeakDayCard period={stats.period} peakDay={peakDay} /> },
    nightOwl && { id: 'night-owl', element: <NightOwlCard winner={nightOwl} people={people} /> },
    (topEmojis.length > 0 || topWords.length > 0) && {
      id: 'said-the-most',
      element: <TopFivesCard emojis={topEmojis} words={topWords} />,
    },
    personality && {
      id: 'personality',
      element: <PersonalityCard personality={personality} />,
    },
  ]
  return cards.filter((card): card is Card => Boolean(card))
}

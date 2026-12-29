import type { ReactNode } from 'react'
import { MIN_REPLIES } from '../stats/limits.ts'
import type { Period, PersonStats, Winner } from '../stats/types.ts'
import { formatCount, formatDuration, formatRange, plural } from './format.ts'
import { shorten } from './fit-text.ts'
import { BigText, Rows, StoryCard } from './story-card.tsx'

const RUNNERS_UP = 3

export interface PersonCardProps {
  winner: Winner
  people: PersonStats[]
}

function Tie({ winner: { tiedWith, tieBreak } }: { winner: Winner }) {
  const [first, ...others] = tiedWith
  if (first === undefined) return null
  const names = others.length === 0 ? shorten(first) : `${tiedWith.length} others`
  return (
    <p className="type-40 mt-24">
      Tied with {names}. Decided by: {tieBreak}.
    </p>
  )
}

interface LayoutProps extends PersonCardProps {
  title: string
  colours: string
  detail: string
  children?: ReactNode
}

function PersonCard({ title, colours, winner, detail, children }: Omit<LayoutProps, 'people'>) {
  return (
    <StoryCard title={title} colours={colours}>
      <div className="mt-90">
        <BigText>{winner.name}</BigText>
        <p className="type-64 mt-30 font-semibold">{detail}</p>
        <Tie winner={winner} />
      </div>
      <div className="mt-auto">{children}</div>
    </StoryCard>
  )
}

const find = (people: PersonStats[], winner: Winner) =>
  people.find((person) => person.name === winner.name)

const runnersUp = (people: PersonStats[], winner: Winner, value: (person: PersonStats) => string) =>
  people
    .filter((person) => person.name !== winner.name)
    .slice(0, RUNNERS_UP)
    .map((person) => ({ label: person.name, value: value(person) }))

export function YapperCard({ winner, people }: PersonCardProps) {
  const most = people[0]?.messages ?? 1
  return (
    <PersonCard
      title="The yapper"
      colours="bg-[#ff6b45] text-ink"
      winner={winner}
      detail={plural(find(people, winner)?.messages ?? 0, 'message')}
    >
      <ul className="type-44 flex flex-col gap-22">
        {people.slice(0, 5).map((person) => (
          <li key={person.name}>
            <div className="flex justify-between gap-40">
              <span className="min-w-0 truncate">{person.name}</span>
              <span className="font-bold tabular-nums">{formatCount(person.messages)}</span>
            </div>
            <div
              className="mt-8 h-28 min-w-4 bg-current"
              style={{ width: `${(person.messages / most) * 100}%` }}
            />
          </li>
        ))}
      </ul>
    </PersonCard>
  )
}

export function FastestReplierCard({ winner, people }: PersonCardProps) {
  const ranked = people
    .filter((person) => person.replies >= MIN_REPLIES)
    .toSorted((a, b) => (a.medianReplySeconds ?? 0) - (b.medianReplySeconds ?? 0))
  const time = (person: PersonStats | undefined) => formatDuration(person?.medianReplySeconds ?? 0)
  return (
    <PersonCard
      title="Fastest replier"
      colours="bg-[#1f4bd8] text-paper"
      winner={winner}
      detail={`Usually replies in ${time(find(people, winner))}`}
    >
      <Rows rows={runnersUp(ranked, winner, time)} />
    </PersonCard>
  )
}

/** The middle is left empty on purpose. */
export function GhostCard({ period, winner, people }: PersonCardProps & { period: Period }) {
  const silence = find(people, winner)?.longestSilence
  if (!silence) return null
  return (
    <PersonCard
      title="Ghost of the chat"
      colours="bg-[#ddd6f3] text-ink"
      winner={winner}
      detail={`Silent for ${plural(silence.days, 'day')}`}
    >
      <p className="type-52">{formatRange(silence.start, silence.end, period === 'all')}</p>
    </PersonCard>
  )
}

export function NightOwlCard({ winner, people }: PersonCardProps) {
  const awake = people
    .filter((person) => person.nightMessages > 0)
    .toSorted((a, b) => b.nightMessages - a.nightMessages)
  const messages = find(people, winner)?.nightMessages ?? 0
  return (
    <PersonCard
      title="Night owl"
      colours="bg-[#17153b] text-paper"
      winner={winner}
      detail={`${plural(messages, 'message')} between midnight and 4am`}
    >
      <Rows rows={runnersUp(awake, winner, (person) => formatCount(person.nightMessages))} />
    </PersonCard>
  )
}

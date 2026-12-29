import type { Count, Period, Personality, WrappedStats } from '../stats/types.ts'
import { formatCount, formatDay, formatHour, plural } from './format.ts'
import { shorten } from './fit-text.ts'
import { BigText, Rows, StoryCard } from './story-card.tsx'

export function NumbersCard({ period, totals }: Pick<WrappedStats, 'period' | 'totals'>) {
  const { image, audio } = totals.mediaByType
  const media = totals.mediaTypesKnown
    ? [
        { label: 'Photos', value: formatCount(image) },
        { label: 'Voice notes', value: formatCount(audio) },
      ]
    : [{ label: 'Photos and other media', value: formatCount(totals.media) }]
  return (
    <StoryCard
      title={period === 'all' ? 'All time in numbers' : `${period} in numbers`}
      colours="bg-[#ffc93c] text-ink"
    >
      <div className="mt-90">
        <BigText max={300}>{formatCount(totals.messages)}</BigText>
        <p className="type-64 mt-30 font-semibold">
          {totals.messages === 1 ? 'message' : 'messages'}
        </p>
      </div>
      <div className="mt-auto">
        <Rows
          rows={[
            { label: 'Words', value: formatCount(totals.words) },
            ...media,
            { label: 'Active days', value: formatCount(totals.activeDays) },
          ]}
        />
      </div>
    </StoryCard>
  )
}

interface PeakDayCardProps {
  period: Period
  peakDay: NonNullable<WrappedStats['peakDay']>
}

export function PeakDayCard({ period, peakDay }: PeakDayCardProps) {
  return (
    <StoryCard title="Peak day" colours="bg-[#0e6b4f] text-paper">
      <div className="mt-90">
        <BigText max={190}>{formatDay(peakDay.date, period === 'all')}</BigText>
        <p className="type-64 mt-30 font-semibold">{plural(peakDay.messages, 'message')}</p>
      </div>
      <p className="type-52 mt-auto">Busiest around {formatHour(peakDay.peakHour)}</p>
    </StoryCard>
  )
}

export function TopFivesCard({ emojis, words }: { emojis: Count[]; words: Count[] }) {
  return (
    <StoryCard title="Said the most" colours="bg-[#ff9ec4] text-ink">
      <div className="mt-90 flex gap-48">
        <ol className="flex w-280 flex-col gap-40 empty:hidden">
          {emojis.map(({ value, count }) => (
            <li key={value} className="flex h-190 flex-col justify-center">
              <span className="type-110 leading-tight">{value}</span>
              <span className="type-40">{formatCount(count)}</span>
            </li>
          ))}
        </ol>
        <ol className="flex min-w-0 flex-1 flex-col gap-40">
          {words.map(({ value, count }) => (
            <li key={value} className="flex h-190 flex-col justify-center">
              <span className="type-84 truncate leading-tight font-extrabold">
                {shorten(value)}
              </span>
              <span className="type-40">{formatCount(count)}</span>
            </li>
          ))}
        </ol>
      </div>
    </StoryCard>
  )
}

export function PersonalityCard({ personality }: { personality: Personality }) {
  return (
    <StoryCard title="Your chat is" colours="bg-[#7a1f3d] text-paper">
      <div className="mt-90">
        <BigText max={190}>{personality.label}</BigText>
      </div>
      <p className="type-64 mt-auto font-semibold">{personality.reason}</p>
    </StoryCard>
  )
}

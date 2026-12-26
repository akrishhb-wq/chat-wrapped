import type { ReactNode } from 'react'
import { fitFontSize, shorten } from './fit-text.ts'

/** The space between the side margins of a 1080 pixel wide card. */
const TEXT_WIDTH = 936

interface StoryCardProps {
  title: string
  /** Background and text colour classes. */
  colours: string
  children: ReactNode
}

/** The 9:16 frame. Instagram covers about 250 pixels at the top and bottom, so those stay clear. */
export function StoryCard({ title, colours, children }: StoryCardProps) {
  return (
    <article className="card-frame w-full overflow-hidden">
      <div
        className={`card-units relative flex h-full flex-col px-72 pt-250 pb-270 leading-tight ${colours}`}
      >
        <h2 className="type-52 font-semibold">{title}</h2>
        {children}
        <p className="type-32 absolute right-72 bottom-190">Chat Wrapped</p>
      </div>
    </article>
  )
}

interface BigTextProps {
  children: string
  /** The largest font size to use. Long words are set smaller so they fit. */
  max?: number
}

/** The one thing a card is about: a name, a number or a label. */
export function BigText({ children, max = 230 }: BigTextProps) {
  const text = shorten(children)
  const size = fitFontSize(text, TEXT_WIDTH, max)
  return (
    <p
      className="line-clamp-3 pb-10 leading-none font-extrabold wrap-anywhere font-stretch-expanded"
      style={{ fontSize: `calc(var(--spacing) * ${size})` }}
    >
      {text}
    </p>
  )
}

/** Names or labels on the left and their numbers on the right. */
export function Rows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="type-52">
      {rows.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-40 border-t-3 border-current py-22">
          <dt className="min-w-0 truncate">{label}</dt>
          <dd className="shrink-0 font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

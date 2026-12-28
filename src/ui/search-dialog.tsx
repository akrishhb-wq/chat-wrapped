import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { formatCount } from '../cards/format.ts'
import type { MediaType, Message } from '../parser/types.ts'
import type { Range } from '../search/match.ts'
import type { Hit, SearchResults } from '../search/search.ts'
import type { Search } from '../worker/use-wrapped.ts'

const PAGE = 30

// Message times are clock time stored as UTC, so they are shown as UTC.
const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'UTC' })

const MEDIA_NAMES: Record<MediaType, string> = {
  image: 'Photo',
  video: 'Video',
  audio: 'Voice note',
  sticker: 'Sticker',
  document: 'Document',
  gif: 'GIF',
  other: 'Media',
}

function toText({ kind, mediaType, text }: Message): string {
  if (kind === 'deleted') return 'Deleted message'
  return text || (mediaType ? MEDIA_NAMES[mediaType] : '')
}

function Highlighted({ text, ranges }: { text: string; ranges: Range[] }) {
  return (
    <>
      {ranges.map(([start, end], index) => (
        <span key={start}>
          {text.slice(ranges[index - 1]?.[1] ?? 0, start)}
          <mark className="bg-paper text-ink">{text.slice(start, end)}</mark>
        </span>
      ))}
      {text.slice(ranges.at(-1)?.[1] ?? 0)}
    </>
  )
}

function Nearby({ messages }: { messages: Message[] }) {
  return messages.map((message) => (
    <p key={message.id} className="line-clamp-2 text-sm text-paper/70">
      {message.author}: {toText(message)}
    </p>
  ))
}

function Result({ hit: { message, ranges, before, after } }: { hit: Hit }) {
  return (
    <li className="flex flex-col gap-1 border-t border-paper/35 py-4 wrap-anywhere">
      <time className="text-sm" dateTime={message.timestamp.toISOString().slice(0, 16)}>
        {dayFormat.format(message.timestamp)}, {timeFormat.format(message.timestamp)}
      </time>
      <Nearby messages={before} />
      <p className="whitespace-pre-wrap">
        <b>{message.author}:</b>{' '}
        {message.text ? <Highlighted text={message.text} ranges={ranges} /> : toText(message)}
      </p>
      <Nearby messages={after} />
    </li>
  )
}

interface SearchDialogProps {
  participants: string[]
  search: Search
  onClose: () => void
}

/** Covers the cards while open, so closing it goes back to the same card. */
export function SearchDialog({ participants, search, onClose }: SearchDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [query, setQuery] = useState({ text: '', author: '', from: '', to: '', limit: PAGE })
  const [results, setResults] = useState<SearchResults | null>(null)

  // Closing it before it leaves the page puts the focus back on the Search button.
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => {
    let current = true
    void search(query).then((found) => {
      if (current && found) setResults(found)
    })
    return () => {
      current = false
    }
  }, [query, search])

  const change = (part: Partial<typeof query>) => setQuery({ ...query, limit: PAGE, ...part })
  const asked = query.text.trim() !== '' || query.author || query.from || query.to
  // iPhones zoom in on any field with text smaller than 16 pixels, hence text-base.
  const field = 'min-h-11 w-full min-w-0 border-2 border-paper bg-ink px-2 text-base scheme-dark'

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      className="h-svh max-h-none w-full max-w-none overflow-y-auto bg-ink text-paper"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 py-3">
        <div className="flex gap-3">
          <input
            type="search"
            aria-label="Search your chat"
            placeholder="Search your chat"
            autoComplete="off"
            className={field}
            value={query.text}
            onChange={({ target }) => change({ text: target.value })}
          />
          <button type="button" className="min-h-11 underline" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <select
            aria-label="Person"
            className={`${field} col-span-2`}
            value={query.author}
            onChange={({ target }) => change({ author: target.value })}
          >
            <option value="">Everyone</option>
            {participants.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <label htmlFor={`${id}-from`} className="text-sm">
            From
            <input
              id={`${id}-from`}
              type="date"
              className={field}
              value={query.from}
              onChange={({ target }) => change({ from: target.value })}
            />
          </label>
          <label htmlFor={`${id}-to`} className="text-sm">
            To
            <input
              id={`${id}-to`}
              type="date"
              className={field}
              value={query.to}
              onChange={({ target }) => change({ to: target.value })}
            />
          </label>
        </div>
        <p role="status" className="min-h-6 text-sm">
          {asked &&
            results &&
            (results.total === 0 ? 'Nothing found' : `${formatCount(results.total)} found`)}
        </p>
        {asked && results && (
          <ol>
            {results.hits.map((hit) => (
              <Result key={hit.message.id} hit={hit} />
            ))}
          </ol>
        )}
        {asked && results && results.total > results.hits.length && (
          <button
            type="button"
            className="min-h-11 border-2 border-paper font-semibold"
            onClick={() => change({ limit: query.limit + PAGE })}
          >
            Show more
          </button>
        )}
      </div>
    </dialog>
  )
}

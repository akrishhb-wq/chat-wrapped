export type MessageKind = 'text' | 'media' | 'deleted' | 'system'
export type MediaType = 'image' | 'video' | 'audio' | 'sticker' | 'document' | 'gif' | 'other'
export type DateOrder = 'DMY' | 'MDY' | 'YMD'

export interface Message {
  id: number
  /**
   * The clock time shown in the export, stored as UTC. Exports carry no time
   * zone, so read this with getUTCHours() and friends, never getHours().
   */
  timestamp: Date
  author: string | null
  text: string
  kind: MessageKind
  mediaType?: MediaType
}

export interface ParsedChat {
  messages: Message[]
  participants: string[]
  format: 'ios' | 'android'
  dateOrder: DateOrder
  /** Safe to show or log: warnings never contain chat content. */
  warnings: string[]
}

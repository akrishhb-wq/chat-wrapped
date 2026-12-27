import { describe, expect, it } from 'vitest'
import { checkFile } from '../src/ui/check-file.ts'

describe('checkFile', () => {
  it.each(['text/plain', 'application/zip', 'application/octet-stream', ''])(
    'lets "%s" through',
    (type) => expect(checkFile({ size: 10, type })).toBeNull(),
  )

  it.each(['image/jpeg', 'video/mp4', 'audio/ogg', 'application/pdf'])('turns away %s', (type) =>
    expect(checkFile({ size: 10, type })).toContain('not a chat export'),
  )

  it('explains an empty file', () => {
    expect(checkFile({ size: 0, type: 'text/plain' })).toBe('This file is empty.')
  })
})

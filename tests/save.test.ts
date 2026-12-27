import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canShareImages, shareImage, zipImages } from '../src/export/save.ts'

const image = new File(['one'], 'a.png', { type: 'image/png' })
const failWith = (name: string) => ({ share: () => Promise.reject(new DOMException('', name)) })

afterEach(() => vi.unstubAllGlobals())

describe('zipImages', () => {
  it('numbers the images and keeps their contents', async () => {
    const zip = await JSZip.loadAsync(
      await (await zipImages([image, new File(['two'], 'b.png')])).arrayBuffer(),
    )
    expect(Object.keys(zip.files)).toEqual(['1-a.png', '2-b.png'])
    expect(await zip.file('2-b.png')?.async('string')).toBe('two')
  })
})

describe('sharing', () => {
  it('is only offered when the browser can share images', () => {
    vi.stubGlobal('navigator', {})
    expect(canShareImages()).toBe(false)
    vi.stubGlobal('navigator', { canShare: () => true })
    expect(canShareImages()).toBe(true)
  })

  it('asks for another tap when the first one has expired', async () => {
    vi.stubGlobal('navigator', failWith('NotAllowedError'))
    expect(await shareImage(image)).toBe('tap-again')
  })

  it('ignores a closed share sheet but not other failures', async () => {
    vi.stubGlobal('navigator', failWith('AbortError'))
    expect(await shareImage(image)).toBe('done')
    vi.stubGlobal('navigator', failWith('DataError'))
    await expect(shareImage(image)).rejects.toThrow()
  })
})

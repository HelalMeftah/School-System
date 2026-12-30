// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseCookies } from './auth'

describe('parseCookies', () => {
  it('decodes valid cookie values', () => {
    expect(parseCookies('madar_session=abc%2Fdef; theme=dark')).toEqual({
      madar_session: 'abc/def',
      theme: 'dark',
    })
  })

  it('preserves malformed encoded values without throwing', () => {
    expect(parseCookies('madar_session=%E0%A4%A')).toEqual({
      madar_session: '%E0%A4%A',
    })
  })

  it('returns an empty object when no cookie header is present', () => {
    expect(parseCookies(undefined)).toEqual({})
  })
})

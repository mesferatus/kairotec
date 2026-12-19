import { describe, it, expect } from 'vitest'
import { linkReuniao, nomeReuniao } from './outlook'

describe('link da reunião', () => {
  it('usa o link do Outlook', () => { expect(linkReuniao({ link: 'https://teams.microsoft.com/l/x' })).toBe('https://teams.microsoft.com/l/x') })
  it('acha o link do Teams no local', () => {
    const u = linkReuniao({ location: 'Sala 2 / https://teams.microsoft.com/l/meetup-join/19%3a abc' })
    expect(u).toBe('https://teams.microsoft.com/l/meetup-join/19%3a')
    expect(nomeReuniao(u!)).toBe('Teams')
  })
  it('sem link, nada', () => { expect(linkReuniao({ location: 'Sala 3' })).toBeUndefined() })
})

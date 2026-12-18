import { describe, it, expect } from 'vitest'
import { parseCsv } from '../lib/csv'

describe('csv', () => {
  it('CSV com aspas e vírgulas', () => { expect(parseCsv('a,"b, c","d ""e"""\n1,2,3')).toEqual([['a', 'b, c', 'd "e"'], ['1', '2', '3']]) })
})

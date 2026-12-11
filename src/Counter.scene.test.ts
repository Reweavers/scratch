import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'

import { describe, it } from '@effect/vitest'

import { Counter } from './Counter'

const increment = HtmlLocator.role('button', { name: '+' })
const decrement = HtmlLocator.role('button', { name: '-' })
const decrementByTen = HtmlLocator.role('button', { name: '-10' })
const double = HtmlLocator.role('button', { name: '×2' })
const reset = HtmlLocator.role('button', { name: 'Reset' })
const count = (value: string) => Locator.text(value, { exact: true })

describe('Counter', () => {
  it.effect('renders the initial count and five buttons', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.expect(count('0'))
        .toExist()
        .expect(increment)
        .toExist()
        .expect(decrement)
        .toExist()
        .expect(decrementByTen)
        .toExist()
        .expect(reset)
        .toExist()
        .expect(double)
        .toExist()
    }),
  )

  it.effect('clicking + increments the displayed count', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.click(increment)
        .expect(count('1'))
        .toExist()
        .click(increment)
        .expect(count('2'))
        .toExist()
    }),
  )

  it.effect('clicking - decrements the displayed count', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.given({ count: 3 }).click(decrement).expect(count('2')).toExist()
    }),
  )

  it.effect('clicking - at zero leaves the count at zero', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.click(decrement).expect(count('0')).toExist()
    }),
  )

  it.effect('clicking -10 takes ten off the displayed count', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.given({ count: 23 })
        .click(decrementByTen)
        .expect(count('13'))
        .toExist()
        .click(decrementByTen)
        .expect(count('3'))
        .toExist()
        .click(decrementByTen)
        .expect(count('0'))
        .toExist()
    }),
  )

  it.effect('clicking ×2 doubles the displayed count', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.given({ count: 3 })
        .click(double)
        .expect(count('6'))
        .toExist()
        .click(double)
        .expect(count('12'))
        .toExist()
    }),
  )

  it.effect('Reset returns the count to zero', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Counter, {})
      s.given({ count: 42 }).click(reset).expect(count('0')).toExist()
    }),
  )
})

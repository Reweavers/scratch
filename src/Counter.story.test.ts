import { Effect } from 'effect'
import { Head } from 'effect/ui'
import { Story } from 'effect/ui/testing'

import { assert, describe, it } from '@effect/vitest'

import { Counter, CounterMessage } from './Counter'

describe('Counter', () => {
  it.effect('ClickedIncrement adds one to the count', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.send(CounterMessage.ClickedIncrement())
      assert.strictEqual(s.model.count, 1)
    }),
  )

  it.effect('ClickedDecrement subtracts one from the count', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: 5 }).send(CounterMessage.ClickedDecrement())
      assert.strictEqual(s.model.count, 4)
    }),
  )

  it.effect('ClickedDecrement at zero leaves the count at zero', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.send(CounterMessage.ClickedDecrement())
      assert.strictEqual(s.model.count, 0)
    }),
  )

  it.effect('ClickedDecrementByTen subtracts ten from the count', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: 25 }).send(CounterMessage.ClickedDecrementByTen())
      assert.strictEqual(s.model.count, 15)
    }),
  )

  it.effect('ClickedDecrementByTen below ten stops the count at zero', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: 7 }).send(CounterMessage.ClickedDecrementByTen())
      assert.strictEqual(s.model.count, 0)
    }),
  )

  it.effect('ClickedReset sets the count back to zero', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: 99 }).send(CounterMessage.ClickedReset())
      assert.strictEqual(s.model.count, 0)
    }),
  )

  it.effect('ClickedDouble doubles the count', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: 21 }).send(CounterMessage.ClickedDouble())
      assert.strictEqual(s.model.count, 42)
    }),
  )

  it.effect('ClickedDouble keeps a negative count negative', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.given({ count: -3 }).send(CounterMessage.ClickedDouble())
      assert.strictEqual(s.model.count, -6)
    }),
  )

  it.effect('successive Messages accumulate as expected', () =>
    Effect.gen(function* () {
      const s = yield* Story.make(Counter, {})
      s.send(CounterMessage.ClickedIncrement())
        .send(CounterMessage.ClickedIncrement())
        .send(CounterMessage.ClickedIncrement())
        .send(CounterMessage.ClickedDecrement())
      assert.strictEqual(s.model.count, 2)
      s.send(CounterMessage.ClickedReset())
      assert.strictEqual(s.model.count, 0)
    }),
  )

  it('titles the page with the count', () => {
    assert.deepStrictEqual(Story.head(Counter, { count: 3 }), [
      Head.title('Counter: 3'),
    ])
  })
})

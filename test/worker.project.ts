import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import * as HttpIncomingMessage from 'effect/http/HttpIncomingMessage'
import { expect } from 'vitest'

import type { WorkerTestContext } from './worker.test'

// NOTE: This project's own Worker tests. test/worker.test.ts, which the studio
// owns, deploys the stack, waits for it to serve, runs the studio's tests and
// then calls this. It is the one place for Worker tests: the Worker gate fails
// on any other test file under test/. Split them into modules and call each
// from here. With none, keep a function that registers no test.

const Visits = Schema.Struct({ visits: Schema.Number })

export default function workerTests({
  test,
  appUrl,
  getOk,
}: WorkerTestContext): void {
  // Every GET of /api/visits writes the one key, and KV takes about one
  // write a second to a key, so the tests make no more than these two.
  const getVisits = Effect.fn('getVisits')(function* (url: string) {
    const response = yield* getOk(`${url}/api/visits`)
    const body = yield* HttpIncomingMessage.schemaBodyJson(Visits)(response)
    return { response, visits: body.visits }
  })

  test(
    'counts each visit, in an answer that is never cached',
    Effect.gen(function* () {
      const url = yield* appUrl

      const first = yield* getVisits(url)
      const second = yield* getVisits(url)

      // A preview stage keeps its count from earlier pushes, so the count is
      // compared with the one before it rather than with 1.
      expect(second.visits).toBe(first.visits + 1)
      expect(second.response.status).toBe(200)
      expect(second.response.headers['cache-control']).toBe('no-store')
    }),
  )

  test(
    'serves the app page',
    Effect.gen(function* () {
      const url = yield* appUrl

      const response = yield* getOk(url)

      // The element src/main.ts mounts the app on.
      expect(yield* response.text).toContain('<div id="root">')
    }),
  )
}

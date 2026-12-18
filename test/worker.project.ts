import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import * as HttpClient from 'effect/http/HttpClient'
import * as HttpIncomingMessage from 'effect/http/HttpIncomingMessage'
import { expect } from 'vitest'

import type { WorkerTestContext } from './worker.test'

// NOTE: This project's own Worker tests. test/worker.test.ts, which the studio
// owns, deploys the stack, waits for it to serve, runs the studio's tests and
// then calls this. It is the one place for Worker tests: the Worker gate fails
// on any other test file under test/. Split them into modules and call each
// from here. With none, keep a function that registers no test.

const Visits = Schema.Struct({ visits: Schema.Number })

const Greeting = Schema.Struct({ greeting: Schema.String })

export default function workerTests({
  test,
  appUrl,
  getOk,
}: WorkerTestContext): void {
  const getVisits = Effect.fn('getVisits')(function* (url: string) {
    const response = yield* getOk(`${url}/api/visits`)
    return yield* HttpIncomingMessage.schemaBodyJson(Visits)(response)
  })

  test(
    'counts each visit',
    Effect.gen(function* () {
      const url = yield* appUrl

      const first = yield* getVisits(url)
      const second = yield* getVisits(url)

      // A preview stage keeps its count from earlier pushes, so the count is
      // compared with the one before it rather than with 1.
      expect(second.visits).toBe(first.visits + 1)
    }),
  )

  test(
    'greets the name it is given',
    Effect.gen(function* () {
      const url = yield* appUrl

      const response = yield* getOk(`${url}/api/greet?name=Ada`)
      const body = yield* HttpIncomingMessage.schemaBodyJson(Greeting)(response)

      expect(body).toEqual({ greeting: 'Hello, Ada!' })
    }),
  )

  test(
    "keeps one greeting's name out of the next response",
    Effect.gen(function* () {
      const url = yield* appUrl

      yield* getOk(`${url}/api/greet?name=Ada`)
      const response = yield* getOk(`${url}/api/greet?name=Grace`)
      const body = yield* HttpIncomingMessage.schemaBodyJson(Greeting)(response)

      expect(body).toEqual({ greeting: 'Hello, Grace!' })
      expect(response.headers['x-previous-greeting']).toBeUndefined()
      expect(JSON.stringify(response.headers)).not.toContain('Ada')
    }),
  )

  test(
    'answers 400 to a greeting with no name',
    Effect.gen(function* () {
      const url = yield* appUrl

      const missing = yield* HttpClient.get(`${url}/api/greet`)
      const empty = yield* HttpClient.get(`${url}/api/greet?name=`)

      expect(missing.status).toBe(400)
      expect(empty.status).toBe(400)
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

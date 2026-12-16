import * as Effect from 'effect/Effect'
import * as Schedule from 'effect/Schedule'
import * as Schema from 'effect/Schema'
import * as HttpClient from 'effect/http/HttpClient'
import * as HttpClientRequest from 'effect/http/HttpClientRequest'
import * as HttpIncomingMessage from 'effect/http/HttpIncomingMessage'
import { expect } from 'vitest'

import type { WorkerTestContext } from './worker.test'

// NOTE: This project's own Worker tests. test/worker.test.ts, which the studio
// owns, deploys the stack, waits for it to serve, runs the studio's tests and
// then calls this. It is the one place for Worker tests: the Worker gate fails
// on any other test file under test/. Split them into modules and call each
// from here. With none, keep a function that registers no test.

const Visits = Schema.Struct({ visits: Schema.Number })

const Echo = Schema.Struct({ echo: Schema.String })

// A POST to the echo route, answered with any status. A 404 never reached the
// Worker, as test/worker.test.ts explains, so it is asked again for a few
// seconds.
const postEcho = (url: string, body: string) =>
  HttpClient.execute(
    HttpClientRequest.post(`${url}/api/echo`).pipe(
      HttpClientRequest.bodyText(body, 'application/json'),
    ),
  ).pipe(
    Effect.repeat({
      until: response => response.status !== 404,
      schedule: Schedule.spaced('2 seconds'),
      times: 5,
    }),
  )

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
    'echoes the message it is sent',
    Effect.gen(function* () {
      const url = yield* appUrl

      const response = yield* postEcho(
        url,
        JSON.stringify({ message: 'hello, echo' }),
      )

      expect(response.status).toBe(200)
      expect(yield* HttpIncomingMessage.schemaBodyJson(Echo)(response)).toEqual(
        { echo: 'hello, echo' },
      )
    }),
  )

  for (const [name, body] of [
    ['a body that is not JSON', 'not json'],
    ['a body with no message', '{}'],
    ['a message that is not a string', '{"message":42}'],
    ['a JSON body that is not an object', '"hello"'],
  ] as const) {
    test(
      `refuses ${name} with a 400`,
      Effect.gen(function* () {
        const url = yield* appUrl

        const response = yield* postEcho(url, body)

        expect(response.status).toBe(400)
      }),
    )
  }

  test(
    'refuses a body over the size limit with a 413',
    Effect.gen(function* () {
      const url = yield* appUrl

      const response = yield* postEcho(
        url,
        JSON.stringify({ message: 'x'.repeat(64 * 1024) }),
      )

      expect(response.status).toBe(413)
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

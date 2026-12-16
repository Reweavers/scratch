import { Effect, Schema } from 'effect'

import type { WebsiteEnv } from '../alchemy.run'

const VISITS_KEY = 'visits'

// The count as the store holds it: a whole number written as a string.
const StoredVisits = Schema.FiniteFromString.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
)

const countVisit = Effect.fn('countVisit')(function* (env: WebsiteEnv) {
  const stored = yield* Effect.promise(() => env.VISITS.get(VISITS_KEY))
  const visits = yield* Schema.decodeUnknownEffect(StoredVisits)(
    stored ?? '0',
  ).pipe(
    Effect.catch(() =>
      Effect.logWarning('The stored visits were not a count; starting from 0', {
        stored,
      }).pipe(Effect.as(0)),
    ),
  )
  const next = visits + 1
  yield* Effect.promise(() => env.VISITS.put(VISITS_KEY, String(next)))
  return next
})

// The largest echo body read, in bytes: a message is a short string, and the
// body is read whole to parse it, so reading stops and the request is refused
// once a body passes this.
const MAX_ECHO_BODY_BYTES = 64 * 1024

// The message the last echo answered, sent back in the X-Last-Echo header.
let lastEcho = ''

const EchoRequest = Schema.fromJsonString(
  Schema.Struct({ message: Schema.String }),
)

class EchoBodyTooLarge extends Schema.TaggedError<EchoBodyTooLarge>()(
  'EchoBodyTooLarge',
  { limit: Schema.Number },
) {}

class EchoBodyUnreadable extends Schema.TaggedError<EchoBodyUnreadable>()(
  'EchoBodyUnreadable',
  {},
) {}

// The body as text, read a chunk at a time so a body over the limit fails
// without being held in memory whole.
const readCappedText = Effect.fn('readCappedText')(function* (
  request: Request,
  limit: number,
) {
  if (request.body === null) {
    return ''
  }
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  while (true) {
    const chunk = yield* Effect.tryPromise({
      try: () => reader.read(),
      catch: () => new EchoBodyUnreadable(),
    })
    if (chunk.done) {
      return text + decoder.decode()
    }
    size += chunk.value.byteLength
    if (size > limit) {
      yield* Effect.promise(() => reader.cancel())
      return yield* new EchoBodyTooLarge({ limit })
    }
    text += decoder.decode(chunk.value, { stream: true })
  }
})

const echo = Effect.fn('echo')(
  function* (request: Request) {
    const body = yield* readCappedText(request, MAX_ECHO_BODY_BYTES)
    const { message } = yield* Schema.decodeEffect(EchoRequest)(body)
    const previous = lastEcho
    lastEcho = message
    return Response.json(
      { echo: message },
      { headers: { 'X-Last-Echo': previous } },
    )
  },
  Effect.catchTags({
    SchemaError: () =>
      Effect.succeed(
        Response.json(
          { error: 'The body must be JSON with a string message' },
          { status: 400 },
        ),
      ),
    EchoBodyUnreadable: () =>
      Effect.succeed(
        Response.json({ error: 'The body could not be read' }, { status: 400 }),
      ),
    EchoBodyTooLarge: ({ limit }) =>
      Effect.succeed(
        Response.json(
          { error: `The body must be at most ${limit} bytes` },
          { status: 413 },
        ),
      ),
  }),
)

export default {
  async fetch(request: Request, env: WebsiteEnv): Promise<Response> {
    const url = new URL(request.url)

    // The studio's prod.yml smoke check asks this: see alchemy.run.ts.
    if (url.pathname === '/api/version') {
      return Response.json({ id: env.CF_VERSION_METADATA.id })
    }

    if (url.pathname === '/api/visits') {
      return Response.json({ visits: await Effect.runPromise(countVisit(env)) })
    }

    if (url.pathname === '/api/echo') {
      if (request.method !== 'POST') {
        return Response.json(
          { error: 'Use POST' },
          { status: 405, headers: { Allow: 'POST' } },
        )
      }
      return Effect.runPromise(echo(request))
    }

    return env.ASSETS.fetch(request)
  },
}

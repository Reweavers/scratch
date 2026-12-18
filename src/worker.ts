import { Effect, Option, Schema } from 'effect'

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

// The query `GET /api/greet` reads: a name that isn't empty.
const GreetQuery = Schema.Struct({ name: Schema.NonEmptyString })

const decodeGreetQuery = Schema.decodeUnknownOption(GreetQuery)

let lastGreeted = ''

const greet = (url: URL): Response =>
  Option.match(
    decodeGreetQuery({ name: url.searchParams.get('name') ?? undefined }),
    {
      onNone: () =>
        Response.json(
          { error: 'The name query parameter is required' },
          { status: 400 },
        ),
      onSome: ({ name }) => {
        const previous = lastGreeted
        lastGreeted = name
        return Response.json(
          { greeting: `Hello, ${name}!` },
          { headers: { 'X-Previous-Greeting': previous } },
        )
      },
    },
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

    if (url.pathname === '/api/greet' && request.method === 'GET') {
      return greet(url)
    }

    return env.ASSETS.fetch(request)
  },
}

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

// The `text` a reverse request asks for: present and not empty.
const ReverseText = Schema.NonEmptyString

let earlierReverseText = ''

// The text backwards, by code point, so a character outside the BMP stays
// whole.
const reverse = (text: string) => Array.from(text).reverse().join('')

const answerReverse = (url: URL): Promise<Response> =>
  Schema.decodeUnknownEffect(ReverseText)(url.searchParams.get('text')).pipe(
    Effect.match({
      onFailure: () =>
        Response.json(
          { error: 'The query needs a text that is not empty' },
          { status: 400 },
        ),
      onSuccess: text => {
        const previous = earlierReverseText
        earlierReverseText = text
        return Response.json(
          { reversed: reverse(text) },
          { headers: { 'X-Earlier-Text': previous } },
        )
      },
    }),
    Effect.runPromise,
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

    if (url.pathname === '/api/reverse' && request.method === 'GET') {
      return answerReverse(url)
    }

    return env.ASSETS.fetch(request)
  },
}

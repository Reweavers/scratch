// @vitest-environment node
import { Effect, Schema } from 'effect'

import { expect, it } from '@effect/vitest'

import type { WebsiteEnv } from '../alchemy.run'
import worker from './worker'

// NOTE: The Worker tests call a deployed Worker, whose store can't be made to
// fail, so the answer to a failing store is tested here instead.
const reject = () => Promise.reject(new Error('The store is down'))

const failingStoreEnv: WebsiteEnv = {
  VISITS: {
    get: reject,
    getWithMetadata: reject,
    list: reject,
    put: reject,
    delete: reject,
  },
  CF_VERSION_METADATA: { id: 'test', tag: '', timestamp: '' },
  STUDIO_COMMIT: 'test',
  ASSETS: {
    fetch: reject,
    connect: () => {
      throw new Error('The assets are not used')
    },
  },
}

const Unavailable = Schema.Struct({ error: Schema.String })

it.effect('answers a failing store with a 503 that is never cached', () =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise(() =>
      worker.fetch(
        new Request('https://example.com/api/visits'),
        failingStoreEnv,
      ),
    )

    expect(response.status).toBe(503)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = yield* Effect.tryPromise(() => response.json()).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Unavailable)),
    )
    expect(body).toEqual({ error: 'The visit count is unavailable' })
  }),
)

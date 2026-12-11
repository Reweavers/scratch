import { Schema } from 'effect'
import { Head, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'

export const CounterModel = Schema.Struct({ count: Schema.Number })
export type CounterModel = typeof CounterModel.Type

export const CounterMessage = UiSchema.TaggedEnum({
  ClickedDecrement: {},
  ClickedDecrementByTen: {},
  ClickedDouble: {},
  ClickedIncrement: {},
  ClickedReset: {},
})
export type CounterMessage = typeof CounterMessage.Type

export const Counter = Html.component({
  name: 'Counter',
  model: CounterModel,
  message: CounterMessage,
}).make({
  init: () => ({ count: 0 }),
  update: {
    ClickedDecrement: $ => $.evolve({ count: count => Math.max(0, count - 1) }),
    ClickedDecrementByTen: $ =>
      $.evolve({ count: count => Math.max(0, count - 10) }),
    ClickedDouble: $ => $.evolve({ count: count => count * 2 }),
    ClickedIncrement: $ => $.evolve({ count: count => count + 1 }),
    ClickedReset: $ => $.evolve({ count: 0 }),
  },
  head: ({ model }) => [Head.title(`Counter: ${model.count}`)],
  view: (h, model) =>
    h.div
      .class(
        'min-h-screen bg-white flex flex-col items-center justify-center gap-6 p-6',
      )
      .children(
        h.p
          .class('text-6xl font-bold text-gray-800')
          .children(String(model.count)),
        h.div
          .class('flex flex-wrap justify-center gap-4')
          .children(
            CounterButton(h)
              .on('click', CounterMessage.ClickedDecrementByTen())
              .children('-10'),
            CounterButton(h)
              .on('click', CounterMessage.ClickedDecrement())
              .children('-'),
            CounterButton(h)
              .on('click', CounterMessage.ClickedReset())
              .children('Reset'),
            CounterButton(h)
              .on('click', CounterMessage.ClickedIncrement())
              .children('+'),
            CounterButton(h)
              .on('click', CounterMessage.ClickedDouble())
              .children('×2'),
          ),
      ),
})

const CounterButton = <M>(h: Html.H<M>) =>
  h.button
    .attr('type', 'button')
    .class('bg-black text-white hover:bg-gray-700 px-4 py-2 transition')

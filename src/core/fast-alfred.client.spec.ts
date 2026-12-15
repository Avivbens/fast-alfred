import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineAlfredUi } from '../ui/alfred-ui.helpers'
import { FastAlfred } from './fast-alfred.client'

const processMonitor = defineAlfredUi({
    window: {
        root: {
            type: 'view',
            components: [
                { id: 'status', type: 'label' },
                { id: 'processes', type: 'dataview', cell: { root: { id: 'name', type: 'label' } }, data: {} },
            ],
        },
    },
})

describe('FastAlfred', () => {
    describe('router', () => {
        it('should refuse a second router, since both would share one session variable', () => {
            /**
             * Skips the constructor, which writes the client's cache to disk
             */
            const alfredClient: FastAlfred = Object.create(FastAlfred.prototype)
            const routes = { checkouts: { schema: z.object({ repo: z.string() }) } }

            alfredClient.router(routes)

            expect(() => alfredClient.router(routes)).toThrow(
                'alfredClient.router() can only be called once per script',
            )
        })
    })

    describe('uiOutput', () => {
        it('should print the actions, checked at compile time against the UI passed first', () => {
            const alfredClient: FastAlfred = Object.create(FastAlfred.prototype)
            const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
            const actions = { update: { ids: { processes: { data: { src: [{ uid: '1', 'name.text': 'Safari' }] } } } } }

            alfredClient.uiOutput(processMonitor, actions)
            // @ts-expect-error - no component has the id `stauts`
            alfredClient.uiOutput(processMonitor, { update: { ids: { stauts: { text: '' } } } })
            // @ts-expect-error - a label has `colour`, not `color`
            alfredClient.uiOutput(processMonitor, { update: { ids: { status: { color: 'red' } } } })
            alfredClient.uiOutput(processMonitor, {
                // @ts-expect-error - the dataview's cell has no `nam` component, so its rows have no `nam.text`
                update: { ids: { processes: { data: { src: [{ 'nam.text': '' }] } } } },
            })

            expect(log).toHaveBeenNthCalledWith(1, JSON.stringify(actions))
            log.mockRestore()
        })
    })
})

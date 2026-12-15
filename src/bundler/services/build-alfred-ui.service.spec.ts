import { describe, expect, it } from 'vitest'
import type { AlfredUiComponent } from '@models/alfred-ui.model'
import { defineAlfredUi, runScript } from '../../ui/alfred-ui.helpers'
import { findAlfredUiIssues } from './build-alfred-ui.service'

function withComponents(...components: AlfredUiComponent[]) {
    return defineAlfredUi({
        window: {
            root: {
                type: 'view',
                components: [
                    {
                        id: 'search',
                        type: 'textfield',
                        events: [
                            { triggers: 'changed', action: { type: 'function', src: 'processes', args: 'filterdata' } },
                        ],
                    },
                    {
                        id: 'processes',
                        type: 'dataview',
                        cell: { root: { id: 'name', type: 'label' } },
                        data: { filter: { args: ['name.text'], match: '{value:search.text}' } },
                    },
                    ...components,
                ],
            },
        },
    })
}

describe('findAlfredUiIssues', () => {
    it('should pass a UI whose ids and scripts all resolve', () => {
        const ui = withComponents({
            type: 'button',
            events: [{ action: { type: 'script', ...runScript('ui-kill', '{value:processes.selected.name.text}') } }],
        })

        expect(findAlfredUiIssues(ui, ['ui-kill'])).toEqual([])
    })

    it('should report ids that placeholders, functions and updates name but no component has', () => {
        const ui = withComponents({
            type: 'button',
            events: [
                {
                    action: [
                        { type: 'json', variables: { pid: '{value:procesess.selected.uid}' }, src: {} },
                        { type: 'function', src: 'serach', args: 'selectall' },
                        { type: 'json', src: { update: { ids: { stauts: { text: '' } } } } },
                    ],
                },
            ],
        })

        expect(findAlfredUiIssues(ui, [])).toEqual([
            'no component has the id "procesess"',
            'no component has the id "serach"',
            'no component has the id "stauts"',
        ])
    })

    it('should not count dataview cell ids as components, since they name row fields', () => {
        const ui = withComponents({ type: 'label', text: '{value:name.text}' })

        expect(findAlfredUiIssues(ui, [])).toEqual(['no component has the id "name"'])
    })

    it('should report an id used twice', () => {
        const ui = withComponents({ id: 'search', type: 'label' })

        expect(findAlfredUiIssues(ui, [])).toEqual(['id "search" is used more than once'])
    })

    it('should report a script the build did not produce', () => {
        const ui = withComponents({ type: 'button', events: [{ action: { type: 'script', ...runScript('ui-kil') } }] })

        expect(findAlfredUiIssues(ui, ['ui-kill'])).toEqual(["runScript('ui-kil') names no production script"])
    })
})

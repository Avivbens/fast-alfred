import { spawnSync } from 'node:child_process'
import {
    chmodSync,
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import type { AlfredUiComponent } from '@models/alfred-ui.model'
import { ALFRED_UI_SCRIPT_LAUNCHER } from '@models/alfred-ui.model'
import { ARGS_STDIN_VARIABLE } from '../../core/client.config'
import { defineAlfredUi, runScript } from '../../ui/alfred-ui.helpers'
import { BUNDLER_DEFAULTS } from '../constants/bundler-options-defaults.config'
import { buildAlfredUis, findAlfredUiIssues } from './build-alfred-ui.service'

/**
 * Prints where the script runs and the arguments it got, so the spec pins what the launcher hands on
 */
const ECHO_SCRIPT = `
const { readFileSync } = require('node:fs')
const stdin = process.env.${ARGS_STDIN_VARIABLE} === '1' ? readFileSync(0, 'utf8') : ''
process.stdout.write(JSON.stringify({ cwd: process.cwd(), args: stdin.split('\\0').slice(0, -1) }))
`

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

    it('should read the script name from `args` written as a single string', () => {
        const ui = withComponents({
            type: 'button',
            events: [{ action: { type: 'script', src: ALFRED_UI_SCRIPT_LAUNCHER, args: 'ui-kill' } }],
        })

        expect(findAlfredUiIssues(ui, ['ui-kill'])).toEqual([])
    })

    it('should report a script the build did not produce', () => {
        const ui = withComponents({ type: 'button', events: [{ action: { type: 'script', ...runScript('ui-kil') } }] })

        expect(findAlfredUiIssues(ui, ['ui-kill'])).toEqual(["runScript('ui-kil') names no production script"])
    })
})

describe('buildAlfredUis', () => {
    const workflowDir = realpathSync(mkdtempSync(join(tmpdir(), 'fast-alfred-ui-workflow-')))
    const targetDir = join(workflowDir, 'esbuild')
    const assetsDir = join(targetDir, 'assets')

    afterAll(() => {
        rmSync(workflowDir, { recursive: true, force: true })
    })

    it('should write the UI with a launcher that runs the built script from the workflow root', async () => {
        const ui = defineAlfredUi({ window: { root: { type: 'view' } }, pulse: runScript('ui-echo') })
        const uiFile = join(workflowDir, 'echo.ui.ts')
        const runNode = join(assetsDir, 'run-node.sh')
        mkdirSync(assetsDir, { recursive: true })
        copyFileSync(resolve(__dirname, '../assets/run-node.sh'), runNode)
        chmodSync(runNode, 0o755)
        writeFileSync(join(targetDir, 'ui-echo.js'), ECHO_SCRIPT)
        writeFileSync(uiFile, `export default ${JSON.stringify(ui)}`)

        await buildAlfredUis({ ...BUNDLER_DEFAULTS, alfredUis: [uiFile], targetDir, assetsDir })
        const uiDir = join(targetDir, 'echo.alfredui')
        const { stdout } = spawnSync(join(uiDir, 'run-script'), ['ui-echo', 'a b', ''], {
            cwd: uiDir,
            encoding: 'utf8',
        })

        expect(JSON.parse(readFileSync(join(uiDir, 'ui.json'), 'utf8'))).toEqual(ui)
        expect(JSON.parse(stdout)).toEqual({ cwd: workflowDir, args: ['a b', ''] })
    })
})

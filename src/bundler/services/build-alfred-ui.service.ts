import * as esbuild from 'esbuild'
import { glob } from 'glob'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, parse, relative } from 'node:path'
import { DEFAULT_TAB_SIZE } from '@common/constants'
import type { AlfredUi, AlfredUiComponent } from '@models/alfred-ui.model'
import { ALFRED_UI_SCRIPT_LAUNCHER } from '@models/alfred-ui.model'
import { ESM_HELPERS } from '../constants/bundler-options-defaults.config'
import type { BundlerOptions } from '../models'

const VALUE_PLACEHOLDER = /\{value:([^.}]+)/g

interface LoadedAlfredUi {
    file: string
    name: string
    ui: AlfredUi
}

function toComponentIds(component: AlfredUiComponent): string[] {
    const ownId = component.id ? [component.id] : []
    const children = component.type === 'view' ? (component.components ?? []) : []

    return [...ownId, ...children.flatMap(toComponentIds)]
}

function toNodes(value: unknown): Record<string, unknown>[] {
    if (Array.isArray(value)) {
        return value.flatMap(toNodes)
    }

    if (!value || typeof value !== 'object') {
        return []
    }

    const node = value as Record<string, unknown>
    return [node, ...Object.values(node).flatMap(toNodes)]
}

function toStrings(value: unknown): string[] {
    if (typeof value === 'string') {
        return [value]
    }

    if (!value || typeof value !== 'object') {
        return []
    }

    return Object.values(value).flatMap(toStrings)
}

function toUpdatedIds(node: Record<string, unknown>): string[] {
    const commands = [node['update'], node['functions']]

    return commands.flatMap((command) => {
        const ids = (command as { ids?: unknown } | undefined)?.ids
        return ids && typeof ids === 'object' ? Object.keys(ids) : []
    })
}

/**
 * @description
 * Mistakes Alfred only shows as an empty or silent window, found before they ship
 */
export function findAlfredUiIssues(ui: AlfredUi, scripts: string[]): string[] {
    const ids = toComponentIds(ui.window.root)
    const nodes = toNodes(ui)

    const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index)
    const referencedIds = [
        ...toStrings(ui).flatMap((text) => [...text.matchAll(VALUE_PLACEHOLDER)].map(([, id]) => id)),
        ...nodes.filter((node) => node['type'] === 'function').map((node) => String(node['src'])),
        ...nodes.flatMap(toUpdatedIds),
    ]
    const missingIds = referencedIds.filter((id) => id !== 'self' && !ids.includes(id))
    const missingScripts = nodes
        .filter((node) => node['src'] === ALFRED_UI_SCRIPT_LAUNCHER)
        .map((node) => String([node['args']].flat()[0] ?? ''))
        .filter((script) => !scripts.includes(script))

    return [
        ...[...new Set(duplicateIds)].map((id) => `id "${id}" is used more than once`),
        ...[...new Set(missingIds)].map((id) => `no component has the id "${id}"`),
        ...[...new Set(missingScripts)].map((script) => `runScript('${script}') names no production script`),
    ]
}

/**
 * Alfred UI runs scripts from the `.alfredui` folder, while the bundles expect the workflow root like every other script
 */
function toLauncher(targetDir: string, assetsDir: string): string {
    const scriptsDir = basename(targetDir)
    const runNode = join(scriptsDir, relative(targetDir, assetsDir), 'run-node.sh')

    return `#!/usr/bin/env bash

cd "$(dirname "$0")/../.." && exec "./${runNode}" "${scriptsDir}/$1.js" "\${@:2}"
`
}

async function loadAlfredUis(files: string[], evalDir: string): Promise<LoadedAlfredUi[]> {
    await esbuild.build({
        platform: 'node',
        entryPoints: files,
        outdir: evalDir,
        entryNames: '[name]',
        outExtension: { '.js': '.mjs' },
        bundle: true,
        format: 'esm',
        banner: { js: ESM_HELPERS },
    })

    const loadsPrm = files.map(async (file) => {
        const { name } = parse(file)
        const { default: ui } = await import(join(evalDir, `${name}.mjs`))
        if (!ui?.window?.root) {
            throw new Error(
                `${file}: default-export a UI made with \`defineAlfredUi\`, or leave the file out of \`alfredUis\``,
            )
        }

        return { file, name: name.replace(/\.ui$/, ''), ui }
    })
    return Promise.all(loadsPrm)
}

async function writeAlfredUi(uiDir: string, ui: AlfredUi, launcher: string): Promise<void> {
    await mkdir(uiDir, { recursive: true })
    await writeFile(join(uiDir, 'ui.json'), JSON.stringify(ui, null, DEFAULT_TAB_SIZE))
    await writeFile(join(uiDir, ALFRED_UI_SCRIPT_LAUNCHER), launcher, { mode: 0o755 })
}

/**
 * @description
 * Writes each `alfredUis` file to `<targetDir>/<name>.alfredui`, so packing ships it with the bundles
 */
export async function buildAlfredUis({ alfredUis, targetDir, assetsDir }: Required<BundlerOptions>): Promise<void> {
    const files = await glob(alfredUis)
    if (!files.length) {
        return
    }

    const evalDir = await mkdtemp(join(tmpdir(), 'fast-alfred-ui-'))

    try {
        const uis = await loadAlfredUis(files, evalDir)
        const builtScripts = await glob('*.js', { cwd: targetDir })
        const scripts = builtScripts.map((script) => parse(script).name)

        const issues = uis.flatMap(({ file, ui }) =>
            findAlfredUiIssues(ui, scripts).map((issue) => `${file}: ${issue}`),
        )
        if (issues.length) {
            throw new Error(`Invalid Alfred UI\n${issues.join('\n')}`)
        }

        const launcher = toLauncher(targetDir, assetsDir)

        const writesPrm = uis.map(({ name, ui }) => writeAlfredUi(join(targetDir, `${name}.alfredui`), ui, launcher))
        await Promise.all(writesPrm)
    } finally {
        await rm(evalDir, { recursive: true, force: true })
    }
}

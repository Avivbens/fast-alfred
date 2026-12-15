import type { AlfredUi, AlfredUiPulse } from '@models/alfred-ui.model'
import { ALFRED_UI_SCRIPT_LAUNCHER } from '@models/alfred-ui.model'

/**
 * @description
 * Defines an Alfred UI in TypeScript. Default-export it from `src/ui/<name>.ui.ts`, and the build writes it to `<targetDir>/<name>.alfredui/ui.json`
 *
 * Pass the UI to `uiOutput`, and `typeof` the UI to `AlfredUiDataRow`, to type their component ids
 *
 * @example
 * ```typescript
 *  export const processMonitor = defineAlfredUi({ window: { title: 'Process Monitor', root: { type: 'view' } } })
 *  export default processMonitor
 * ```
 */
export function defineAlfredUi<const TUi extends AlfredUi>(ui: TUi): TUi {
    return ui
}

/**
 * @description
 * Runs a production script from a UI action or pulse, through the launcher the build writes beside `ui.json`
 *
 * The build fails when `script` names no file in `productionScripts`
 *
 * @example
 * ```typescript
 *  { type: 'script', ...runScript('ui-kill', '{data:uid}') }
 * ```
 */
export function runScript(script: string, ...args: string[]): Required<Pick<AlfredUiPulse, 'src' | 'args'>> {
    return { src: ALFRED_UI_SCRIPT_LAUNCHER, args: [script, ...args] }
}

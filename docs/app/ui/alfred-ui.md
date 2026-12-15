---
prev: false
next: false
---

# Alfred UI 🎨

Alfred 6 adds [Alfred UI](https://www.alfredapp.com/help/alfredui/), a window that your workflow builds from components, such as text fields, lists and buttons.
Alfred reads each UI from a `ui.json` file in a `.alfredui` folder.

With `fast-alfred`, you write the UI in TypeScript instead. The bundler checks it, and writes the `.alfredui` folder into your workflow.

### How it works

1. Default-export a UI made with `defineAlfredUi` from `src/ui/<name>.ui.ts`.
2. `npx fast-alfred pack` writes it to `esbuild/<name>.alfredui`, with its `ui.json` and a launcher for your scripts.
3. In Alfred Preferences, add an Alfred UI object to the workflow, and set its path to `esbuild/<name>.alfredui`.

::: warning NOTE :warning:
The folder takes its name from the file. When you rename `<name>.ui.ts`, also update the path of the Alfred UI object.
:::

## Example

```typescript
import { defineAlfredUi, runScript } from 'fast-alfred/ui'

export const processMonitor = defineAlfredUi({
    pulse: { ...runScript('ui-processes'), interval: 2, now: true },
    window: {
        title: 'Process Monitor',
        size: { width: 760, height: 560 },
        root: {
            type: 'view',
            layout: 'border',
            components: [
                {
                    constraints: { region: 'top' },
                    id: 'search',
                    type: 'textfield',
                    placeholder: 'Filter by name',
                    events: [
                        { triggers: 'changed', action: { type: 'function', src: 'processes', args: 'filterdata' } },
                    ],
                },
                {
                    constraints: { region: 'centre' },
                    id: 'processes',
                    type: 'dataview',
                    cell: { root: { id: 'name', type: 'label' } },
                    data: { src: [], filter: { args: ['name.text'], match: '{value:search.text}' } },
                },
                {
                    constraints: { region: 'bottom' },
                    type: 'button',
                    text: 'Kill',
                    events: [
                        {
                            triggers: 'actioned',
                            action: { type: 'script', ...runScript('ui-kill', '{value:processes.selected.name.text}') },
                        },
                    ],
                },
            ],
        },
    },
})

export default processMonitor
```

The pulse runs `src/main/ui-processes.ts` every 2 seconds to fill the list, and the button runs `src/main/ui-kill.ts` with the selected row.
For the scripts themselves, see [UI Scripts](/app/ui/scripts.md).

## `defineAlfredUi(ui)`

Returns the UI as it is. It only gives the UI its exact type, so:

- Your editor completes and checks the properties of each component, e.g. `colour` on a label.
- `uiOutput` and `AlfredUiDataRow` know the ids of its components.

The bundler reads the default export of each file. Export the UI by name as well, so your scripts can import it.

::: tip TIP :zap:
Write each `id` as a string literal. An `id` from a `string` variable turns all the ids of the UI into plain strings, and `uiOutput` no longer checks them.
:::

The types follow the [Alfred UI documentation](https://www.alfredapp.com/help/alfredui/components/). The components that `fast-alfred` does not type yet, such as `checkbox` and `webkitview`, take any property.

## `runScript(script, ...args)`

Alfred UI runs scripts from inside the `.alfredui` folder.
`runScript` points an action or the pulse at one of your production scripts, through the launcher that the bundler writes beside `ui.json`.
The launcher runs the script from the workflow root with the [Node.js runtime](/app/setup/runtime-explain.md), as for any other script.

```typescript
{ type: 'script', ...runScript('ui-kill', '{value:processes.selected.name.text}') }
```

`script` is the file name of a production script without its extension, e.g. `ui-kill` for `src/main/ui-kill.ts`.
The script reads the other arguments from `alfredClient.inputs`.

## Build checks

`npx fast-alfred pack` fails on mistakes that Alfred shows only as an empty or silent window:

| Mistake                                                                                                      | Message                                          |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| Two components use the same `id`                                                                             | `id "search" is used more than once`             |
| A `{value:}` placeholder, a `function` action or an `update` / `functions` JSON action names an unknown `id` | `no component has the id "serach"`               |
| `runScript` names a script that is not in `productionScripts`                                                | `runScript('ui-kil') names no production script` |

The ids inside a dataview `cell` name the fields of a row, not components. A placeholder outside the cell can't use them.

::: info NOTE 📝
Alfred UI needs Alfred 6. Workflows without `src/ui/*.ui.ts` files build exactly as before.
To build UI files from another place, see the [`alfredUis`](/app/setup/bundler-options.md#alfreduis) bundler option.
:::

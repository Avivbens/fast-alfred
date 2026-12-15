---
prev: true
next: false
---

# UI Scripts ⚡

A UI script is a production script that an [Alfred UI](/app/ui/alfred-ui.md) runs, from its pulse or from an action.
It updates the UI with [JSON Actions](https://www.alfredapp.com/help/alfredui/actions/json/), printed by `alfredClient.uiOutput`.

## Example

```typescript
import { FastAlfred } from 'fast-alfred'
import { listProcesses } from '../services/processes.service'
import { processMonitor } from '../ui/process-monitor.ui'

;(async () => {
    const alfredClient = new FastAlfred()
    const processes = await listProcesses()
    const rows = processes.map(({ pid, name }) => ({ uid: String(pid), 'name.text': name }))

    alfredClient.uiOutput(processMonitor, {
        update: { ids: { processes: { data: { src: rows } } } },
        functions: { ids: { processes: 'filterdata' } },
    })
})()
```

`filterdata` applies the search filter again to the new rows.

## `alfredClient.uiOutput(ui, actions)`

Prints the JSON Actions for the UI that ran the script.

The `ui` argument has no effect at run time. It types `actions` with the UI:

- `update` and `functions` take only the ids of its components.
- Each update takes only the properties of that component type.

```typescript
alfredClient.uiOutput(processMonitor, { update: { ids: { search: { color: 'red' } } } })
// Error: 'color' does not exist in type 'Partial<Omit<AlfredUiTextfield, "type" | "id">>'
```

::: tip TIP :zap:
To build the actions in a service, type them with `AlfredUiActions<typeof processMonitor>` and a type-only import of the UI.
:::

## `AlfredUiDataRow<typeof ui, dataviewId>`

A dataview row is keyed by `<componentId>.<property>` of its cell, e.g. `{ 'name.text': 'Safari' }`.
`AlfredUiDataRow` takes only the ids of the components in that dataview's cell.

```typescript
import type { AlfredUiDataRow } from 'fast-alfred/ui'
import type { processMonitor } from '../ui/process-monitor.ui'

export function toProcessRow(pid: number, name: string): AlfredUiDataRow<typeof processMonitor, 'processes'> {
    return { uid: String(pid), 'name.text': name }
}
```

`uid` identifies the row, for the dataview's `select` and for `{data:uid}` in the actions of its cell.

::: info NOTE 📝
A JSON action inside the UI file itself is not typed with the ids of that UI, since a UI can't reference its own type.
The [build checks](/app/ui/alfred-ui.md#build-checks) catch an unknown id there.
:::

import type {
    AlfredUi,
    AlfredUiComponent,
    AlfredUiDataview,
    AlfredUiPulse,
    AlfredUiUntypedComponent,
} from './alfred-ui.model'

/**
 * Dataview cells are left out, since their ids name row fields rather than components to update
 */
type ComponentIds<T> = T extends { readonly id: infer Id extends string } ? Id | ChildIds<T> : ChildIds<T>
type ChildIds<T> = T extends { readonly components: readonly (infer Child)[] } ? ComponentIds<Child> : never

type FindComponent<T, Id extends string> = T extends { readonly id: Id }
    ? T
    : T extends { readonly components: readonly (infer Child)[] }
      ? FindComponent<Child, Id>
      : never

type ComponentOfType<Type> = [Extract<AlfredUiComponent, { type: Type }>] extends [never]
    ? AlfredUiUntypedComponent
    : Extract<AlfredUiComponent, { type: Type }>

type ComponentUpdate<T> = T extends { readonly type: infer Type }
    ? Partial<Omit<ComponentOfType<Type>, 'id' | 'type'>>
    : never

/**
 * @description
 * The component ids of a UI made with `defineAlfredUi`, or any string for an untyped UI
 */
export type AlfredUiIds<TUi extends AlfredUi> = AlfredUi extends TUi ? string : ComponentIds<TUi['window']['root']>

/**
 * A dataview's rows are keyed by the ids of its own cell, which the component type alone can't know
 */
type DataviewUpdate<TUi extends AlfredUi, TDataview extends AlfredUiIds<TUi>> = Omit<
    ComponentUpdate<AlfredUiDataview>,
    'data'
> & {
    data?: Omit<AlfredUiDataview['data'], 'src'> & { src?: readonly AlfredUiDataRow<TUi, TDataview>[] }
}

type AlfredUiUpdates<TUi extends AlfredUi> = AlfredUi extends TUi
    ? Record<string, Record<string, unknown>>
    : {
          [Id in AlfredUiIds<TUi>]?: FindComponent<TUi['window']['root'], Id> extends { readonly type: 'dataview' }
              ? DataviewUpdate<TUi, Id>
              : ComponentUpdate<FindComponent<TUi['window']['root'], Id>>
      }

type CellIds<TUi extends AlfredUi, TDataview extends string> =
    FindComponent<TUi['window']['root'], TDataview> extends { readonly cell: { readonly root: infer Root } }
        ? ComponentIds<Root>
        : never

/**
 * @description
 * A row of an Alfred UI `dataview`, keyed by `<componentId>.<property>` of its cell, e.g. `{ "name.text": "Safari" }`
 *
 * `uid` identifies the row for the dataview's `select` and for `{data:uid}` in its actions
 *
 * @example
 * ```typescript
 *  const row: AlfredUiDataRow<typeof processMonitor, 'processes'> = { uid: '42', 'name.text': 'Safari' }
 * ```
 */
export type AlfredUiDataRow<
    TUi extends AlfredUi = AlfredUi,
    TDataview extends AlfredUiIds<TUi> = AlfredUiIds<TUi>,
> = AlfredUi extends TUi
    ? Record<string, unknown> & { uid?: string }
    : { uid?: string } & { [Key in `${CellIds<TUi, TDataview>}.${string}`]?: unknown }

/**
 * @description
 * JSON Actions an Alfred UI script prints, to update the UI it was called from
 *
 * Pass `typeof` a UI made with `defineAlfredUi` to check the ids and the properties of each update
 *
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/actions/json/)
 */
export interface AlfredUiActions<TUi extends AlfredUi = AlfredUi> {
    /**
     * @description
     * Set UI variables, available as `{var:name}` and as environment variables to scripts with `scriptenv`
     */
    variables?: Record<string, unknown>

    /**
     * @description
     * Reconfigure the UI pulse, e.g. `{ interval: 0 }` to stop it or `{ now: true }` to fire it once right away
     */
    pulse?: Partial<AlfredUiPulse>

    /**
     * @description
     * Update components by id, e.g. `{ ids: { processes: { data: { src: rows } } } }` to replace a dataview's rows
     */
    update?: {
        ids: AlfredUiUpdates<TUi>
        relayout?: boolean
    }

    /**
     * @description
     * Run functions on components by id, after `update` - e.g. `{ ids: { processes: 'filterdata' } }` to filter fresh rows
     */
    functions?: {
        ids: { [Id in AlfredUiIds<TUi>]?: string | readonly string[] }
    }

    copy?: {
        type?: 'text' | 'file' | 'url'
        src: string | readonly string[]
    }

    open?: {
        type: 'file' | 'url'
        src: string | readonly string[]
    }

    /**
     * @description
     * Close the UI, passing args and variables to the workflow objects connected after it
     */
    finish?: {
        args?: string | readonly string[]
        variables?: Record<string, unknown>
        flattenarrayargs?: boolean
    }

    remove?: unknown
    insert?: unknown
    replace?: unknown
    sheet?: unknown
    share?: unknown
    sound?: unknown
    speak?: unknown
    opendialog?: unknown
    window?: unknown
    notification?: unknown
    popupmenu?: unknown
}

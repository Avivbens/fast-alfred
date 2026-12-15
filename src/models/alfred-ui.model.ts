import type { AlfredUiActions, AlfredUiDataRow } from './alfred-ui-actions.model'

/**
 * @description
 * The launcher the build writes beside every `ui.json`, so UI scripts run from the workflow root like every other script
 *
 * Written with `./`, the form Alfred documents for a path relative to the `.alfredui` folder
 */
export const ALFRED_UI_SCRIPT_LAUNCHER = './run-script'

/**
 * @description
 * HEX, `rgb()`, `hsv()`, a macOS colour such as `systemRedColor`, or a constant from the UI `colours`
 *
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/properties/colour/)
 */
export type AlfredUiColour = string

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/properties/font/)
 */
export interface AlfredUiFont {
    size?: number | 'default' | 'hairline' | 'extrasmall' | 'small' | 'medium' | 'large' | 'extralarge' | 'ginormous'
    monospaced?: boolean | 'digits'
    weight?: 'ultralight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy' | 'black'
    width?: 'compressed' | 'condensed' | 'standard' | 'expanded'
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/properties/image/)
 */
export interface AlfredUiImage {
    type?: 'file' | 'fileicon' | 'filetypeicon' | 'symbol'
    src: string
    size?: AlfredUiSize
}

export interface AlfredUiSize {
    width?: number
    height?: number
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/layouts/constraints/)
 */
export interface AlfredUiConstraints {
    region?: 'top' | 'right' | 'bottom' | 'left' | 'centre'
    position?:
        'fit' | 'centre' | 'top' | 'right' | 'bottom' | 'left' | 'topright' | 'bottomright' | 'bottomleft' | 'topleft'
    stretch?: 'none' | 'horizontal' | 'vertical'
    grid?: {
        col?: number
        row?: number
        colspan?: number
        rowspan?: number
        colweight?: number
        rowweight?: number
    }
    insets?: {
        top?: number
        right?: number
        bottom?: number
        left?: number
    }
    size?: number | AlfredUiSize
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/actions/)
 */
export type AlfredUiAction = AlfredUiActionOptions &
    (
        | { type: 'script'; src: string; args?: string | readonly string[] }
        | { type: 'json'; src: AlfredUiActions | string }
        | { type: 'function'; src: string; args: string | readonly string[] }
        | { type: 'log'; args?: string | readonly string[] }
    )

interface AlfredUiActionOptions {
    variables?: Record<string, unknown>
    flattenarrayargs?: boolean
    async?: boolean
}

export type AlfredUiTrigger =
    | 'preload'
    | 'launched'
    | 'quit'
    | 'actioned'
    | 'changed'
    | 'typingstopped'
    | 'mousedown'
    | 'mouseup'
    | 'clicked'
    | 'doubleclicked'

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/events/)
 */
export interface AlfredUiEvent {
    triggers?: AlfredUiTrigger | readonly AlfredUiTrigger[]
    action: AlfredUiAction | readonly AlfredUiAction[]
    confirm?: {
        message?: string
        iconpath?: string
        informativetext?: string
        confirmbuttontext?: string
        cancelbuttontext?: string
    }
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/properties/menu/)
 */
export type AlfredUiMenuItem =
    | { type: 'separator' }
    | {
          type?: 'text'
          text?: string
          state?: 'off' | 'on' | 'mixed'
          submenu?: readonly AlfredUiMenuItem[]
          action?: AlfredUiAction | readonly AlfredUiAction[]
      }

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/properties/shortcut/)
 */
export interface AlfredUiShortcut {
    shortcut: string
    action: AlfredUiAction | readonly AlfredUiAction[]
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/shared-properties/)
 */
interface AlfredUiSharedProperties {
    id?: string
    constraints?: AlfredUiConstraints
    events?: readonly AlfredUiEvent[]
    focus?: boolean
    hidden?: boolean
    opacity?: number
    enabled?: boolean
    tooltip?: string
    menu?: readonly AlfredUiMenuItem[]
    shortcut?: string
    accessibility?: {
        label?: string
        help?: string
    }
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/view/)
 */
export interface AlfredUiView extends AlfredUiSharedProperties {
    type: 'view'
    layout?: 'stack' | 'border' | 'grid' | 'inline' | 'form' | 'flex'
    components?: readonly AlfredUiComponent[]
    padding?: number
    spacing?: number
    /** @description `inline` layout only */
    direction?: 'horizontal' | 'vertical'
    /** @description `grid` and `flex` layouts only */
    rows?: number
    /** @description `grid` and `flex` layouts only */
    cols?: number
    cliptobounds?: boolean
    cornerradius?: number
    appearance?: 'inherit' | 'light' | 'dark'
    background?: AlfredUiColour | null
    border?: {
        width?: number
        colour?: AlfredUiColour | null
    }
    focusable?: boolean
    shortcuts?: readonly AlfredUiShortcut[]
    vetomovablebybackground?: boolean
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/label/)
 */
export interface AlfredUiLabel extends AlfredUiSharedProperties {
    type: 'label'
    text?: string
    colour?: AlfredUiColour | null
    font?: AlfredUiFont | null
    selectable?: boolean
    linebreak?: 'truncatehead' | 'truncatemiddle' | 'truncatetail' | 'wordwrap' | 'charwrap' | 'clip'
    textalign?: 'left' | 'right' | 'centre' | 'justify' | 'natural'
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/textfield/)
 */
export interface AlfredUiTextfield extends AlfredUiSharedProperties {
    type: 'textfield'
    text?: string
    multiline?: boolean
    font?: AlfredUiFont | null
    colour?: AlfredUiColour | null
    bordered?: boolean
    background?: AlfredUiColour | null
    textinsets?: {
        horizontal?: number
        vertical?: number
    }
    focusring?: boolean
    placeholder?: string
    placeholdercolour?: AlfredUiColour | null
    editable?: boolean
    selectable?: boolean
    linebreak?: 'scroll' | 'wrap'
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/markdownarea/)
 */
export interface AlfredUiMarkdownarea extends AlfredUiSharedProperties {
    type: 'markdownarea'
    text?: string
    src?: string
    background?: AlfredUiColour | null
    font?: AlfredUiFont | null
    colour?: AlfredUiColour | null
    linespacing?: number
    lineheightmultiple?: number
    paragraphspacing?: number
    listspacing?: number
    autoadjustcontentinsets?: boolean
    urischemes?: readonly string[]
    behaviour?: {
        mode?: 'replace' | 'append' | 'prepend' | 'replacelast'
        scroll?: 'none' | 'auto' | 'start' | 'end'
    }
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/picker/)
 */
export interface AlfredUiPicker extends AlfredUiSharedProperties {
    type: 'picker'
    items?: readonly ({ type: 'separator' } | { type?: 'item'; text?: string; value?: string })[]
    selected?: string
    font?: AlfredUiFont | null
    bordered?: boolean
    bordershape?: 'auto' | 'capsule' | 'roundedrectangle'
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/button/)
 */
export interface AlfredUiButton extends AlfredUiSharedProperties {
    type: 'button'
    text?: string
    image?: AlfredUiImage | null
    font?: AlfredUiFont | null
    bordered?: boolean
    bordershape?: 'auto' | 'capsule' | 'roundedrectangle' | 'circle'
    effect?: 'default' | 'glass'
    contenttintcolour?: AlfredUiColour | null
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/imageview/)
 */
export interface AlfredUiImageview extends AlfredUiSharedProperties {
    type: 'imageview'
    image?: AlfredUiImage | null
    resize?: 'fit' | 'fill' | 'stretch' | 'centre'
    background?: AlfredUiColour | null
    contenttintcolour?: AlfredUiColour | null
    cornerradius?: number
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/dataview/)
 */
export interface AlfredUiDataview extends AlfredUiSharedProperties {
    type: 'dataview'
    placeholder?: string
    cols?: number
    padding?: number
    spacing?: number
    autoadjustcontentinsets?: boolean
    cell?: {
        height?: number
        /** @description Its component ids name the row fields, e.g. a label with id `name` reads `name.text` */
        root: AlfredUiComponent
        init?: AlfredUiDataRow
        selected?: AlfredUiDataRow
    }
    behaviour?: {
        selection?: {
            wrap?: 'none' | 'vertical'
            allowempty?: boolean
            hover?: boolean
        }
    }
    data: {
        type?: 'basic'
        src?: readonly AlfredUiDataRow[]
        select?: string
        filter?: {
            type?: 'basic'
            args?: readonly string[]
            match?: string
        }
    }
}

/**
 * @description
 * Components fast-alfred doesn't type yet, so any property goes through
 */
export interface AlfredUiUntypedComponent extends AlfredUiSharedProperties {
    type: 'checkbox' | 'passwordfield' | 'textarea' | 'progress' | 'webkitview' | 'template'
    [key: string]: unknown
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/components/)
 */
export type AlfredUiComponent =
    | AlfredUiView
    | AlfredUiLabel
    | AlfredUiTextfield
    | AlfredUiMarkdownarea
    | AlfredUiPicker
    | AlfredUiButton
    | AlfredUiImageview
    | AlfredUiDataview
    | AlfredUiUntypedComponent

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/pulse/)
 */
export interface AlfredUiPulse {
    src: string
    args?: string | readonly string[]
    now?: boolean
    intervalmode?: 'delay' | 'regular'
    interval?: number
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/variables/)
 */
export interface AlfredUiVariableConfig {
    default?: string
    persist?: boolean
    scriptenv?: boolean
    /** @description `"variable"` is the only way to read a workflow variable or setting */
    src?: 'args' | `args[${number}]` | 'variable'
}

/**
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/window/)
 */
export interface AlfredUiWindow {
    root: AlfredUiComponent
    id?: string
    title?: string
    blur?: boolean
    movablebybackground?: boolean
    level?: number
    appearance?: 'automatic' | 'light' | 'dark'
    size?: AlfredUiSize
    minsize?: AlfredUiSize
    maxsize?: AlfredUiSize
    borderless?: boolean
    closeable?: boolean
    minimisable?: boolean
    resizeable?: boolean
    fullscreenable?: boolean
    fullsizecontentview?: boolean
    frameautosave?: boolean
    titlevisibility?: boolean
    titlebarappearstransparent?: boolean
    toolbar?: { type?: 'unified' | 'unifiedcompact' }
    padding?: number
    cornerradius?: number
}

/**
 * @description
 * The `ui.json` of an Alfred UI
 *
 * @see [Official Docs](https://www.alfredapp.com/help/alfredui/ui-json/)
 */
export interface AlfredUi {
    window: AlfredUiWindow
    bundleid?: string
    /** @description Relative to the generated `.alfredui` folder, so the workflow icon is `../../icon.png` */
    iconpath?: string
    variablesconfig?: Record<string, AlfredUiVariableConfig>
    variables?: Record<string, unknown>
    colours?: Record<string, AlfredUiColour>
    templates?: Record<string, AlfredUiComponent>
    pulse?: AlfredUiPulse
    log?: Record<string, unknown>
    debug?: Record<string, unknown>
}

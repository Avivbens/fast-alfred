import AlfredConfigService from 'alfred-config'
import Conf from 'conf'
import merge from 'lodash.merge'
import { env } from 'node:process'
import type { AlfredListItem } from '@models/alfred-list-item.model'
import type { AlfredScriptFilter } from '@models/alfred-script-filter.model'
import type { AlfredUiActions } from '@models/alfred-ui-actions.model'
import type { AlfredUi } from '@models/alfred-ui.model'
import {
    type ClientUpdatesConfig,
    type UpdatesConfigSavedMetadata,
    UserConfigVariables,
} from '@models/client-updates-config.model'
import type { Routes } from '@models/router.model'
import { matches } from '../utils/matches.utils'
import {
    CHECK_UPDATES_SCHEMA,
    DEFAULT_UPDATES_CONFIG,
    ERROR_MESSAGE,
    ROUTES_VARIABLE,
    UPDATES_FETCH_LOCK_KEY,
    UPDATES_METADATA_KEY,
    UPDATE_ITEM,
} from './client.config'
import { AlfredInfoService } from './services/alfred-info.service'
import { CacheConfigService } from './services/cache-config.service'
import { EnvService } from './services/env.service'
import { IconService } from './services/icon.service'
import { RouterService, withRouterVariables } from './services/router.service'
import { readWorkflowInputs } from './services/workflow-inputs.service'

export class FastAlfred {
    /**
     * @description
     * Service to get Alfred's environment variables
     *
     * You can find all Alfred & Workflow metadata in here
     */
    public readonly alfredInfo: AlfredInfoService = new AlfredInfoService()

    /**
     * @deprecated - please use the {@link FastAlfred.env} property instead
     *
     * @note
     *
     * Deprecation date: 1 Jul 2025
     */
    public readonly userConfig: AlfredConfigService = new AlfredConfigService({})

    /**
     * @description
     * Get icons from the system
     *
     * You can use it to get the icon path for a specific icon
     *
     * @example
     * ```typescript
     *  alfredClient.output({
     *   items: [
     *       {
     *           title: 'Some Error',
     *           icon: {
     *               path: alfredClient.icons.getIcon('error'),
     *           },
     *       },
     *   ],
     *  })
     * ```
     */
    public readonly icons: IconService = new IconService()

    /**
     * @description
     * Get and set dedicated configuration for the Workflow
     *
     * You can use it to store and retrieve data saved about the user
     */
    public readonly config: Conf = new Conf({})

    /**
     * @description
     * Get Environment variables
     *
     * All Workflow user configuration would be injected in here
     */
    public readonly env = new EnvService()

    /**
     * @description
     * Whether the debugger is open or not
     */
    public readonly isDebuggerOpen: boolean = env.alfred_debug === '1'

    /**
     * @description
     * Get and set dedicated cache for your Workflow
     *
     * You can leverage it to optimize your Workflow performance
     *
     * @note
     * Use the `setWithTTL` in order to set a cache with a time to live
     */
    public readonly cache: CacheConfigService = new CacheConfigService({
        configName: 'FastAlfred',
        version: this.alfredInfo.alfredVersion() ?? '',
    })

    /**
     * @description
     * Get the input passed into the script filter (by `$1` or `{query}`)
     *
     * @note
     * If you're passing multiple inputs, you can use the `inputs` property
     */
    public readonly input: string = readWorkflowInputs()[0]

    /**
     * @description
     * Get all the inputs passed into the script filter
     *
     * @note
     * If you're passing only one input, you can use the `input` property
     */
    public readonly inputs: string[] = readWorkflowInputs()

    private activeRouter: Pick<RouterService<Routes>, 'toVariables'> | null = null

    /**
     * @description
     * Route Alfred's input into typed routes, e.g. a row that opens a list of its own, filtered by what the user types next
     *
     * @note
     * Call it once per script - `alfredClient.output` keeps its routes open on the next run
     *
     * @example
     * ```typescript
     *  const router = alfredClient.router({ checkouts: { schema: z.object({ repo: z.string() }) } })
     *
     *  const route = router.match()
     *  if (route?.name === 'checkouts') {
     *      const items = await listCheckouts(route.state.repo)
     *      alfredClient.output({ items: alfredClient.matches(route.filter, items, (item) => item.title) })
     *      return
     *  }
     *
     *  alfredClient.output({
     *      items: repos.map((repo) =>
     *          router.link('checkouts', { label: repo.name, state: { repo: repo.path }, title: repo.name }),
     *      ),
     *  })
     * ```
     */
    public router<R extends Routes>(routes: R): RouterService<R> {
        if (this.activeRouter) {
            throw new Error('alfredClient.router() can only be called once per script')
        }

        const router = new RouterService(routes, this.input, env[ROUTES_VARIABLE])
        this.activeRouter = router

        return router
    }

    private async fetchUpdatesData(config: Required<ClientUpdatesConfig>): Promise<UpdatesConfigSavedMetadata | null> {
        this.log('Fetching updates data...')
        const { checkInterval, fetcher } = config

        try {
            this.cache.setWithTTL(UPDATES_FETCH_LOCK_KEY, true, { maxAge: 60 * 1000 }) // 1 minute lock

            const data = await fetcher()
            if (!data) {
                this.log('No updates data found, exiting.')
                return null
            }

            this.log(`Updates data fetched successfully: ${JSON.stringify(data, null, 2)}`)

            const currentVersion = this.alfredInfo.workflowVersion()
            const metadata: UpdatesConfigSavedMetadata = {
                config,
                currentVersion,
                fetcherResponse: data,
                lastCheck: Date.now(),
                lastSnooze: null,
            }

            this.cache.setWithTTL(UPDATES_METADATA_KEY, metadata, { maxAge: checkInterval * 60 * 1000 })
            return metadata
        } finally {
            this.cache.delete(UPDATES_FETCH_LOCK_KEY)
        }
    }

    /**
     * @description
     * Fetch updates data based on the updates policy defined in the configuration.
     *
     * @param config - Configuration for the updates
     *
     * @experimental
     */
    public updates(config: ClientUpdatesConfig): void {
        if (this.cache.get(UPDATES_FETCH_LOCK_KEY)) {
            return
        }

        const shouldCheckUpdates = this.env.getEnv(UserConfigVariables.CHECK_UPDATES, { schema: CHECK_UPDATES_SCHEMA })

        if (!shouldCheckUpdates) {
            this.log('Updates check is disabled by user configuration.')
            return
        }

        const parsedConfig = merge({}, DEFAULT_UPDATES_CONFIG, config)

        const currentVersion = this.alfredInfo.workflowVersion()
        const savedMetadata = this.cache.get<UpdatesConfigSavedMetadata>(UPDATES_METADATA_KEY)

        const needsFetch =
            !savedMetadata ||
            currentVersion !== savedMetadata.currentVersion ||
            savedMetadata.config.checkInterval !== parsedConfig.checkInterval ||
            savedMetadata.config.snoozeTime !== parsedConfig.snoozeTime ||
            this.isDebuggerOpen

        if (needsFetch) {
            this.fetchUpdatesData(parsedConfig)
        }
    }

    private outputWithUpdate(scriptFilterOutput: AlfredScriptFilter): AlfredScriptFilter {
        if (!scriptFilterOutput.items) {
            return scriptFilterOutput
        }

        const updatesMetadata = this.cache.get<UpdatesConfigSavedMetadata>(UPDATES_METADATA_KEY)
        if (!updatesMetadata) {
            return scriptFilterOutput
        }

        const { fetcherResponse, lastSnooze, config } = updatesMetadata
        const { latestVersion } = fetcherResponse

        const currentVersion = this.alfredInfo.workflowVersion()

        /**
         * No available update detected
         */
        if (currentVersion === latestVersion) {
            return scriptFilterOutput
        }

        /**
         * Update detected, but snoozed
         */
        if (lastSnooze && Math.abs(Date.now() - lastSnooze) < config.snoozeTime * 60 * 1000) {
            return scriptFilterOutput
        }

        const updateItem = UPDATE_ITEM(updatesMetadata, this.alfredInfo.workflowVersion())

        /**
         * Add the update item to the top of the script filter output
         */
        scriptFilterOutput.items.unshift(updateItem)
        return scriptFilterOutput
    }

    /**
     * @description
     * Outputs the script filter object to interacts with Alfred
     */
    public output(scriptFilterOutput: AlfredScriptFilter) {
        const outputWithUpdate = this.outputWithUpdate(scriptFilterOutput)
        const outputWithRoutes = withRouterVariables(outputWithUpdate, this.activeRouter?.toVariables())

        const output = JSON.stringify(outputWithRoutes, null, '\t')
        console.log(output)
    }

    /**
     * @description
     * Outputs JSON Actions to update the Alfred UI that ran this script
     *
     * @param ui - The UI made with `defineAlfredUi`, only so the ids and the properties of each update are checked against it
     * @param actions - The JSON Actions to run on the UI
     *
     * @example
     * ```typescript
     *  alfredClient.uiOutput(processMonitor, { update: { ids: { processes: { data: { src: rows } } } } })
     * ```
     */
    public uiOutput<TUi extends AlfredUi>(ui: TUi, actions: AlfredUiActions<TUi>) {
        const output = JSON.stringify(actions)
        console.log(output)
    }

    /**
     * @description
     * Log errors for debugging purposes
     */
    public log(text: string) {
        console.error(text)
    }

    /**
     * @description
     * Search for a query in a list of items
     *
     * @param input - Query to search for
     * @param list - List of items to search in
     * @param compareBy - Function to get the compared value from the item
     * @param options - Whether the search should be case sensitive or not, default is false
     */
    public matches<K = AlfredListItem>(
        input: string,
        list: K[],
        compareBy: (item: K, searchTerm: string) => string,
        options: { caseSensitive: boolean } = { caseSensitive: false },
    ): K[] {
        return matches(input, list, compareBy, options)
    }

    /**
     * @description
     * Search for a query in the workflow input
     *
     * @param list - List of items to search in
     * @param compareBy - Function to get the compared value from the item
     * @param options - Whether the search should be case sensitive or not, default is false
     */
    public inputMatches<K = any>(
        list: K[],
        compareBy: (item: K, searchTerm: string) => string,
        options?: { caseSensitive: boolean },
    ) {
        return this.matches(this.input, list, compareBy, options)
    }

    /**
     * @description
     * Show an error message in Alfred UI
     *
     * @param error - Error object to display
     */
    public error(error: Error) {
        const errorMessage = ERROR_MESSAGE({
            error,
            workflowName: this.alfredInfo.workflowName(),
            alfredVersion: this.alfredInfo.alfredVersion(),
            workflowVersion: this.alfredInfo.workflowVersion(),
        })

        this.output({
            items: [
                {
                    title: error.stack ? `${error.name}: ${error.message}` : error.toString(),
                    subtitle: 'Press ⌘L to see the full error and ⌘C to copy it.',
                    valid: false,
                    text: {
                        copy: errorMessage,
                        largetype: error.toString(),
                    },
                    icon: {
                        path: this.icons.getIcon('error'),
                    },
                },
            ],
        })
    }
}

import * as packageJson from '../../package.json'

/**
 * `fast-alfred` default configuration
 */
export const DEFAULT_TAB_SIZE = 2

/**
 * The launcher the build writes beside every Alfred UI `ui.json`, so UI scripts run from the workflow root like every other script
 *
 * Written with `./`, the form Alfred documents for a path relative to the `.alfredui` folder
 */
export const ALFRED_UI_SCRIPT_LAUNCHER = './run-script'

/**
 * Helpers
 */
export const PACKAGE_VERSION = packageJson.version
export const PACKAGE_NAME = packageJson.name
export const PACKAGE_HOME = packageJson.homepage

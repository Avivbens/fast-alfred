import type { Mock } from 'vitest'
import { describe, expect, it, vi } from 'vitest'
import { readConfigFile } from '@common/user-config.service'
import { buildOptions } from './bundler.utils'

vi.mock('@common/user-config.service')

describe('buildOptions', () => {
    const readConfigFileMock = readConfigFile as Mock

    it('should let `alfredUis: []` turn the Alfred UI build off, since lodash.merge would keep the default glob', async () => {
        readConfigFileMock.mockResolvedValue({ bundlerOptions: { alfredUis: [] } })

        const { alfredUis } = await buildOptions()

        expect(alfredUis).toEqual([])
    })
})

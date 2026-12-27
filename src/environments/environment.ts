import { commonEnvironment, tCommonEnvironment } from './environment.common'

// The backend serves the application too, so the API is at the same address, whatever it is
const env: Partial<tCommonEnvironment> = { urlApiPersonalFinances: '/_api/v/' }

export const environment = { ...commonEnvironment, ...env }

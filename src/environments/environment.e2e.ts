import { commonEnvironment, tCommonEnvironment } from './environment.common'

/** The backend that the end-to-end tests start, against its own database. */
const env: Partial<tCommonEnvironment> = { production: false, urlApiPersonalFinances: 'http://localhost:4010/_api/v/' }

export const environment = { ...commonEnvironment, ...env }

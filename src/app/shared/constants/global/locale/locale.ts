// - Constant's Imports
import { cookies } from '@shared/constants/cookies/cookies'

// - Interface's Imports
import { currencyCode, languageCode, languageOption, region } from '@shared/interfaces/region/region'

/*
 * `main.ts` reads this file before the translations are loaded, so nothing
 * here can carry a text of the screens.
 */

/** Languages of the application. The first one is the one the screens are written in. */
export const LANGUAGES: Record<languageCode, languageOption> = {
	es: { name: 'Español', locale: 'es-MX', id: 1 },
	en: { name: 'English', locale: 'en-US', id: 2 }
}

export const CURRENCIES: readonly currencyCode[] = ['MXN', 'USD', 'EUR']

const DEFAULT_REGION: region = { language: 'es', currency: 'MXN' }

/**
 * Reads the saved preference. It is needed before Angular exists, hence the
 * cookie by hand; anything that is not valid falls back to the default.
 *
 * @returns {region}
 */
const readRegion = (): region => {
	try {
		const value: string = new RegExp(`(?:^|; )${cookies.region}=([^;]*)`).exec(document.cookie)?.[1] ?? ''
		const saved: Partial<region> = JSON.parse(decodeURIComponent(value))

		return {
			language: saved.language !== undefined && saved.language in LANGUAGES ? saved.language : DEFAULT_REGION.language,
			currency: CURRENCIES.find((code: currencyCode) => code === saved.currency) ?? DEFAULT_REGION.currency
		}
	} catch {
		return DEFAULT_REGION
	}
}

/** The preference in use. It does not change while the page is open: choosing another one loads it again. */
export const APP_REGION: region = readRegion()

/** Language and region the dates and the amounts are written in. */
export const APP_LOCALE: string = LANGUAGES[APP_REGION.language].locale

/** Currency of every amount of the application. */
export const CURRENCY_CODE: string = APP_REGION.currency

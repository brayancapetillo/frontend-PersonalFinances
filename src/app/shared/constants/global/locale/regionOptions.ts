// - Constant's Imports
import { CURRENCIES, LANGUAGES } from './locale'

// - Interface's Imports
import { currencyCode, languageCode } from '@shared/interfaces/region/region'

const CURRENCY_NAMES: Record<currencyCode, string> = {
	MXN: $localize`Peso mexicano`,
	USD: $localize`Dólar estadounidense`,
	EUR: $localize`Euro`
}

/** What the settings screen offers. */
export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: languageCode; label: string }> = (Object.keys(LANGUAGES) as languageCode[]).map(
	(code: languageCode) => ({ value: code, label: LANGUAGES[code].name })
)

export const CURRENCY_OPTIONS: ReadonlyArray<{ value: currencyCode; label: string }> = CURRENCIES.map((code: currencyCode) => ({
	value: code,
	label: `${CURRENCY_NAMES[code]} (${code})`
}))

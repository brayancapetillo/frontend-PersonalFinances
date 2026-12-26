export type languageCode = 'es' | 'en'
export type currencyCode = 'MXN' | 'USD' | 'EUR'

/** How the user reads the application. Kept in the browser, like the appearance. */
export interface region {
	language: languageCode
	currency: currencyCode
}

export interface languageOption {
	/** In its own language, for whoever landed in the wrong one */
	name: string
	/** Language and region of the dates and the amounts */
	locale: string
	/** Its row in the catalogue of the API */
	id: number
}

// - Constant's Imports
import { APP_LOCALE, CURRENCY_CODE } from '@shared/constants/global/locale/locale'

/**
 * An amount as text, the same way the currency pipe of the templates writes
 * it, for the sentences that are built in code.
 *
 * @param {number} value - Amount to write.
 * @param {number} decimals - Decimals to show.
 * @returns {string}
 */
export const formatMoney = (value: number, decimals: number = 2): string =>
	new Intl.NumberFormat(APP_LOCALE, {
		style: 'currency',
		currency: CURRENCY_CODE,
		currencyDisplay: 'narrowSymbol',
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals
	}).format(value)

/**
 * Rounds an amount to cents, so adding decimals leaves no trailing noise.
 *
 * @param {number} value - Amount to round.
 * @returns {number}
 */
export const roundMoney = (value: number): number => Math.round(value * 100) / 100

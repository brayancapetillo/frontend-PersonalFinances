// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

// - Util's Imports
import { movementName, movementNote } from '@shared/utils/text/concept'

// - Interface's Imports
import { dataRow, statusTableEnum, typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

/**
 * Cell with the category of a transaction, and its type with its colour.
 *
 * @param {transactionListItem} item - Transaction to show.
 * @returns {dataRow<string, string>}
 */
export const categoryCell = (item: transactionListItem): dataRow<string, string> => ({
	value: item.categoryName,
	typeRow: typeRow.CATEGORY,
	detail: item.categoryTypeName,
	category: { idCategoryType: item.idCategoryType, isOwn: item.isOwnCategory }
})

/**
 * What is worth knowing of a transaction besides its concept.
 *
 * @param {transactionListItem} item - Transaction to describe.
 * @returns {string} Empty when there is nothing to add.
 */
const extrasOf = (item: transactionListItem): string =>
	[
		movementNote(item),
		item.installment !== null ? $localize`Pago ${item.installment.number} de ${item.installment.months}` : '',
		item.thirdParties ? $localize`De terceros` : '',
		item.hasReceipt ? $localize`Con ticket` : ''
	]
		.filter((text: string) => text !== '')
		.join(' · ')

/**
 * A transaction with everything the API says about it, for the tables that have
 * room for it. The table takes its columns from these keys, in this order.
 *
 * The amount is signed by direction, so an expense reads as negative and an
 * income as positive.
 *
 * @param {transactionListItem} item - Transaction to show.
 * @returns {Partial<tableTransaction>}
 */
export const detailedRow = (item: transactionListItem): Partial<tableTransaction> => {
	const date: Date = new Date(item.transactionDate)

	return {
		transactionDate: { value: date, typeRow: typeRow.DATE, detail: date.toLocaleTimeString(APP_LOCALE, { hour: 'numeric', minute: '2-digit' }) },
		concept: { value: movementName(item) || '—', typeRow: typeRow.STRING, detail: extrasOf(item) },
		nameCategory: categoryCell(item),
		nameAccount: { value: item.accountName, typeRow: typeRow.STRING, detail: item.bankName },
		idTransactionType: { value: item.idTransactionType, typeRow: typeRow.STATUS, tagValue: statusTableEnum.TYPE_TRANSACTION },
		amount: { value: item.isIncome ? item.amount : -item.amount, typeRow: typeRow.BALANCE }
	}
}

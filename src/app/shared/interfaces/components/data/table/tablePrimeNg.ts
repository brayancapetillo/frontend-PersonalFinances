// +============ ENUMS =============+ \\
export enum typeRow {
	STRING = 1,
	DATE,
	NUMBER,
	BALANCE,
	STATUS,
	ACTIVITY,
	BOOLEAN,
	/** Money that neither came in nor went out, like a transfer: no sign and no colour */
	MONEY,
	/** Name of a category, with its colour */
	CATEGORY
}

export enum statusTableEnum {
	TYPE_TRANSACTION = 1
}

// +============ INTERFACES =============+ \\
export interface dataColumn<T> {
	field: T
	header: string
	width: number
}

/** What a category shows besides its name. */
export interface categoryMark {
	/** Gives it its colour; null in what has no category, like a transfer. */
	idCategoryType: number | null
	isOwn: boolean
}

export interface dataRow<T, R> {
	value: T
	typeRow: typeRow
	/** Second line, smaller: the bank under the account, the hour under the day */
	detail?: string
	category?: categoryMark
	tagValue?: R
}

export interface columnDetail<T> {
	columnName: T
	name: string
	widthColumn: number
}

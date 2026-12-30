/** What was spent on something: a category, or a concept inside one. */
export interface spendRow {
	key: string
	name: string
	amount: number
	/** Share of the whole, 0-100. */
	share: number
	/** How many movements it adds up. */
	uses: number
	/** What each one costs, more or less. */
	average: number
	/** Change against the previous period; null when there is nothing to compare. */
	percent: number | null
	color: string
	/** From 0 to 1: the concepts of a category are tones of its colour. */
	opacity: number
}

/** A category with what was spent on it. */
export interface categorySpendRow extends spendRow {
	idCategory: number
	idCategoryType: number
	isOwn: boolean
}

/** A concept with what was spent on it. */
export interface conceptSpendRow extends spendRow {
	/** Empty for what has no concept. */
	concept: string
}

/** How the spending splits between the days of work and the weekend. */
export interface weekSplit {
	weekdays: number
	weekend: number
}

/** What the user decides about a purchase in monthly installments without interest. */
export interface createInstallmentPlan {
	idAccount: number
	idCategory: number
	idTransactionType: number
	description: string
	totalAmount: number
	months: number
	/** Calendar day, as `yyyy-MM-dd`. */
	purchaseDate: string
	/** Installments paid before registering it here. */
	paidBefore: number
}

/** A purchase in installments. Its dates are calendar days, as `yyyy-MM-dd`. */
export interface installmentPlan {
	id: number
	idAccount: number
	accountName: string
	idCategory: number
	categoryName: string
	description: string
	totalAmount: number
	months: number
	monthlyAmount: number
	purchaseDate: string
	chargedCount: number
	/** What the next months will charge. */
	remainingAmount: number
	/** Null when it is paid. */
	nextChargeDate: string | null
}

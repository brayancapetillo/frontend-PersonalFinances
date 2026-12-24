/**
 * Category types, matching the order seeded in `prisma/seeds/data/categoryType.ts`.
 *
 * This is the ONLY signal the data model has to tell income apart from expense:
 * `transactionType` is seeded as required / optional / not required, which says
 * nothing about the direction of the money. A transaction counts as income when
 * its category belongs to `ECategoryType.Income`, and as an expense otherwise.
 */
export enum ECategoryType {
	Income = 1,
	FixedExpenses,
	VariableExpenses,
	SavingsAndInvestments,
	Debts,
	Home,
	HealthAndWellness,
	Education,
	Pets,
	DonationsAndCharity,
	Taxes,
	LeisureAndVacations,
	Technology
}

/**
 * Whether a category type represents money coming in.
 *
 * @param idCategoryType - Identifier of the category type.
 * @returns {boolean} True when the category type is income.
 */
export function isIncomeCategoryType(idCategoryType: number): boolean {
	return idCategoryType === ECategoryType.Income
}

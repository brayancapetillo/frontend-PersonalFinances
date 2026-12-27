// - Constant's Imports
import { ECategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'

/** Colour of each type of category. All of them read on both themes, and none is the grey of what has no category. */
export const CATEGORY_TYPE_COLORS: Readonly<Record<ECategoryType, string>> = {
	[ECategoryType.Income]: '#12b76a',
	[ECategoryType.FixedExpenses]: '#3b82f6',
	[ECategoryType.VariableExpenses]: '#f97316',
	[ECategoryType.SavingsAndInvestments]: '#0d9488',
	[ECategoryType.Debts]: '#ef4444',
	[ECategoryType.Home]: '#a16207',
	[ECategoryType.HealthAndWellness]: '#ec4899',
	[ECategoryType.Education]: '#4f46e5',
	[ECategoryType.Pets]: '#eab308',
	[ECategoryType.DonationsAndCharity]: '#c026d3',
	[ECategoryType.Taxes]: '#84cc16',
	[ECategoryType.LeisureAndVacations]: '#06b6d4',
	[ECategoryType.Technology]: '#8b5cf6'
}

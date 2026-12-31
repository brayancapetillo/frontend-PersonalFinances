// - Constant's Imports
import { ECategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'

// - Interface's Imports
import { categoryPalette } from '@shared/interfaces/appearance/appearance'

/**
 * Colour of each type of category, in tones that go with each design: `vivid` is
 * read over light surfaces, `bright` over steel and `lavender` goes with Iris.
 * None is the grey of what has no category.
 */
export const CATEGORY_PALETTES: Readonly<Record<categoryPalette, Readonly<Record<ECategoryType, string>>>> = {
	vivid: {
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
	},
	bright: {
		[ECategoryType.Income]: '#3ddc97',
		[ECategoryType.FixedExpenses]: '#5ea8ff',
		[ECategoryType.VariableExpenses]: '#ff9b54',
		[ECategoryType.SavingsAndInvestments]: '#2fd0bd',
		[ECategoryType.Debts]: '#ff7a7a',
		[ECategoryType.Home]: '#d9b26a',
		[ECategoryType.HealthAndWellness]: '#ff86c0',
		[ECategoryType.Education]: '#8f8bff',
		[ECategoryType.Pets]: '#ffd75e',
		[ECategoryType.DonationsAndCharity]: '#e27cf0',
		[ECategoryType.Taxes]: '#b5e655',
		[ECategoryType.LeisureAndVacations]: '#45d6f5',
		[ECategoryType.Technology]: '#b49bff'
	},
	lavender: {
		[ECategoryType.Income]: '#2fc7ab',
		[ECategoryType.FixedExpenses]: '#5a55f0',
		[ECategoryType.VariableExpenses]: '#9a9bf8',
		[ECategoryType.SavingsAndInvestments]: '#3cc0e2',
		[ECategoryType.Debts]: '#f0708f',
		[ECategoryType.Home]: '#c58af2',
		[ECategoryType.HealthAndWellness]: '#ff97c4',
		[ECategoryType.Education]: '#5a8bf5',
		[ECategoryType.Pets]: '#f2b062',
		[ECategoryType.DonationsAndCharity]: '#d06be0',
		[ECategoryType.Taxes]: '#9cc255',
		[ECategoryType.LeisureAndVacations]: '#36a5f2',
		[ECategoryType.Technology]: '#7f63ea'
	}
}

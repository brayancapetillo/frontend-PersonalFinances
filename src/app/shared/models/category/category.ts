// -Model's Imports
import { categoryType } from '@shared/models/categoryType/categoryType'

export interface category {
	id: number
	name: string
	idCategoryType: number
	/** Who created it; null in the ones everybody has. */
	idUser?: number | null
	categoryType?: categoryType
}

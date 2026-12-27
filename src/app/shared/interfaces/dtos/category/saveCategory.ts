import { category } from '@shared/models/category/category'

/** What the user decides about a category of their own. */
export type saveCategory = Pick<category, 'name' | 'idCategoryType'>

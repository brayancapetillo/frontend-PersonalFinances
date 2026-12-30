// - Interface's Imports
import { conceptUse } from '@shared/interfaces/dtos/transaction/concept'

// - Util's Imports
import { toPlainText } from '@shared/utils/format/plainText'

/** Suggestions shown at once: the rest appear by typing. */
const MAX_SUGGESTIONS: number = 8

/** What can be read of a movement. The concept is missing in the copies taken before there were concepts. */
interface namedMovement {
	concept?: string
	description: string
}

/**
 * A concept without the spaces that are left over.
 *
 * @param {string | null} [concept] - Concept as it was written.
 * @returns {string} Empty when there is none.
 */
export const tidyConcept = (concept?: string | null): string => (concept ?? '').replace(/\s+/g, ' ').trim()

/**
 * What identifies a concept: "Tacos", "tacos " and "TÁCOS" are the same one.
 * The API compares them with this same rule.
 *
 * @param {string | null} [concept] - Concept as it was written.
 * @returns {string}
 */
export const conceptKey = (concept?: string | null): string => toPlainText(tidyConcept(concept).normalize('NFC'))

/**
 * What a movement is called in the lists: its concept, or its note when nobody
 * said what it was.
 *
 * @param {namedMovement} movement - The movement.
 * @returns {string} Empty when it has neither.
 */
export const movementName = ({ concept, description }: namedMovement): string => tidyConcept(concept) || description.trim()

/**
 * The note of a movement, when it is not already its name.
 *
 * @param {namedMovement} movement - The movement.
 * @returns {string}
 */
export const movementNote = ({ concept, description }: namedMovement): string => (tidyConcept(concept) === '' ? '' : description.trim())

/**
 * The concepts worth offering for what is typed, the most used first and,
 * before them, the ones that start the same way.
 *
 * @param {conceptUse[]} concepts - The ones the user has, the most used first.
 * @param {string} typed - What is written so far.
 * @param {number | null} idCategory - Category of the movement; null offers the ones of all of them.
 * @returns {string[]} Without repeating any.
 */
export const suggestConcepts = (concepts: conceptUse[], typed: string, idCategory: number | null): string[] => {
	const key: string = conceptKey(typed)
	const names = new Map<string, string>()

	for (const item of concepts) {
		const itemKey: string = conceptKey(item.concept)
		if ((idCategory === null || item.idCategory === idCategory) && itemKey.includes(key) && !names.has(itemKey)) names.set(itemKey, item.concept)
	}
	const startsAlike = ([itemKey]: [string, string]): number => (itemKey.startsWith(key) ? 0 : 1)

	return Array.from(names.entries())
		.sort((first, second) => startsAlike(first) - startsAlike(second))
		.slice(0, MAX_SUGGESTIONS)
		.map(([, name]) => name)
}

/**
 * A concept with the spelling it already has in its category, so "tacos" does
 * not end up written in two ways.
 *
 * @param {conceptUse[]} concepts - The ones the user has.
 * @param {string | null} concept - What was written.
 * @param {number} idCategory - Category of the movement.
 * @returns {string}
 */
export const knownConcept = (concepts: conceptUse[], concept: string | null, idCategory: number): string => {
	const key: string = conceptKey(concept)

	return concepts.find((item: conceptUse) => item.idCategory === idCategory && conceptKey(item.concept) === key)?.concept ?? tidyConcept(concept)
}

/**
 * The concepts of some movements, each one once in its category, as the API
 * lists them.
 *
 * @param {T[]} movements - The movements.
 * @returns {conceptUse[]} The most used first.
 */
export const conceptsOf = <T extends namedMovement & { idCategory: number; transactionDate: string }>(movements: T[]): conceptUse[] => {
	const concepts = new Map<string, conceptUse>()

	for (const { idCategory, concept, transactionDate } of movements) {
		const name: string = tidyConcept(concept)
		if (name === '') continue

		const key: string = `${idCategory}:${conceptKey(name)}`
		const { uses = 0, lastUsed = '' }: Partial<conceptUse> = concepts.get(key) ?? {}
		concepts.set(key, {
			idCategory,
			concept: concepts.get(key)?.concept ?? name,
			uses: uses + 1,
			lastUsed: transactionDate > lastUsed ? transactionDate : lastUsed
		})
	}

	return Array.from(concepts.values()).sort((first, second) => second.uses - first.uses || second.lastUsed.localeCompare(first.lastUsed))
}

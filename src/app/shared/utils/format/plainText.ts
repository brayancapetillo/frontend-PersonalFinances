/**
 * Lower case and without accents, one character for each one of the text, so a
 * position in one of them is the same in the other.
 *
 * @param {string} text - Text to normalise.
 * @returns {string}
 */
export const toPlainText = (text: string): string =>
	Array.from({ length: text.length }, (_: unknown, index: number) => {
		const plain: string = text[index]
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()

		return plain.length === 1 ? plain : text[index]
	}).join('')

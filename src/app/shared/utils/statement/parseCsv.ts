const DELIMITERS: readonly string[] = [',', ';', '\t', '|']

/**
 * Rows of a text separated by a character. The quotes protect the separators,
 * the line breaks and, doubled, the quotes themselves.
 *
 * @param {string} text - Content of the file.
 * @param {string} delimiter - What separates the cells.
 * @returns {string[][]}
 */
const split = (text: string, delimiter: string): string[][] => {
	const rows: string[][] = []
	let row: string[] = []
	let cell: string = ''
	let isQuoted: boolean = false

	for (let index: number = 0; index < text.length; index++) {
		const letter: string = text[index]

		if (isQuoted) {
			if (letter !== '"') cell += letter
			else if (text[index + 1] === '"') cell += text[++index]
			else isQuoted = false
		} else if (letter === '"' && cell.trim() === '') {
			isQuoted = true
			cell = ''
		} else if (letter === delimiter) {
			row.push(cell.trim())
			cell = ''
		} else if (letter === '\n') {
			rows.push([...row, cell.trim()])
			row = []
			cell = ''
		} else cell += letter
	}

	return [...rows, [...row, cell.trim()]].filter((item: string[]) => item.some((value: string) => value !== ''))
}

/**
 * Rows of a CSV file. Banks do not agree on the separator, so it takes the one
 * that gives more rows with the same number of cells.
 *
 * @param {string} text - Content of the file.
 * @returns {string[][]}
 */
export const parseCsv = (text: string): string[][] => {
	const content: string = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')

	const [best] = DELIMITERS.map((delimiter: string) => {
		const rows: string[][] = split(content, delimiter)
		const widths = new Map<number, number>()
		for (const { length } of rows) if (length > 1) widths.set(length, (widths.get(length) ?? 0) + 1)

		return { rows, score: Math.max(0, ...Array.from(widths, ([width, count]: [number, number]) => count * 100 + width)) }
	}).sort((first, second) => second.score - first.score)

	return best.rows
}

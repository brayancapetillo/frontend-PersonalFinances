/** Words that add up inside a number, in Spanish and in English. */
const NUMBER_WORDS: Record<string, number> = {
	cero: 0,
	un: 1,
	uno: 1,
	una: 1,
	dos: 2,
	tres: 3,
	cuatro: 4,
	cinco: 5,
	seis: 6,
	siete: 7,
	ocho: 8,
	nueve: 9,
	diez: 10,
	once: 11,
	doce: 12,
	trece: 13,
	catorce: 14,
	quince: 15,
	dieciseis: 16,
	diecisiete: 17,
	dieciocho: 18,
	diecinueve: 19,
	veinte: 20,
	veintiun: 21,
	veintiuno: 21,
	veintiuna: 21,
	veintidos: 22,
	veintitres: 23,
	veinticuatro: 24,
	veinticinco: 25,
	veintiseis: 26,
	veintisiete: 27,
	veintiocho: 28,
	veintinueve: 29,
	treinta: 30,
	cuarenta: 40,
	cincuenta: 50,
	sesenta: 60,
	setenta: 70,
	ochenta: 80,
	noventa: 90,
	cien: 100,
	ciento: 100,
	doscientos: 200,
	trescientos: 300,
	cuatrocientos: 400,
	quinientos: 500,
	seiscientos: 600,
	setecientos: 700,
	ochocientos: 800,
	novecientos: 900,
	zero: 0,
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	thirteen: 13,
	fourteen: 14,
	fifteen: 15,
	sixteen: 16,
	seventeen: 17,
	eighteen: 18,
	nineteen: 19,
	twenty: 20,
	thirty: 30,
	forty: 40,
	fifty: 50,
	sixty: 60,
	seventy: 70,
	eighty: 80,
	ninety: 90
}

/** Words that multiply what was said before them. */
const MULTIPLIERS: Record<string, number> = { hundred: 100, mil: 1000, thousand: 1000 }

/** Words that join two parts of a number: `treinta y cinco`, `one hundred and five`. */
const JOINERS: ReadonlySet<string> = new Set(['y', 'and'])

/** They are also articles: alone, `un café` is not a 1. */
const ARTICLES: ReadonlySet<string> = new Set(['un', 'una', 'uno', 'one'])

/** A number found in a text, and where. */
export interface spokenNumber {
	value: number
	start: number
	end: number
}

/** A word of a text, and where it is. */
interface word {
	text: string
	start: number
	end: number
}

/**
 * How much a word is worth inside a number.
 *
 * @param {string} text - The word.
 * @returns {number | undefined} Nothing when it is not part of a number.
 */
const valueOf = (text: string): number | undefined => {
	if (/^\d+$/.test(text)) return Number(text)

	return NUMBER_WORDS[text.replace(/ient[ao]s$/, 'ientos')]
}

/**
 * The number that begins in a word, as long as it can be.
 *
 * @param {word[]} words - Words of the text.
 * @param {number} from - Where it begins.
 * @returns {{ value: number, length: number } | null}
 */
const readNumber = (words: word[], from: number): { value: number; length: number } | null => {
	let total: number = 0
	let part: number | null = null
	let length: number = 0

	for (let index: number = from; index < words.length; index++) {
		const text: string = words[index].text
		const value: number | undefined = valueOf(text)
		const multiplier: number | undefined = MULTIPLIERS[text]

		if (multiplier !== undefined) {
			if (multiplier === 1000) {
				if (total > 0) break
				total = (part ?? 1) * multiplier
				part = null
			} else {
				if (part === null) break
				part *= multiplier
			}
			length = index - from + 1
			continue
		}

		if (value !== undefined) {
			// Each part is smaller than the one before: "veinte treinta" are two numbers
			const room: number = part === null ? Infinity : part % 100 === 0 && part > 0 ? 100 : part >= 20 && part % 10 === 0 ? 10 : 0
			if (value >= room) break
			part = (part ?? 0) + value
			length = index - from + 1
			continue
		}

		// A joiner only counts with a number at both sides
		if (length === 0 || !JOINERS.has(text) || words[index + 1] === undefined || valueOf(words[index + 1].text) === undefined) break
	}

	return length === 0 ? null : { value: total + (part ?? 0), length }
}

/**
 * Every number of a text, written with figures or with words.
 *
 * @param {string} text - Plain text: lower case and without accents.
 * @returns {spokenNumber[]}
 */
export const findNumbers = (text: string): spokenNumber[] => {
	const words: word[] = Array.from(
		text.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?(?!\d)|\d+|[a-z]+/g),
		(match: RegExpMatchArray) => ({
			text: match[0],
			start: match.index ?? 0,
			end: (match.index ?? 0) + match[0].length
		})
	)
	const numbers: spokenNumber[] = []

	for (let index: number = 0; index < words.length; index++) {
		const { text: first, start, end } = words[index]

		if (/^\d.*[.,]/.test(first)) {
			const value: number = Number(/,\d{3}/.test(first) ? first.replace(/,/g, '') : first.replace(',', '.'))
			const isThousands: boolean = MULTIPLIERS[words[index + 1]?.text] === 1000
			numbers.push({ value: isThousands ? value * 1000 : value, start, end: isThousands ? words[index + 1].end : end })
			if (isThousands) index++
			continue
		}

		const found: { value: number; length: number } | null = readNumber(words, index)
		if (found === null || (found.length === 1 && ARTICLES.has(first))) continue

		numbers.push({ value: found.value, start, end: words[index + found.length - 1].end })
		index += found.length - 1
	}

	return numbers
}

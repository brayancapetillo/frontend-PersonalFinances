// - Constant's Imports
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'
import { CATEGORY_WORDS } from '@shared/constants/global/voice/categoryWords'
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Interface's Imports
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Util's Imports
import { toPlainText } from '@shared/utils/format/plainText'
import { roundMoney } from '@shared/utils/format/money'
import { findNumbers, spokenNumber } from './spokenNumber'

/** What the text can refer to. */
export interface spokenContext {
	categories: category[]
	accounts: Account[]
	today: Date
}

/** A piece of the text that already said what it had to say. */
type span = [start: number, end: number]

const WEEKDAYS: readonly RegExp[] = [
	/domingo|sunday/,
	/lunes|monday/,
	/martes|tuesday/,
	/miercoles|wednesday/,
	/jueves|thursday/,
	/viernes|friday/,
	/sabado|saturday/
]

const MONTHS: readonly RegExp[] = [
	/enero|january/,
	/febrero|february/,
	/marzo|march/,
	/abril|april/,
	/mayo|may/,
	/junio|june/,
	/julio|july/,
	/agosto|august/,
	/septiembre|september/,
	/octubre|october/,
	/noviembre|november/,
	/diciembre|december/
]

const anyOf = (expressions: readonly RegExp[]): string => expressions.map((item: RegExp) => item.source).join('|')

const INCOME: RegExp =
	/\b(me (pagaron|depositaron|dieron|transfirieron|devolvieron)|recibi|cobre|gane|ingreso|ingresaron|i (got|received|earned)|got paid|income)\b/
const EXPENSE: RegExp = /\b(gaste|pague|compre|gasto|pago|spent|paid|bought|expense)\b/

/** What comes right after an amount. */
const CURRENCY: RegExp = /^\s*(pesos?|mxn|dolar(?:es)?|usd|euros?|dollars?|bucks|varos?)\b/
const CENTS: RegExp = /^\s*(?:con|y|and)?\s*(\d{1,2})\s*(centavos?|cents?)\b/

/** Words that say what is being done, not what it was. */
const VERBS: RegExp =
	/^(?:(?:hoy|ayer|yesterday|today)\s+)?(?:(?:registra(?:r)?|agrega(?:r)?|anota(?:r)?|add|record)\s+)?(?:(?:un|una|an|a)\s+)?(?:gast(?:e|o)|pag(?:ue|o)|compre|ingreso|recibi|cobre|gane|me (?:pagaron|depositaron|dieron|transfirieron|devolvieron)|i (?:spent|paid|bought|got|received|earned)|spent|paid|bought|got paid|expense|income)\b/
const EDGE_WORDS: RegExp =
	/^(?:de|del|en|por|para|con|el|la|los|las|un|una|al|a|y|for|on|in|at|with|from|the|an|and|of|my|mi|unos|unas|,|\.|\s)+(?=\s|$)|\s(?:de|del|en|por|para|con|el|la|los|las|al|a|y|for|on|in|at|with|from|the|and|of|my|mi)$/

const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/**
 * The day the text talks about, never to come. Today when it says nothing.
 *
 * @param {string} text - Plain text.
 * @param {Date} today - Current day.
 * @returns {{ date: Date, spans: span[] }}
 */
const readDate = (text: string, today: Date): { date: Date; spans: span[] } => {
	const day: Date = startOfDay(today)
	const ago = (days: number): Date => new Date(day.getFullYear(), day.getMonth(), day.getDate() - days)
	const spanOf = (match: RegExpMatchArray): span[] => [[match.index ?? 0, (match.index ?? 0) + match[0].length]]

	const relative: RegExpMatchArray | null = text.match(/\b(antier|anteayer|antes de ayer|the day before yesterday|ayer|yesterday|hoy|today)\b/)
	if (relative !== null) {
		const days: number = /^(hoy|today)$/.test(relative[1]) ? 0 : /^(ayer|yesterday)$/.test(relative[1]) ? 1 : 2

		return { date: ago(days), spans: spanOf(relative) }
	}

	const elapsed: RegExpMatchArray | null = text.match(
		/\bhace (\d{1,2}|un|una|dos|tres|cuatro|cinco|seis) (dias?|semanas?)\b|\b(\d{1,2}|a|one|two|three) (days?|weeks?) ago\b/
	)
	if (elapsed !== null) {
		const count: string = elapsed[1] ?? elapsed[3]
		const number: number = /^(a|one)$/.test(count) ? 1 : /^\d+$/.test(count) ? Number(count) : (findNumbers(count)[0]?.value ?? 1)

		return { date: ago(number * (/^(semana|week)/.test(elapsed[2] ?? elapsed[4]) ? 7 : 1)), spans: spanOf(elapsed) }
	}

	const spanish: RegExpMatchArray | null = text.match(new RegExp(`\\b(?:el (?:dia )?)?(\\d{1,2}) de (${anyOf(MONTHS)})\\b`))
	const english: RegExpMatchArray | null = text.match(new RegExp(`\\b(?:on )?(${anyOf(MONTHS)}) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b`))
	if (spanish !== null || english !== null) {
		const [number, name]: [number, string] = spanish !== null ? [Number(spanish[1]), spanish[2]] : [Number(english?.[2]), String(english?.[1])]
		const month: number = MONTHS.findIndex((item: RegExp) => item.test(name))
		const date: Date = new Date(day.getFullYear(), month, number)
		if (date > day) date.setFullYear(day.getFullYear() - 1)
		if (date.getMonth() === month) return { date, spans: spanOf((spanish ?? english) as RegExpMatchArray) }
	}

	const monthDay: RegExpMatchArray | null = text.match(
		/\bel (?:dia )?(\d{1,2})(?=\s|$|,|\.)(?!\s*(?:pesos?|mil|dolar|euros?))|\bon the (\d{1,2})(?:st|nd|rd|th)\b/
	)
	if (monthDay !== null) {
		const number: number = Number(monthDay[1] ?? monthDay[2])
		const isPast: boolean = number <= day.getDate()
		const date: Date = new Date(day.getFullYear(), day.getMonth() - (isPast ? 0 : 1), number)
		if (date.getDate() === number) return { date, spans: spanOf(monthDay) }
	}

	const weekday: RegExpMatchArray | null = text.match(new RegExp(`\\b(?:(?:el|este|on|last)\\s+)?(?:${anyOf(WEEKDAYS)})(?: pasado)?\\b`))
	if (weekday !== null) {
		const index: number = WEEKDAYS.findIndex((item: RegExp) => item.test(weekday[0]))

		return { date: ago((day.getDay() - index + 7) % 7 || 7), spans: spanOf(weekday) }
	}

	return { date: day, spans: [] }
}

/**
 * The amount: the number that comes with a currency, or the only ones left
 * after taking out the date.
 *
 * @param {string} text - Plain text.
 * @param {span[]} taken - Pieces that are something else.
 * @returns {{ amount: number | null, spans: span[] }}
 */
const readAmount = (text: string, taken: span[]): { amount: number | null; spans: span[] } => {
	const candidates: spokenNumber[] = findNumbers(text).filter(
		({ value, start, end }: spokenNumber) => value > 0 && taken.every(([from, to]: span) => end <= from || start >= to)
	)
	const hasCurrency = ({ start, end }: spokenNumber): boolean => CURRENCY.test(text.slice(end)) || /\$\s*$/.test(text.slice(0, start))
	// Without a currency, the largest: "dos cafés 90"
	const chosen: spokenNumber | undefined =
		candidates.find(hasCurrency) ?? [...candidates].sort((first: spokenNumber, second: spokenNumber) => second.value - first.value)[0]
	if (chosen === undefined) return { amount: null, spans: [] }

	const start: number = text.slice(0, chosen.start).replace(/\$\s*$/, '').length
	let end: number = chosen.end + (CURRENCY.exec(text.slice(chosen.end))?.[0].length ?? 0)
	const cents: RegExpExecArray | null = CENTS.exec(text.slice(end))
	if (cents !== null) end += cents[0].length

	return { amount: roundMoney(chosen.value + Number(cents?.[1] ?? 0) / 100), spans: [[start, end]] }
}

/**
 * Where a name is in the text, as whole words.
 *
 * @param {string} text - Plain text.
 * @param {string} name - Name to look for.
 * @returns {span | null}
 */
const find = (text: string, name: string): span | null => {
	const plain: string = toPlainText(name).trim()
	if (plain.length < 2) return null

	const match: RegExpExecArray | null = new RegExp(`(?<![a-z0-9])${plain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).exec(text)

	return match === null ? null : [match.index, match.index + match[0].length]
}

/**
 * The category a text talks about. The ones of the user go first; then, the one
 * that is named earlier, since what comes after are details: `UBER VIAJE`.
 *
 * @param {string} text - Any text, such as what was said or a line of a bank.
 * @param {category[]} categories - Categories to choose from.
 * @returns {number | null}
 */
export const findCategory = (text: string, categories: category[]): number | null => {
	const plain: string = toPlainText(text)
	const words = new Map<string, readonly string[]>(Object.entries(CATEGORY_WORDS).map(([name, list]) => [catalogLabel(name), list]))
	const isOwn = (item: category): boolean => typeof item.idUser === 'number'

	const [best] = categories
		.flatMap((item: category) =>
			[item.name, ...(isOwn(item) ? [] : (words.get(item.name) ?? []))].flatMap((name: string) => {
				const place: span | null = find(plain, name)

				return place === null ? [] : [{ item, start: place[0], length: place[1] - place[0] }]
			})
		)
		.sort((first, second) => Number(isOwn(second.item)) - Number(isOwn(first.item)) || first.start - second.start || second.length - first.length)

	return best?.item.id ?? null
}

/**
 * The categories on the side the text talks about: money in or money out. All
 * of them when it does not say.
 *
 * @param {string} text - Plain text.
 * @param {category[]} categories - Categories of the user.
 * @returns {category[]}
 */
const sideOf = (text: string, categories: category[]): category[] => {
	const [isIncome, isExpense]: [boolean, boolean] = [INCOME.test(text), EXPENSE.test(text)]

	return isIncome === isExpense ? categories : categories.filter((item: category) => isIncomeCategoryType(item.idCategoryType) === isIncome)
}

/**
 * The account, by its name, its bank or its type. When two of them fit the
 * same, neither: a wrong account is worse than an empty one.
 *
 * @param {string} text - Plain text.
 * @param {Account[]} accounts - Accounts of the user.
 * @returns {{ idAccount: number | null, spans: span[] }}
 */
const readAccount = (text: string, accounts: Account[]): { idAccount: number | null; spans: span[] } => {
	const phrase = (place: span): span => {
		const before: string = text.slice(0, place[0])
		const intro: string =
			/(?:\s|^)(?:(?:con|en|de|desde|a|with|on|in|from|to)\s+)?(?:(?:la|el|mi|my|the)\s+)?(?:(?:tarjeta|cuenta|card|account)\s+)?(?:(?:de|del|of)\s+)?$/.exec(
				before
			)?.[0] ?? ''
		const outro: string = /^\s+(?:card|account)\b/.exec(text.slice(place[1]))?.[0] ?? ''

		return [place[0] - intro.length, place[1] + outro.length]
	}
	const types: Array<[RegExp, EAccountType]> = [
		[/\b(efectivo|cash)\b/, EAccountType.cash],
		[/\b(vales?(?: de despensa)?|(?:meal |food )?vouchers?)\b/, EAccountType.voucher],
		[/\b((?:tarjeta de )?credito|credit(?: card)?)\b/, EAccountType.Credit],
		[/\b((?:tarjeta de )?debito|debit(?: card)?)\b/, EAccountType.Debit]
	]
	const ways: Array<(account: Account) => span | null> = [
		(account: Account) => find(text, account.name),
		(account: Account) => (account.bank === undefined ? null : find(text, account.bank.name)),
		(account: Account) => {
			const match: RegExpExecArray | null = types.find(([, type]) => type === account.idAccountType)?.[0].exec(text) ?? null

			return match === null ? null : [match.index, match.index + match[0].length]
		}
	]

	for (const way of ways) {
		const found = accounts.flatMap((account: Account) => {
			const place: span | null = way(account)

			return place === null ? [] : [{ account, place }]
		})
		const longest: number = Math.max(...found.map(({ place }) => place[1] - place[0]))
		const best = found.filter(({ place }) => place[1] - place[0] === longest)
		if (best.length === 1) return { idAccount: best[0].account.id, spans: [phrase(best[0].place)] }
	}

	return { idAccount: accounts.length === 1 ? accounts[0].id : null, spans: [] }
}

/**
 * What is left of the text, without what is already in the other fields.
 *
 * @param {string} text - The text as it was said.
 * @param {span[]} taken - Pieces to leave out.
 * @returns {string}
 */
const readConcept = (text: string, taken: span[]): string => {
	const rest: string = Array.from(text, (letter: string, index: number) =>
		taken.some(([start, end]: span) => index >= start && index < end) ? ' ' : letter
	)
		.join('')
		.replace(/\s+/g, ' ')
		.trim()
	let concept: string = rest.slice(VERBS.exec(toPlainText(rest))?.[0].length ?? 0).trim()

	for (let match = EDGE_WORDS.exec(toPlainText(concept)); match !== null; match = EDGE_WORDS.exec(toPlainText(concept))) {
		concept = (match.index === 0 ? concept.slice(match[0].length) : concept.slice(0, match.index)).trim()
	}
	concept = concept.replace(/^[\s,.;]+|[\s,.;]+$/g, '')

	return (concept.charAt(0).toUpperCase() + concept.slice(1)).slice(0, FIELD_LIMITS.name).trim()
}

/**
 * Reads a transaction from what somebody said: `gasté 250 pesos en el súper con
 * la tarjeta Banorte ayer`. What it cannot tell stays empty, so the user fills
 * it in before saving.
 *
 * @param {string} spoken - What was said, in Spanish or in English.
 * @param {spokenContext} context - Categories and accounts of the user.
 * @returns {transactionDraft}
 */
export const readTransaction = (spoken: string, { categories, accounts, today }: spokenContext): transactionDraft => {
	const text: string = toPlainText(spoken)
	const { date, spans: dates } = readDate(text, today)
	const { idAccount, spans: accountSpans } = readAccount(text, accounts)
	const { amount, spans: amounts } = readAmount(text, [...dates, ...accountSpans])

	return {
		amount,
		idCategory: findCategory(text, sideOf(text, categories)),
		idAccount,
		date,
		concept: readConcept(spoken, [...dates, ...amounts, ...accountSpans])
	}
}

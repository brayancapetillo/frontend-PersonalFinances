import english from './messages.en.json'
import spanish from './messages.json'

describe('translations', () => {
	const source: Record<string, string> = spanish.translations
	const translated: Record<string, string> = english.translations

	/** The values a text carries, like `{$PH}`. */
	const placeholders = (text: string): string[] => (text.match(/\{\$\w+\}/g) ?? []).sort()

	it('should have every text in English, without leftovers', () => {
		expect(Object.keys(source).filter((id: string) => !translated[id])).toEqual([])
		expect(Object.keys(translated).filter((id: string) => source[id] === undefined)).toEqual([])
	})

	it('should keep the values each text carries', () => {
		const broken: string[] = Object.keys(source).filter((id: string) => placeholders(source[id]).join() !== placeholders(translated[id] ?? '').join())

		expect(broken.map((id: string) => source[id])).toEqual([])
	})
})

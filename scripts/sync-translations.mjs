/**
 * Puts `messages.en.json` in step with the texts of the application, which
 * `ng extract-i18n` has just written in `messages.json`.
 *
 * What is translated stays, what is no longer used goes, and what is new takes
 * the translation of the same text elsewhere or is left empty. It ends with an
 * error while something is empty, and lists it.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const SOURCE = 'src/locale/messages.json'
const TARGET = 'src/locale/messages.en.json'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** Puts the spaces a text has around it on its translation. */
const spaced = (source, text) => source.match(/^\s*/)[0] + text.trim() + source.match(/\s*$/)[0]

const source = read(SOURCE).translations
const current = read(TARGET).translations

// The same text can have two identifiers: one of them with a space around it
const byText = new Map(
	Object.entries(source)
		.filter(([id]) => current[id])
		.map(([id, text]) => [text.trim(), current[id]])
)

const translations = Object.fromEntries(
	Object.entries(source).map(([id, text]) => {
		const translation = current[id] || byText.get(text.trim()) || ''

		return [id, translation === '' ? '' : spaced(text, translation)]
	})
)

writeFileSync(TARGET, `${JSON.stringify({ locale: 'en-US', translations }, null, 2)}\n`)

const missing = Object.keys(translations).filter((id) => translations[id] === '')

if (missing.length > 0) {
	console.error(`Faltan ${missing.length} textos por traducir en ${TARGET}:`)
	for (const id of missing) console.error(`  ${id}: ${source[id].trim()}`)
	process.exit(1)
}

console.log(`${Object.keys(translations).length} textos traducidos.`)

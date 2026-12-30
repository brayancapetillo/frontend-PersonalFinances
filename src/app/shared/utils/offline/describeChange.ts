// - Constant's Imports
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'

// - Interface's Imports
import { changeMethod, financesSnapshot, pendingOperation } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'
import { categoryLabels, labelsOf } from '@shared/utils/offline/totals'

type changeTitles = Partial<Record<changeMethod, string>>

/** What each change is called, by the first part of its path. */
const TITLES: Record<string, changeTitles> = {
	transaction: { POST: $localize`Movimiento nuevo`, PUT: $localize`Movimiento editado`, DELETE: $localize`Movimiento eliminado` },
	transfer: { POST: $localize`Transferencia nueva`, DELETE: $localize`Transferencia eliminada` },
	account: { POST: $localize`Cuenta nueva`, PUT: $localize`Cuenta editada`, DELETE: $localize`Cuenta eliminada` },
	category: { POST: $localize`Categoría nueva`, PUT: $localize`Categoría editada`, DELETE: $localize`Categoría eliminada` },
	budget: { POST: $localize`Presupuesto nuevo`, PUT: $localize`Presupuesto editado`, DELETE: $localize`Presupuesto eliminado` },
	goal: { POST: $localize`Meta nueva`, PUT: $localize`Meta editada`, DELETE: $localize`Meta eliminada` },
	scheduledJob: { POST: $localize`Programado nuevo`, PUT: $localize`Programado editado`, DELETE: $localize`Programado eliminado` }
}

/** The ones that change a part of something. */
const PART_TITLES: Record<string, string> = {
	receipt: $localize`Foto del ticket`,
	contribution: $localize`Movimiento de una meta`
}

/** What can be read of anything that changes. */
interface changedItem {
	name?: string
	concept?: string
	description?: string
	amount?: number
	idCategory?: number
	idFromAccount?: number
	idToAccount?: number
}

/**
 * Says in words what a change does, for the list of the ones waiting. It is
 * written down when the change is made: later what it changed may be gone.
 *
 * @param {Pick<pendingOperation, 'method' | 'path' | 'body'>} change - The change.
 * @param {financesSnapshot} snapshot - The copy, before the change.
 * @returns {Pick<pendingOperation, 'title' | 'detail'>}
 */
export const describeChange = (
	{ method, path, body }: Pick<pendingOperation, 'method' | 'path' | 'body'>,
	snapshot: financesSnapshot
): Pick<pendingOperation, 'title' | 'detail'> => {
	const [kind, id, part]: string[] = path.split('/')
	const lists: Record<string, (changedItem & { id: number })[]> = {
		transaction: snapshot.transactions,
		transfer: snapshot.transfers,
		account: snapshot.accounts,
		category: snapshot.categories,
		budget: snapshot.budgets,
		goal: snapshot.goals,
		scheduledJob: snapshot.jobs
	}
	const item: changedItem = { ...lists[kind]?.find((entry) => entry.id === Number(id)), ...body }

	return { title: PART_TITLES[part] ?? TITLES[kind]?.[method] ?? '', detail: detailOf(item, snapshot) }
}

/**
 * @param {changedItem} item - What changes.
 * @param {financesSnapshot} snapshot - The copy.
 * @returns {string} Its name and its amount, when it has them.
 */
const detailOf = (
	{ name, concept, description, amount, idCategory, idFromAccount, idToAccount }: changedItem,
	snapshot: financesSnapshot
): string => {
	const accountName = (id?: number): string => snapshot.accounts.find((account) => account.id === id)?.name ?? '—'
	const { categoryName, isOwnCategory }: categoryLabels = labelsOf(snapshot.categories, idCategory ?? 0)

	const subject: string | undefined =
		idFromAccount !== undefined
			? `${accountName(idFromAccount)} → ${accountName(idToAccount)}`
			: name || concept || description || (idCategory === undefined ? undefined : isOwnCategory ? categoryName : catalogLabel(categoryName))

	return [subject, amount === undefined ? undefined : formatMoney(Math.abs(Number(amount)))].filter(Boolean).join(' · ')
}

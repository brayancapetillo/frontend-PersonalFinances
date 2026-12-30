// - Interface's Imports
import { pendingOperation } from '@shared/interfaces/offline/offline'

/** What the user can do about each reason of the server not to accept a change. */
const REFUSAL_TEXTS: Record<string, string> = {
	'it needs another change': $localize`Depende de otro cambio que no se aceptó.`,
	'account not found': $localize`La cuenta ya no existe.`,
	'category not found': $localize`La categoría ya no existe.`,
	'transaction not found': $localize`El movimiento ya no existe.`,
	'goal not found': $localize`La meta ya no existe.`,
	'budget not found': $localize`El presupuesto ya no existe.`,
	'account number is already registered': $localize`Ya hay una cuenta con ese número.`,
	'the account has movements': $localize`La cuenta tiene movimientos. Archívala en lugar de eliminarla.`,
	'the account has scheduled movements': $localize`La cuenta tiene programados o compras a meses. Páusalos primero.`,
	'the category is in use': $localize`La categoría está en uso.`,
	'a category with that name already exists': $localize`Ya hay una categoría con ese nombre.`,
	'a goal with that name already exists': $localize`Ya hay una meta con ese nombre.`,
	'category is already budgeted for that period': $localize`Esa categoría ya tiene un presupuesto en ese periodo.`,
	'the contribution exceeds the target amount': $localize`Supera lo que falta para la meta.`,
	'the goal cannot hold a negative balance': $localize`La meta no puede quedar en menos de cero.`,
	'the goal follows an account': $localize`La meta sigue a una cuenta y cambia con ella.`,
	'goal movement not found': $localize`El movimiento ya no existe.`
}

const UNCERTAIN: string = $localize`Tu servidor se apagó a la mitad y puede que ya esté registrado. Revísalo antes de enviarlo otra vez.`

/**
 * Why a change was not accepted, in words.
 *
 * @param {pendingOperation} operation - The change.
 * @returns {string}
 */
export const refusalText = ({ refusal = '', isUncertain }: pendingOperation): string => {
	if (isUncertain === true) return UNCERTAIN

	return REFUSAL_TEXTS[refusal.toLowerCase()] ?? $localize`Tu servidor no lo aceptó. Revisa sus datos y regístralo de nuevo.`
}

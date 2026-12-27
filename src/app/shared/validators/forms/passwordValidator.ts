// - Forms Angular Imports
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms'

/** Shortest password accepted. */
const PASSWORD_MIN_LENGTH: number = 8

/** Characters that count as a symbol, ready to go between brackets in an expression. */
const PASSWORD_SYMBOLS: string = '@$!%*?&^#_+=~.-'

const SYMBOL: RegExp = new RegExp(`[${PASSWORD_SYMBOLS}]`)
const ALLOWED_ONLY: RegExp = new RegExp(`^[A-Za-z\\d${PASSWORD_SYMBOLS}]+$`)

/** One requirement of a new password and whether what is typed meets it. */
export interface passwordRule {
	label: string
	isMet: boolean
}

/**
 * What a new password must have, checked against what is typed.
 *
 * @param {string} password - What is typed so far.
 * @returns {passwordRule[]}
 */
export const passwordRules = (password: string): passwordRule[] => [
	{ label: $localize`Al menos ${PASSWORD_MIN_LENGTH} caracteres`, isMet: password.length >= PASSWORD_MIN_LENGTH },
	{ label: $localize`Una mayúscula y una minúscula`, isMet: /[A-Z]/.test(password) && /[a-z]/.test(password) },
	{ label: $localize`Un número`, isMet: /\d/.test(password) },
	{ label: $localize`Un símbolo, como # ! . o -`, isMet: SYMBOL.test(password) },
	{ label: $localize`Sin espacios, acentos ni ñ`, isMet: ALLOWED_ONLY.test(password) }
]

export const passwordValidator = (control: AbstractControl): ValidationErrors | null => {
	const value = control.value

	if (!passwordRules(value ?? '').every((rule: passwordRule) => rule.isMet)) {
		return { passwordValidator: true }
	}

	return null
}

export const passwordMatchValidator: ValidatorFn = (
	formGroupControl: AbstractControl<{ password: string; confirmPassword: string }>
): ValidationErrors | null => {
	const password: string = formGroupControl.value.password
	const confirmPassword: string = formGroupControl.value.confirmPassword

	return password !== confirmPassword ? { passwordMatchValidator: true } : null
}

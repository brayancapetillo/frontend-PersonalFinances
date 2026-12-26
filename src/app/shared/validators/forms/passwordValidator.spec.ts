// - Angular Imports
import { FormControl } from '@angular/forms'

// - Validator's Imports
import { passwordValidator } from './passwordValidator'

describe('passwordValidator', () => {
	it('should accept every symbol of the list', () => {
		for (const symbol of '@$!%*?&^#_+=~.-') {
			expect(passwordValidator(new FormControl(`Abcdef1${symbol}`)))
				.withContext(symbol)
				.toBeNull()
		}
	})

	it('should refuse a password that misses any of the rules', () => {
		for (const password of ['', 'Abc1#', 'abcdef1#', 'ABCDEF1#', 'Abcdefg#', 'Abcdefg1', 'Abcdef 1#', 'Contraseña1#']) {
			expect(passwordValidator(new FormControl(password)))
				.withContext(password)
				.toEqual({ passwordValidator: true })
		}
	})
})

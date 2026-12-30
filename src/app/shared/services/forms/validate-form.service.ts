// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { AbstractControl, FormControl } from '@angular/forms'

// - Interface's and Type's Imports
import { controlSelector, ErrorDetails, ErrorMessages } from '@shared/types/forms/errorControl'
import { typeToastMessage } from '@shared/types/toastMessage/toastMessage'

// - Service's Imports
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/**
 * Service to validate form controls and display error messages.
 * This service checks for errors in form controls and sends error notifications.
 */
@Injectable({
	providedIn: 'root'
})
export class ValidateFormService {
	//+============= SERVICES =============+\\
	private readonly messagePNG: ToastMessageService = inject(ToastMessageService)

	constructor() {}

	/**
	 * Defines the error messages for various form controls.
	 * Each control has a title and a set of error messages for different validation rules.
	 */
	public errorMessage: ErrorMessages = {
		email: {
			title: $localize`Correo inválido`,
			errors: {
				required: $localize`El correo es obligatorio`,
				email: $localize`El correo no tiene un formato válido`
			}
		},
		password: {
			title: $localize`Contraseña inválida`,
			errors: {
				required: $localize`La contraseña es obligatoria`,
				passwordValidator: $localize`Usa 8 caracteres, con mayúscula, minúscula, número y símbolo`
			}
		},
		confirmPassword: {
			title: $localize`Las contraseñas no coinciden`,
			errors: {
				required: $localize`Escribe otra vez la contraseña`,
				passwordMatchValidator: $localize`Las contraseñas no coinciden`
			}
		},
		userName: {
			title: $localize`Nombre inválido`,
			errors: {
				required: $localize`El nombre es obligatorio`,
				minlength: $localize`El nombre debe tener al menos 3 caracteres`,
				pattern: $localize`El nombre debe tener al menos 3 caracteres`
			}
		},
		nameAccount: {
			title: $localize`Nombre de cuenta inválido`,
			errors: {
				required: $localize`El nombre de cuenta es obligatorio`,
				minlength: $localize`El nombre debe tener al menos 3 caracteres`
			}
		},
		bank: {
			title: $localize`Banco inválido`,
			errors: {
				required: $localize`Elige un banco para la cuenta`
			}
		},
		accountType: {
			title: $localize`Tipo de cuenta inválido`,
			errors: {
				required: $localize`Elige un tipo de cuenta`
			}
		},
		numberCard: {
			title: $localize`Número de cuenta inválido`,
			errors: {
				required: $localize`Escribe un número de cuenta válido`,
				minlength: $localize`El número de cuenta debe tener al menos 16 caracteres`,
				maxlength: $localize`El número de cuenta debe tener máximo 20 caracteres`
			}
		},
		balance: {
			title: $localize`Monto inválido`,
			errors: {
				required: $localize`Escribe un monto válido`,
				min: $localize`El monto debe ser mayor o igual a 0`
			}
		},
		creditUsed: {
			title: $localize`Crédito usado inválido`,
			errors: {
				required: $localize`Escribe un monto`,
				min: $localize`El monto debe ser mayor o igual a 0`
			}
		},
		creditLimit: {
			title: $localize`Límite de crédito inválido`,
			errors: {
				required: $localize`Escribe un monto`,
				min: $localize`El monto debe ser mayor o igual a 0`
			}
		},
		cutOffDate: {
			title: $localize`Fecha de corte inválida`,
			errors: {
				required: $localize`Escribe la fecha de corte`
			}
		},
		paymentDueDate: {
			title: $localize`Fecha de pago inválida`,
			errors: {
				required: $localize`Escribe la fecha de pago`
			}
		},
		amount: {
			title: $localize`Cantidad inválida`,
			errors: {
				required: $localize`Escribe una cantidad`,
				min: $localize`La cantidad debe ser mayor a 0`,
				max: $localize`La cantidad debe ser menor a un millón`
			}
		},
		categoryType: {
			title: $localize`Tipo de categoría inválido`,
			errors: {
				required: $localize`Elige un tipo de categoría`
			}
		},
		category: {
			title: $localize`Categoría inválida`,
			errors: {
				required: $localize`Elige una categoría`
			}
		},
		account: {
			title: $localize`Cuenta inválida`,
			errors: {
				required: $localize`Elige una cuenta`
			}
		},
		transactionDate: {
			title: $localize`Fecha de transacción inválida`,
			errors: {
				required: $localize`Elige la fecha de la transacción`
			}
		},
		TransactionType: {
			title: $localize`Tipo de transacción inválido`,
			errors: {
				required: $localize`Elige qué tan necesario es`
			}
		},
		thirdParties: {
			title: $localize`Tercero inválido`,
			errors: {
				required: $localize`Elige si es de terceros`
			}
		},
		concept: {
			title: $localize`Concepto inválido`,
			errors: {
				maxlength: $localize`Usa 100 caracteres o menos`
			}
		},
		description: {
			title: $localize`Nota inválida`,
			errors: {
				maxlength: $localize`Usa 1000 caracteres o menos`
			}
		}
	}

	/**
	 * What to write under a field: the message of its first error, once the user
	 * has been there.
	 *
	 * @param {AbstractControl} control - Control being validated. A group, for the errors between two fields.
	 * @param {controlSelector} controlSelector - Which messages to use.
	 * @returns {string} Empty when there is nothing to say.
	 */
	public messageOf(control: AbstractControl, controlSelector: controlSelector): string {
		if (!control.touched || control.errors === null) return ''

		const messages: Record<string, string> = this.errorMessage[controlSelector].errors
		const error: string | undefined = Object.keys(control.errors).find((key: string) => messages[key] !== undefined)

		return error !== undefined ? messages[error] : ''
	}

	/**
	 * What to write under the confirmation of a password. The error belongs to
	 * the two fields together, but it is said only once the user has been in the
	 * second one.
	 *
	 * @param {AbstractControl} form - Form with a `confirmPassword` and the `passwordMatchValidator`.
	 * @returns {string} Empty when there is nothing to say.
	 */
	public confirmMessageOf(form: AbstractControl): string {
		const confirmPassword: AbstractControl | null = form.get('confirmPassword')
		if (!confirmPassword?.touched) return ''

		return this.messageOf(confirmPassword, 'confirmPassword') || this.messageOf(form, 'confirmPassword')
	}

	/**
	 * Notifies the user with an error message when a form control has validation errors.
	 * It triggers a toast message based on the control selector.
	 *
	 * @param {typeToastMessage} severity - The error message severity (e.g., 'error', 'warning').
	 * @param {FormControl} control - The `FormControl` instance being validated.
	 * @param {controlSelector} controlSelector - The control to validate (e.g., 'email', 'password').
	 *
	 * @returns void
	 *
	 * @example
	 * validateFormService.notifyErrorFormControl('error', formControlInstance, 'email');
	 */
	public notifyErrorFormControl(severity: typeToastMessage, control: FormControl, controlSelector: controlSelector): void {
		// Check if there are validation errors on the control
		if (control.errors) {
			// Iterate through errors to find the matching error message
			Object.keys(control.errors).some((key: string) => {
				if (this.errorMessage[controlSelector].errors[key]) {
					const messageControl: ErrorDetails = this.errorMessage[controlSelector]
					// Show the error message using the toast service
					this.messagePNG.addAll(severity, messageControl.title, messageControl.errors[key])
					return true
				}
				return false
			})
		}
	}
}

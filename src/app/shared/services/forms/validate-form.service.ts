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
			title: 'Correo invalido',
			errors: {
				required: 'El correo es obligatorio',
				email: 'El correo no tiene un formato válido'
			}
		},
		password: {
			title: 'Contraseña invalida',
			errors: {
				required: 'La contraseña es obligatoria',
				passwordValidator: 'Usa 8 caracteres, con mayúscula, minúscula, número y símbolo'
			}
		},
		confirmPassword: {
			title: 'Las contraseñas no coinciden',
			errors: {
				required: 'Escribe otra vez la contraseña',
				passwordMatchValidator: 'Las contraseñas no coinciden'
			}
		},
		userName: {
			title: 'Nombre invalido',
			errors: {
				required: 'El nombre es obligatorio',
				minlength: 'El nombre debe tener al menos 3 caracteres',
				pattern: 'El nombre debe tener al menos 3 caracteres'
			}
		},
		nameAccount: {
			title: 'Nombre de cuenta invalido',
			errors: {
				required: 'El nombre de cuenta es obligatorio',
				minlength: 'El nombre debe tener al menos 3 caracteres'
			}
		},
		bank: {
			title: 'Banco invalido',
			errors: {
				required: 'Seleccione un banco para la cuenta'
			}
		},
		accountType: {
			title: 'Tipo de cuenta invalido',
			errors: {
				required: 'Seleccione un tipo de cuenta'
			}
		},
		numberCard: {
			title: 'Numero de cuenta invalido',
			errors: {
				required: 'Ingrese un numero de cuenta valido',
				minlength: 'El numero de cuenta debe tener minimo 16 caracteres',
				maxlength: 'El numero de cuenta debe tener maximo 20 caracteres'
			}
		},
		balance: {
			title: 'monto invalido',
			errors: {
				required: 'Ingrese un monto valido',
				min: 'El monto debe ser mayor o igual a 0'
			}
		},
		creditUsed: {
			title: 'Credito usado invalido',
			errors: {
				required: 'Ingrese un monto',
				min: 'El monto debe ser mayor o igual a 0'
			}
		},
		creditLimit: {
			title: 'Credito limite invalido',
			errors: {
				required: 'Ingrese un monto',
				min: 'El monto debe ser mayor o igual a 0'
			}
		},
		cutOffDate: {
			title: 'Fecha de corte invalida',
			errors: {
				required: 'Ingrese una fecha de corte'
			}
		},
		paymentDueDate: {
			title: 'Fecha de pago invalida',
			errors: {
				required: 'Ingrese una fecha de pago'
			}
		},
		amount: {
			title: 'Cantidad invalida',
			errors: {
				required: 'Ingrese una cantidad',
				min: 'La cantidad debe ser mayor a 0',
				max: 'La cantidad debe ser menor a un millón'
			}
		},
		categoryType: {
			title: 'Tipo de categoría inválido',
			errors: {
				required: 'Seleccione un tipo de categoría'
			}
		},
		category: {
			title: 'Categoría inválida',
			errors: {
				required: 'Seleccione una categoría'
			}
		},
		account: {
			title: 'Cuenta inválida',
			errors: {
				required: 'Seleccione una cuenta'
			}
		},
		transactionDate: {
			title: 'Fecha de transacción inválida',
			errors: {
				required: 'Seleccione una fecha de transacción'
			}
		},
		TransactionType: {
			title: 'Tipo de transacción inválido',
			errors: {
				required: 'Seleccione un tipo de transacción'
			}
		},
		thirdParties: {
			title: 'Tercero inválido',
			errors: {
				required: 'Seleccione si es para tercero'
			}
		},
		description: {
			title: 'Descripción inválida',
			errors: {}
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

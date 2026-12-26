// - Angular Imports
import { HttpErrorResponse } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'

// - Interface's Imports
import { customHttpErrorResponse, errorHttp, errorSelector } from '@shared/types/api/error/errorHttp'
import { typeToastMessage } from '@shared/types/toastMessage/toastMessage'

// - Constant's Imports
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'
import { serverErrorStatusCodes } from '@shared/constants/http/serverStatusCode'

// - Service's Imports
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** The API stops answering for a while to whoever tries too many times. */
const TOO_MANY_ATTEMPTS: customHttpErrorResponse = {
	customTitle: 'Demasiados intentos',
	customMessage: 'Por seguridad, espera 15 minutos antes de volver a intentarlo.',
	status: clientErrorStatusCodes.TOO_MANY_REQUESTS,
	error: {
		message: 'too many attempts',
		error: {
			status: clientErrorStatusCodes.TOO_MANY_REQUESTS,
			name: 'HttpError'
		}
	}
}

/** Asked for before touching how the account is protected. */
const WRONG_PASSWORD: customHttpErrorResponse = {
	customTitle: 'Contraseña actual incorrecta',
	customMessage: 'La contraseña actual no coincide. Revísala e inténtalo de nuevo.',
	status: clientErrorStatusCodes.BAD_REQUEST,
	error: {
		message: 'current password is incorrect',
		error: {
			status: clientErrorStatusCodes.BAD_REQUEST,
			name: 'HttpError'
		}
	}
}

/**
 * A code of the two-step verification that is wrong. The API answers with one
 * status when signing in and with another one inside the application.
 *
 * @param {number} status - Status it comes with.
 * @returns {customHttpErrorResponse}
 */
const wrongCode = (status: number): customHttpErrorResponse => ({
	customTitle: 'Código incorrecto',
	customMessage: 'Cada código sirve una vez y cambia cada 30 segundos. Escribe el que se ve ahora en tu aplicación.',
	status,
	error: { message: 'incorrect code', error: { status, name: 'HttpError' } }
})

@Injectable({
	providedIn: 'root'
})
export class ErrorHandlerService {
	//+============= SERVICES =============+\\
	private readonly messagePNG: ToastMessageService = inject(ToastMessageService)

	constructor() {}

	private errorsHttp: errorHttp = {
		signUp: {
			title: 'Errores en el registro del usuario',
			errors: [
				{
					customTitle: 'Correo electrónico ya registrado',
					customMessage:
						'El correo electrónico proporcionado ya está asociado con una cuenta existente. Por favor, intente con otro correo electrónico.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'email address is already registered',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Número de teléfono ya registrado',
					customMessage:
						'El número de teléfono proporcionado ya está asociado con una cuenta existente. Por favor, intente con otro número de teléfono.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'phone number is already registered',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				TOO_MANY_ATTEMPTS
			]
		},
		signIn: {
			title: 'Errores al iniciar sesión',
			errors: [
				{
					customTitle: 'Correo o contraseña incorrectos',
					customMessage: 'Revísalos e inténtalo de nuevo. Si no recuerdas tu contraseña, puedes recuperarla.',
					status: clientErrorStatusCodes.FORBIDDEN,
					error: {
						message: 'incorrect email or password',
						error: {
							status: clientErrorStatusCodes.FORBIDDEN,
							name: 'HttpError'
						}
					}
				},
				TOO_MANY_ATTEMPTS
			]
		},
		signInTwoFactor: {
			title: 'Error al comprobar el código',
			errors: [wrongCode(clientErrorStatusCodes.FORBIDDEN), TOO_MANY_ATTEMPTS]
		},
		twoFactor: {
			title: 'Error en la verificación en dos pasos',
			errors: [WRONG_PASSWORD, wrongCode(clientErrorStatusCodes.BAD_REQUEST), TOO_MANY_ATTEMPTS]
		},
		sendAccountLink: {
			title: 'Error al enviar el correo',
			errors: [TOO_MANY_ATTEMPTS]
		},
		verifyEmail: {
			title: 'Error al confirmar el correo',
			errors: [TOO_MANY_ATTEMPTS]
		},
		resetPassword: {
			title: 'Error al cambiar la contraseña',
			errors: [TOO_MANY_ATTEMPTS]
		},
		getBank: {
			title: 'Error en bancos',
			errors: []
		},
		getAccountsType: {
			title: 'Error en tipos de cuenta',
			errors: []
		},
		registerAccount: {
			title: 'Error al registrar una cuenta',
			errors: [
				{
					customTitle: 'usuario invalido',
					customMessage: 'El usuario que creo la cuenta no se encuentra en el sistema, por favor inténtalo nuevamente.',
					status: clientErrorStatusCodes.UNPROCESSABLE_ENTITY,
					error: {
						message: 'invalid user Id',
						error: {
							status: clientErrorStatusCodes.UNPROCESSABLE_ENTITY,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'numero de cuenta registrador',
					customMessage: 'El numero de cuenta proporcionado ya esta registrado, por favor inténtalo nuevamente con un numero de cuenta diferente.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'account number is already registered',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Datos incompletos o invalidos para registro de cuenta',
					customMessage: 'Los datos para crear una cuenta son invalidos o estan incompletos, intentelo nuevamente.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'account number is already registered',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		},
		getCategories: {
			title: 'Error en categorias',
			errors: []
		},
		getCategoriesType: {
			title: 'Error en tipos de categorias',
			errors: []
		},
		getAccountsUser: {
			title: 'Error al obtener las cuentas del usuario',
			errors: []
		},
		getTransactions: {
			title: 'Error al obtener los movimientos',
			errors: []
		},
		saveTransaction: {
			title: 'Error al guardar el movimiento',
			errors: [
				{
					customTitle: 'La cuenta ya no existe',
					customMessage: 'Elige otra cuenta para este movimiento.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'account not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Este movimiento ya no existe',
					customMessage: 'Es posible que lo hayas cambiado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'transaction not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Este movimiento cambió',
					customMessage: 'Es posible que lo hayas cambiado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'the transaction was changed by another request',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteTransaction: {
			title: 'Error al eliminar el movimiento',
			errors: [
				{
					customTitle: 'Este movimiento ya no existe',
					customMessage: 'Es posible que lo hayas cambiado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'transaction not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Este movimiento cambió',
					customMessage: 'Es posible que lo hayas cambiado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'the transaction was changed by another request',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				}
			]
		},
		getTransfers: {
			title: 'Error al obtener las transferencias',
			errors: []
		},
		createTransfer: {
			title: 'Error al guardar la transferencia',
			errors: [
				{
					customTitle: 'La cuenta ya no existe',
					customMessage: 'Elige otra cuenta para este movimiento.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'account not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteTransfer: {
			title: 'Error al eliminar la transferencia',
			errors: [
				{
					customTitle: 'Esta transferencia ya no existe',
					customMessage: 'Es posible que lo hayas cambiado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'transfer not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteAccount: {
			title: 'Error al eliminar la cuenta',
			errors: []
		},
		getSummary: {
			title: 'Error al obtener el resumen del dashboard',
			errors: []
		},
		getBudgets: {
			title: 'Error al obtener los presupuestos',
			errors: []
		},
		createBudget: {
			title: 'Error al crear el presupuesto',
			errors: [
				{
					customTitle: 'Categoría ya presupuestada',
					customMessage: 'Esta categoría ya tiene un presupuesto para ese periodo. Edita el existente en lugar de crear uno nuevo.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'category is already budgeted for that period',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Categoría de ingreso',
					customMessage: 'Un presupuesto limita gastos, así que no puede aplicarse a una categoría de ingreso.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'an income category cannot be budgeted',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		},
		updateBudget: {
			title: 'Error al actualizar el presupuesto',
			errors: [
				{
					customTitle: 'Categoría ya presupuestada',
					customMessage: 'Ese periodo se encima con otro presupuesto de la misma categoría.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'category is already budgeted for that period',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteBudget: {
			title: 'Error al eliminar el presupuesto',
			errors: []
		},
		getGoals: {
			title: 'Error al obtener las metas',
			errors: []
		},
		createGoal: {
			title: 'Error al crear la meta',
			errors: [
				{
					customTitle: 'Nombre ya usado',
					customMessage: 'Ya tienes una meta con ese nombre. Usa otro para poder distinguirlas.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'a goal with that name already exists',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Fecha límite pasada',
					customMessage: 'La fecha límite tiene que ser posterior a hoy.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'targetDate must be in the future',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		},
		updateGoal: {
			title: 'Error al actualizar la meta',
			errors: [
				{
					customTitle: 'Nombre ya usado',
					customMessage: 'Ya tienes otra meta con ese nombre.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'a goal with that name already exists',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Objetivo menor a lo ahorrado',
					customMessage: 'El objetivo no puede quedar por debajo de lo que ya llevas ahorrado en la meta.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'currentAmount cannot exceed targetAmount',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		},
		contributeGoal: {
			title: 'Error al registrar el movimiento',
			errors: [
				{
					customTitle: 'Abono mayor al objetivo',
					customMessage: 'El abono deja la meta por encima de su objetivo. Sube el objetivo o abona menos.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'the contribution exceeds the target amount',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Retiro mayor a lo ahorrado',
					customMessage: 'No puedes retirar más de lo que lleva la meta.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'the goal cannot hold a negative balance',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteGoal: {
			title: 'Error al eliminar la meta',
			errors: []
		},
		getProfile: {
			title: 'Error al obtener el perfil',
			errors: []
		},
		updateProfile: {
			title: 'Error al actualizar el perfil',
			errors: [
				{
					customTitle: 'Teléfono ya registrado',
					customMessage: 'Ese número de teléfono ya está asociado con otra cuenta.',
					status: clientErrorStatusCodes.CONFLICT,
					error: {
						message: 'phone number is already registered',
						error: {
							status: clientErrorStatusCodes.CONFLICT,
							name: 'HttpError'
						}
					}
				}
			]
		},
		updatePhoto: {
			title: 'Error al actualizar la foto',
			errors: []
		},
		getSexes: {
			title: 'Error al obtener las opciones de sexo',
			errors: []
		},
		getScheduledJobs: {
			title: 'Error al obtener los movimientos programados',
			errors: []
		},
		saveScheduledJob: {
			title: 'Error al guardar el movimiento programado',
			errors: [
				{
					customTitle: 'La cuenta ya no existe',
					customMessage: 'Elige otra cuenta para este movimiento programado.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'account not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				},
				{
					customTitle: 'Este programado ya no existe',
					customMessage: 'Es posible que lo hayas eliminado desde otra ventana. Recarga la página.',
					status: clientErrorStatusCodes.NOT_FOUND,
					error: {
						message: 'scheduled job not found',
						error: {
							status: clientErrorStatusCodes.NOT_FOUND,
							name: 'HttpError'
						}
					}
				}
			]
		},
		deleteScheduledJob: {
			title: 'Error al eliminar el movimiento programado',
			errors: []
		},
		changePassword: {
			title: 'Error al cambiar la contraseña',
			errors: [
				WRONG_PASSWORD,
				{
					customTitle: 'Es la misma contraseña',
					customMessage: 'La contraseña nueva tiene que ser distinta de la actual.',
					status: clientErrorStatusCodes.BAD_REQUEST,
					error: {
						message: 'new password must be different',
						error: {
							status: clientErrorStatusCodes.BAD_REQUEST,
							name: 'HttpError'
						}
					}
				}
			]
		}
	}

	public errorHandleHttp(severity: typeToastMessage, error: unknown, errorSelector: errorSelector) {
		if (error instanceof HttpErrorResponse) {
			if (error.status === serverErrorStatusCodes.INTERNAL_SERVER_ERROR) {
				this.messagePNG.add(
					'error',
					'Error del servidor',
					'Se ha producido un error interno en el servidor. Le recomendamos intentar nuevamente más tarde.'
				)
			}

			if (error.status === 0) {
				this.messagePNG.add('error', 'Sin conexión', 'No se pudo conectar con el servidor. Verifique su conexión a internet.')
			}

			for (const localError of this.errorsHttp[errorSelector].errors) {
				if (localError.status === error.status && localError.error.message.toLocaleUpperCase() === error.error?.message?.toLocaleUpperCase()) {
					this.messagePNG.add(severity, localError.customTitle, localError.customMessage)
					break
				}
			}
		} else {
			this.messagePNG.add('error', 'Error desconocido', `${JSON.stringify(error)}`)
		}
	}
}

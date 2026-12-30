// - Angular Imports
import { HttpErrorResponse } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'

// - Interface's Imports
import { customHttpErrorResponse, errorHttp, errorSelector } from '@shared/types/api/error/errorHttp'
import { typeToastMessage } from '@shared/types/toastMessage/toastMessage'

// - Constant's Imports
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'
import { serverErrorStatusCodes } from '@shared/constants/http/serverStatusCode'

// - Util's Imports
import { isUnreachable } from '@shared/utils/http/isUnreachable'

// - Service's Imports
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** The API stops answering for a while to whoever tries too many times. */
const TOO_MANY_ATTEMPTS: customHttpErrorResponse = {
	customTitle: $localize`Demasiados intentos`,
	customMessage: $localize`Por seguridad, espera 15 minutos antes de volver a intentarlo.`,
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
	customTitle: $localize`Contraseña actual incorrecta`,
	customMessage: $localize`La contraseña actual no coincide. Revísala e inténtalo de nuevo.`,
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
 * An error of the server that has something of its own to say.
 *
 * @param {number} status - Status it comes with.
 * @param {string} message - Its message, in the words of the server.
 * @param {string} customTitle - What happened.
 * @param {string} customMessage - What to do about it.
 * @returns {customHttpErrorResponse}
 */
const failure = (status: number, message: string, customTitle: string, customMessage: string): customHttpErrorResponse => ({
	customTitle,
	customMessage,
	status,
	error: { message, error: { status, name: 'HttpError' } }
})

/** The categories of the user can be deleted from another window */
const CATEGORY_NOT_FOUND: customHttpErrorResponse = failure(
	clientErrorStatusCodes.NOT_FOUND,
	'category not found',
	$localize`La categoría ya no existe`,
	$localize`Es posible que la hayas eliminado desde otra ventana. Recarga la página.`
)

/** Two accounts cannot have the same number */
const ACCOUNT_NUMBER_TAKEN: customHttpErrorResponse = failure(
	clientErrorStatusCodes.CONFLICT,
	'account number is already registered',
	$localize`Número de cuenta ya registrado`,
	$localize`Ya hay una cuenta con ese número. Revísalo e inténtalo de nuevo.`
)

/** One payment cannot change without the rest of its purchase */
const IS_INSTALLMENT: customHttpErrorResponse = failure(
	clientErrorStatusCodes.CONFLICT,
	'the transaction belongs to a purchase in installments',
	$localize`Es parte de una compra a meses`,
	$localize`Para quitarla, elimina la compra completa en Cuentas.`
)

/** A goal can start to follow an account from another window */
const GOAL_FOLLOWS_ACCOUNT: customHttpErrorResponse = failure(
	clientErrorStatusCodes.CONFLICT,
	'the goal follows an account',
	$localize`La meta sigue a una cuenta`,
	$localize`Su ahorro cambia con los movimientos de esa cuenta. Recarga la página.`
)

/** One movement of a goal can be deleted from another window */
const GOAL_MOVEMENT_NOT_FOUND: customHttpErrorResponse = failure(
	clientErrorStatusCodes.NOT_FOUND,
	'goal movement not found',
	$localize`Este movimiento ya no existe`,
	$localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`
)

/**
 * A code of the two-step verification that is wrong. The API answers with one
 * status when signing in and with another one inside the application.
 *
 * @param {number} status - Status it comes with.
 * @returns {customHttpErrorResponse}
 */
const wrongCode = (status: number): customHttpErrorResponse => ({
	customTitle: $localize`Código incorrecto`,
	customMessage: $localize`Cada código sirve una vez y cambia cada 30 segundos. Escribe el que se ve ahora en tu aplicación.`,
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
			title: $localize`Errores en el registro del usuario`,
			errors: [
				{
					customTitle: $localize`Correo electrónico ya registrado`,
					customMessage: $localize`Ese correo ya tiene una cuenta. Inicia sesión o usa otro.`,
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
					customTitle: $localize`Número de teléfono ya registrado`,
					customMessage: $localize`Ese número de teléfono ya está asociado con otra cuenta.`,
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
			title: $localize`Errores al iniciar sesión`,
			errors: [
				{
					customTitle: $localize`Correo o contraseña incorrectos`,
					customMessage: $localize`Revísalos e inténtalo de nuevo. Si no recuerdas tu contraseña, puedes recuperarla.`,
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
			title: $localize`Error al comprobar el código`,
			errors: [wrongCode(clientErrorStatusCodes.FORBIDDEN), TOO_MANY_ATTEMPTS]
		},
		twoFactor: {
			title: $localize`Error en la verificación en dos pasos`,
			errors: [WRONG_PASSWORD, wrongCode(clientErrorStatusCodes.BAD_REQUEST), TOO_MANY_ATTEMPTS]
		},
		sendAccountLink: {
			title: $localize`Error al enviar el correo`,
			errors: [TOO_MANY_ATTEMPTS]
		},
		verifyEmail: {
			title: $localize`Error al confirmar el correo`,
			errors: [TOO_MANY_ATTEMPTS]
		},
		resetPassword: {
			title: $localize`Error al cambiar la contraseña`,
			errors: [TOO_MANY_ATTEMPTS]
		},
		getBank: {
			title: $localize`Error en bancos`,
			errors: []
		},
		getAccountsType: {
			title: $localize`Error en tipos de cuenta`,
			errors: []
		},
		registerAccount: {
			title: $localize`Error al registrar una cuenta`,
			errors: [
				{
					customTitle: $localize`Usuario inválido`,
					customMessage: $localize`El usuario de la cuenta ya no existe. Inicia sesión otra vez.`,
					status: clientErrorStatusCodes.UNPROCESSABLE_ENTITY,
					error: {
						message: 'invalid user Id',
						error: {
							status: clientErrorStatusCodes.UNPROCESSABLE_ENTITY,
							name: 'HttpError'
						}
					}
				},
				ACCOUNT_NUMBER_TAKEN,
				{
					customTitle: $localize`Datos incompletos o inválidos`,
					customMessage: $localize`Revisa los datos de la cuenta e inténtalo de nuevo.`,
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
			title: $localize`Error en categorías`,
			errors: []
		},
		getCategoriesType: {
			title: $localize`Error en tipos de categorías`,
			errors: []
		},
		getAccountsUser: {
			title: $localize`Error al obtener las cuentas del usuario`,
			errors: []
		},
		saveCategory: {
			title: $localize`Error al guardar la categoría`,
			errors: [
				failure(
					clientErrorStatusCodes.CONFLICT,
					'a category with that name already exists',
					$localize`Nombre ya usado`,
					$localize`Ya tienes una categoría con ese nombre.`
				),
				failure(
					clientErrorStatusCodes.CONFLICT,
					'a category in use cannot change between income and expense',
					$localize`La categoría está en uso`,
					$localize`Tiene movimientos, así que no puede pasar de gasto a ingreso ni al revés. Crea otra.`
				),
				CATEGORY_NOT_FOUND
			]
		},
		deleteCategory: {
			title: $localize`Error al eliminar la categoría`,
			errors: [
				failure(
					clientErrorStatusCodes.CONFLICT,
					'the category is in use',
					$localize`La categoría está en uso`,
					$localize`Cambia antes la categoría de sus movimientos, presupuestos y programados.`
				),
				CATEGORY_NOT_FOUND
			]
		},
		getProjection: {
			title: $localize`Error al calcular la proyección`,
			errors: []
		},
		getInstallmentPlans: {
			title: $localize`Error al obtener las compras a meses`,
			errors: []
		},
		createInstallmentPlan: {
			title: $localize`Error al guardar la compra a meses`,
			errors: [
				failure(
					clientErrorStatusCodes.BAD_REQUEST,
					'installments need a credit card',
					$localize`Necesita una tarjeta de crédito`,
					$localize`Elige la tarjeta con la que hiciste la compra.`
				),
				CATEGORY_NOT_FOUND
			]
		},
		deleteInstallmentPlan: {
			title: $localize`Error al eliminar la compra a meses`,
			errors: []
		},
		importTransactions: {
			title: $localize`Error al importar`,
			errors: [CATEGORY_NOT_FOUND]
		},
		renameConcept: {
			title: $localize`Error al renombrar el concepto`,
			errors: [
				failure(
					clientErrorStatusCodes.NOT_FOUND,
					'concept not found',
					$localize`Ese concepto ya no existe`,
					$localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`
				)
			]
		},
		receipt: {
			title: $localize`Error con la foto del ticket`,
			errors: [
				failure(
					clientErrorStatusCodes.NOT_FOUND,
					'receipt not found',
					$localize`Este movimiento ya no tiene foto`,
					$localize`Es posible que la hayas quitado desde otra ventana. Recarga la página.`
				)
			]
		},
		notices: {
			title: $localize`Error con los avisos`,
			errors: []
		},
		getTransactions: {
			title: $localize`Error al obtener los movimientos`,
			errors: []
		},
		saveTransaction: {
			title: $localize`Error al guardar el movimiento`,
			errors: [
				IS_INSTALLMENT,
				{
					customTitle: $localize`La cuenta ya no existe`,
					customMessage: $localize`Elige otra cuenta para este movimiento.`,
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
					customTitle: $localize`Este movimiento ya no existe`,
					customMessage: $localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`,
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
					customTitle: $localize`Este movimiento cambió`,
					customMessage: $localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`,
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
			title: $localize`Error al eliminar el movimiento`,
			errors: [
				IS_INSTALLMENT,
				{
					customTitle: $localize`Este movimiento ya no existe`,
					customMessage: $localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`,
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
					customTitle: $localize`Este movimiento cambió`,
					customMessage: $localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`,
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
			title: $localize`Error al obtener las transferencias`,
			errors: []
		},
		createTransfer: {
			title: $localize`Error al guardar la transferencia`,
			errors: [
				{
					customTitle: $localize`La cuenta ya no existe`,
					customMessage: $localize`Elige otra cuenta para este movimiento.`,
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
			title: $localize`Error al eliminar la transferencia`,
			errors: [
				{
					customTitle: $localize`Esta transferencia ya no existe`,
					customMessage: $localize`Es posible que lo hayas cambiado desde otra ventana. Recarga la página.`,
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
		updateAccount: {
			title: $localize`Error al actualizar la cuenta`,
			errors: [
				ACCOUNT_NUMBER_TAKEN,
				failure(
					clientErrorStatusCodes.CONFLICT,
					'the account has scheduled movements',
					$localize`La cuenta sigue en uso`,
					$localize`Tiene movimientos programados o compras a meses. Páusalos o elimínalos antes de archivarla.`
				)
			]
		},
		deleteAccount: {
			title: $localize`Error al eliminar la cuenta`,
			errors: [
				failure(
					clientErrorStatusCodes.CONFLICT,
					'the account has movements',
					$localize`La cuenta tiene movimientos`,
					$localize`Son parte de tu historial. Archívala para dejar de verla sin perderlos.`
				)
			]
		},
		getSummary: {
			title: $localize`Error al obtener el resumen`,
			errors: []
		},
		getBudgets: {
			title: $localize`Error al obtener los presupuestos`,
			errors: []
		},
		createBudget: {
			title: $localize`Error al crear el presupuesto`,
			errors: [
				{
					customTitle: $localize`Categoría ya presupuestada`,
					customMessage: $localize`Esta categoría ya tiene un presupuesto para ese periodo. Edita el existente en lugar de crear uno nuevo.`,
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
					customTitle: $localize`Categoría de ingreso`,
					customMessage: $localize`Un presupuesto limita gastos, así que no puede aplicarse a una categoría de ingreso.`,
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
			title: $localize`Error al actualizar el presupuesto`,
			errors: [
				{
					customTitle: $localize`Categoría ya presupuestada`,
					customMessage: $localize`Ese periodo se encima con otro presupuesto de la misma categoría.`,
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
			title: $localize`Error al eliminar el presupuesto`,
			errors: []
		},
		getGoals: {
			title: $localize`Error al obtener las metas`,
			errors: []
		},
		createGoal: {
			title: $localize`Error al crear la meta`,
			errors: [
				{
					customTitle: $localize`Nombre ya usado`,
					customMessage: $localize`Ya tienes una meta con ese nombre. Usa otro para poder distinguirlas.`,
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
					customTitle: $localize`Fecha límite pasada`,
					customMessage: $localize`La fecha límite tiene que ser posterior a hoy.`,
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
			title: $localize`Error al actualizar la meta`,
			errors: [
				{
					customTitle: $localize`Nombre ya usado`,
					customMessage: $localize`Ya tienes otra meta con ese nombre.`,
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
					customTitle: $localize`Objetivo menor a lo ahorrado`,
					customMessage: $localize`El objetivo no puede quedar por debajo de lo que ya llevas ahorrado en la meta.`,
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
			title: $localize`Error al registrar el movimiento`,
			errors: [
				GOAL_FOLLOWS_ACCOUNT,
				GOAL_MOVEMENT_NOT_FOUND,
				{
					customTitle: $localize`Abono mayor al objetivo`,
					customMessage: $localize`El abono deja la meta por encima de su objetivo. Sube el objetivo o abona menos.`,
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
					customTitle: $localize`Retiro mayor a lo ahorrado`,
					customMessage: $localize`La meta no puede quedar en menos de cero.`,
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
			title: $localize`Error al eliminar la meta`,
			errors: []
		},
		getProfile: {
			title: $localize`Error al obtener el perfil`,
			errors: []
		},
		updateProfile: {
			title: $localize`Error al actualizar el perfil`,
			errors: [
				{
					customTitle: $localize`Teléfono ya registrado`,
					customMessage: $localize`Ese número de teléfono ya está asociado con otra cuenta.`,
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
			title: $localize`Error al actualizar la foto`,
			errors: []
		},
		getSexes: {
			title: $localize`Error al obtener las opciones de sexo`,
			errors: []
		},
		getScheduledJobs: {
			title: $localize`Error al obtener los movimientos programados`,
			errors: []
		},
		saveScheduledJob: {
			title: $localize`Error al guardar el movimiento programado`,
			errors: [
				{
					customTitle: $localize`La cuenta ya no existe`,
					customMessage: $localize`Elige otra cuenta para este movimiento programado.`,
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
					customTitle: $localize`Este programado ya no existe`,
					customMessage: $localize`Es posible que lo hayas eliminado desde otra ventana. Recarga la página.`,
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
			title: $localize`Error al eliminar el movimiento programado`,
			errors: []
		},
		changePassword: {
			title: $localize`Error al cambiar la contraseña`,
			errors: [
				WRONG_PASSWORD,
				{
					customTitle: $localize`Es la misma contraseña`,
					customMessage: $localize`La contraseña nueva tiene que ser distinta de la actual.`,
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
				this.messagePNG.add('error', $localize`Error del servidor`, $localize`Algo falló de nuestro lado. Inténtalo de nuevo más tarde.`)
			}

			if (isUnreachable(error)) {
				this.messagePNG.add(
					'error',
					$localize`Sin conexión`,
					$localize`Esto necesita tu servidor y ahora no responde. Inténtalo cuando esté encendido.`
				)
			}

			for (const localError of this.errorsHttp[errorSelector].errors) {
				if (localError.status === error.status && localError.error.message.toLocaleUpperCase() === error.error?.message?.toLocaleUpperCase()) {
					this.messagePNG.add(severity, localError.customTitle, localError.customMessage)
					break
				}
			}
		} else {
			this.messagePNG.add('error', $localize`Error desconocido`, `${JSON.stringify(error)}`)
		}
	}
}

// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { filter, forkJoin, Subscription, switchMap, take } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faMicrophone, faStop } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Service's Imports
import { CategoryService } from '@core/services/api/category/category.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { speechError, SpeechService } from '@shared/services/voice/speech.service'

// - Util's Imports
import { isAppleMobile } from '@shared/utils/device/device'
import { formatMoney } from '@shared/utils/format/money'
import { readTransaction } from '@shared/utils/voice/spokenTransaction'

const ERROR_TEXTS: Record<speechError, string> = {
	denied: $localize`El navegador no tiene permiso para usar el micrófono. Dáselo desde el candado de la barra de direcciones, o escribe la frase.`,
	microphone: $localize`No se encontró un micrófono que funcione. Conecta uno, revisa que Windows no lo tenga bloqueado, o escribe la frase.`,
	service: $localize`El servicio de voz de este navegador no respondió. Pasa sobre todo en Opera, Edge y Brave: abre la aplicación en Chrome, o escribe la frase.`,
	silence: $localize`No se oyó nada. Revisa que el navegador use el micrófono correcto e inténtalo otra vez, o escribe la frase.`,
	offline: $localize`Hace falta internet para entender la voz. También puedes escribir la frase.`,
	unknown: $localize`No se pudo escuchar. Inténtalo otra vez, o escribe la frase.`
}

/** Something that was understood. */
interface understoodField {
	label: string
	/** Null when the text does not say it. */
	value: string | null
}

/**
 * Registers a transaction by talking. It shows what it understands while the
 * user speaks, and hands it over to the form, where nothing is saved until the
 * user confirms it. The phrase can also be typed.
 *
 * @component
 */
@Component({
	selector: 'app-voice-entry',
	standalone: true,
	imports: [CommonModule, FormsModule, FontAwesomeModule],
	templateUrl: './voice-entry.component.html'
})
export class VoiceEntryComponent implements OnInit, OnDestroy {
	//+==================== SERVICES =====================+\\
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly speech: SpeechService = inject(SpeechService)
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly categoryService: CategoryService = inject(CategoryService)

	public readonly icons = { listen: faMicrophone, stop: faStop }
	public readonly isSupported: boolean = this.speech.isSupported

	/** On an iPhone the voice of the pages comes and goes with each version; the dictation of its keyboard always works. */
	public readonly usesDictation: boolean = isAppleMobile()

	//+====================== STATE ======================+\\
	public isListening: boolean = false
	public text: string = ''
	public error: string | null = null

	/** What the text says; null while there is no text. */
	public draft: transactionDraft | null = null
	public fields: understoodField[] = []

	private categories: category[] = []
	private accounts: Account[] = []
	private listening: Subscription = Subscription.EMPTY
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Brings what the phrase can refer to.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					take(1),
					switchMap((user: signInSummary) =>
						forkJoin({ accounts: this.userApiService.getAccountsUser(user.id), categories: this.categoryService.getCategories() })
					)
				)
				.subscribe(({ accounts, categories }) => {
					this.accounts = accounts
					this.categories = categories
					this.understand(this.text)
				})
		)
	}

	/**
	 * Stops listening and releases the rest.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.listening.unsubscribe()
		this.subscriptions.unsubscribe()
	}

	//&===================== ACTIONS =====================&\\
	/**
	 * Starts to listen, or stops.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggle(): void {
		if (this.isListening) {
			this.listening.unsubscribe()
			this.isListening = false
			return
		}

		this.error = null
		this.isListening = true
		this.understand('')
		this.listening = this.speech.listen().subscribe({
			next: (text: string) => this.understand(text),
			error: (reason: speechError) => {
				this.isListening = false
				this.error = ERROR_TEXTS[reason]
			},
			complete: () => (this.isListening = false)
		})
	}

	/**
	 * Works out what a phrase says.
	 *
	 * @public
	 * @param {string} text - What was said or typed.
	 * @returns {void}
	 */
	public understand(text: string): void {
		this.text = text
		this.draft = text.trim() === '' ? null : readTransaction(text, { categories: this.categories, accounts: this.accounts, today: new Date() })
		this.fields = this.draft === null ? [] : this.describe(this.draft)
	}

	/**
	 * Hands over what was understood to the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public confirm(): void {
		if (this.draft !== null) this.dialog.close({ draft: this.draft })
	}

	//&===================== PRIVATE =====================&\\
	/**
	 * What was understood, in words.
	 *
	 * @private
	 * @param {transactionDraft} draft - What was understood.
	 * @returns {understoodField[]}
	 */
	private describe(draft: transactionDraft): understoodField[] {
		return [
			{ label: $localize`Monto`, value: draft.amount === null ? null : formatMoney(draft.amount) },
			{ label: $localize`Categoría`, value: this.categories.find((item: category) => item.id === draft.idCategory)?.name ?? null },
			{ label: $localize`Cuenta`, value: this.accounts.find((item: Account) => item.id === draft.idAccount)?.name ?? null },
			{ label: $localize`Fecha`, value: draft.date.toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }) },
			{ label: $localize`Concepto`, value: draft.concept === '' ? null : draft.concept }
		]
	}
}

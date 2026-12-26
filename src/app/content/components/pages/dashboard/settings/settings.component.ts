// - Angular Imports
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, ParamMap, Router } from '@angular/router'
import { AbstractControl, FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms'
import { Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
	faCalendarCheck,
	faCamera,
	faCheck,
	faCircle,
	faEye,
	faEyeSlash,
	faLock,
	faPalette,
	faRightFromBracket,
	faTrash,
	faUser
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'

// - Component's Imports
import { ScheduledJobsComponent } from '@content/components/pages/dashboard/settings/scheduled-jobs/scheduled-jobs.component'
import { UserAvatarComponent } from '@shared/components/media/user-avatar/user-avatar.component'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'
import { SessionService } from '@core/services/auth/session/session.service'
import { AppearanceService } from '@core/services/auth/theme/appearance.service'
import { ThemeService } from '@core/services/auth/theme/theme.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { ImageService } from '@shared/services/files/image.service'

// - Interface's Imports
import { sexOption, userProfile } from '@shared/interfaces/dtos/user/profile.dto'
import { accentName, appearance } from '@shared/interfaces/appearance/appearance'

// - Constant's Imports
import { ACCENTS, DEFAULT_APPEARANCE, FONT_SIZE_MAX, FONT_SIZE_MIN } from '@shared/constants/global/appearance/appearance'
import { SEX_LABELS } from '@shared/constants/global/user/sexLabels'

// - Validator's Imports
import { passwordMatchValidator, passwordValidator } from '@shared/validators/forms/passwordValidator'

/** The sections of the screen, one visible at a time. */
type settingsSection = 'profile' | 'security' | 'appearance' | 'jobs'

/** One requirement of the new password and whether what is typed meets it. */
interface passwordRule {
	label: string
	isMet: boolean
}

/** One entry of the section menu. */
interface settingsMenuItem {
	id: settingsSection
	name: string
	icon: IconDefinition
}

/**
 * Settings screen: who the user is, how they get in, and how the application
 * looks on this browser.
 *
 * A menu picks the section, its options are grouped in cards by subject, and a
 * bar at the bottom holds what applies to the whole section.
 *
 * Profile and password are two separate forms because they are two separate
 * decisions: correcting a phone number should not ask for a password. The
 * appearance options have no save button, they apply as they are chosen, since
 * the screen itself is the preview.
 */
@Component({
	selector: 'app-settings',
	standalone: true,
	imports: [
		CommonModule,
		FormsModule,
		ReactiveFormsModule,
		FontAwesomeModule,
		UserAvatarComponent,
		ScheduledJobsComponent,
		SkeletonModule,
		ToastModule
	],
	templateUrl: './settings.component.html',
	styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly router: Router = inject(Router)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly profileService: ProfileService = inject(ProfileService)
	private readonly sessionService: SessionService = inject(SessionService)
	private readonly themeService: ThemeService = inject(ThemeService)
	private readonly appearanceService: AppearanceService = inject(AppearanceService)
	private readonly imageService: ImageService = inject(ImageService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = {
		signOut: faRightFromBracket,
		camera: faCamera,
		remove: faTrash,
		check: faCheck,
		pending: faCircle,
		show: faEye,
		hide: faEyeSlash
	}

	/** The section menu, in reading order. */
	public readonly sections: readonly settingsMenuItem[] = [
		{ id: 'profile', name: 'Perfil', icon: faUser },
		{ id: 'security', name: 'Seguridad', icon: faLock },
		{ id: 'appearance', name: 'Apariencia', icon: faPalette },
		{ id: 'jobs', name: 'Programados', icon: faCalendarCheck }
	]

	public readonly accents = ACCENTS
	public readonly fontSizeMin: number = FONT_SIZE_MIN
	public readonly fontSizeMax: number = FONT_SIZE_MAX

	/** Latest birthday the date input offers: today. */
	public readonly today: string = this.toInputDate(new Date())

	//+====================== FORMS =======================+\\
	public readonly profileForm = this.formBuilder.nonNullable.group({
		name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(255)]],
		lastName: ['', [Validators.minLength(3), Validators.maxLength(255)]],
		phone: ['', Validators.pattern(/^\d{10}$/)],
		birthday: [''],
		idSex: [0],
		street: ['', Validators.maxLength(150)],
		neighborhood: ['', Validators.maxLength(100)],
		zipCode: ['', Validators.pattern(/^\d{5}$/)],
		city: ['', Validators.maxLength(100)],
		state: ['', Validators.maxLength(100)]
	})

	public readonly passwordForm = this.formBuilder.nonNullable.group(
		{
			currentPassword: ['', Validators.required],
			password: ['', [Validators.required, passwordValidator]],
			confirmPassword: ['', Validators.required]
		},
		{ validators: passwordMatchValidator }
	)

	/** The scheduled movements, while their section is open. */
	@ViewChild(ScheduledJobsComponent) private readonly scheduledJobs?: ScheduledJobsComponent

	//+====================== STATE =======================+\\
	/** Section on screen. */
	public section: settingsSection = 'profile'

	/** Null until it loads. */
	public profile: userProfile | null = null

	/** Whether the profile could not be read. */
	public hasProfileFailed: boolean = false

	/** Options of the sex field, already named in Spanish. */
	public sexes: sexOption[] = []

	public isSavingProfile: boolean = false
	public isSavingPhoto: boolean = false
	public isSavingPassword: boolean = false
	public arePasswordsVisible: boolean = false

	public isDarkTheme: boolean = false
	public isSidebarCompact: boolean = false
	public appearance: appearance = DEFAULT_APPEARANCE

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Follows the profile, which the dashboard layout loads, and the two
	 * appearance preferences, which the navbar can also change.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.route.queryParamMap.subscribe((params: ParamMap) => {
				this.section = this.sections.find((item: settingsMenuItem) => item.id === params.get('section'))?.id ?? 'profile'
			})
		)

		this.subscriptions.add(
			this.profileService.profile.subscribe((profile: userProfile | null) => {
				this.profile = profile

				// A new picture also arrives here, and it must not wipe what is being typed
				if (!this.profileForm.dirty || this.isSavingProfile) this.resetProfile()
			})
		)

		this.loadSexes()

		this.subscriptions.add(this.profileService.loadFailed.subscribe((hasFailed: boolean) => (this.hasProfileFailed = hasFailed)))
		this.subscriptions.add(this.appearanceService.appearance.subscribe((value: appearance) => (this.appearance = value)))

		this.subscriptions.add(this.themeService.darkTheme.subscribe((isDark: boolean) => (this.isDarkTheme = isDark)))
		this.subscriptions.add(this.themeService.toggleBar.subscribe((isCompact: boolean) => (this.isSidebarCompact = isCompact)))
	}

	/**
	 * Releases every subscription opened by the screen.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&======================= MENU =======================&\\
	/**
	 * Opens a section. The forms live in the component, so what was typed in
	 * another section is still there on the way back.
	 *
	 * It only changes the address, which is what decides the section: the menu
	 * of the navbar links to each one, and reloading stays on the same one.
	 *
	 * @public
	 * @param {settingsSection} section - Section to show.
	 * @returns {void}
	 */
	public openSection(section: settingsSection): void {
		this.router.navigate([], { relativeTo: this.route, queryParams: { section }, replaceUrl: true })
	}

	//&======================= JOBS =======================&\\
	/**
	 * Opens the form of the scheduled movements, which are a component of their own.
	 *
	 * @public
	 * @returns {void}
	 */
	public addJob(): void {
		this.scheduledJobs?.openForm()
	}

	//&====================== PROFILE ======================&\\
	/**
	 * Puts the saved values back in the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public resetProfile(): void {
		this.profileForm.reset({
			name: this.profile?.name ?? '',
			lastName: this.profile?.lastName ?? '',
			phone: this.profile?.phone ?? '',
			// The day as stored: going through Date would shift it for anyone behind UTC
			birthday: this.profile?.birthday?.slice(0, 10) ?? '',
			idSex: this.profile?.idSex ?? 0,
			street: this.profile?.street ?? '',
			neighborhood: this.profile?.neighborhood ?? '',
			zipCode: this.profile?.zipCode ?? '',
			city: this.profile?.city ?? '',
			state: this.profile?.state ?? ''
		})
	}

	/**
	 * Saves the profile. What was left empty is sent as null.
	 *
	 * @public
	 * @returns {void}
	 */
	public saveProfile(): void {
		if (this.profileForm.invalid || this.isSavingProfile) return

		const { name, lastName, phone, birthday, idSex, street, neighborhood, zipCode, city, state } = this.profileForm.getRawValue()
		this.isSavingProfile = true

		this.subscriptions.add(
			this.profileService
				.update({
					name: name.trim(),
					lastName: lastName.trim() || null,
					phone: phone || null,
					birthday: birthday || null,
					idSex: idSex,
					street: street.trim() || null,
					neighborhood: neighborhood.trim() || null,
					zipCode: zipCode || null,
					city: city.trim() || null,
					state: state.trim() || null
				})
				.subscribe((done: boolean) => {
					this.isSavingProfile = false
					if (done) this.toastMessage.add('success', 'Perfil actualizado', 'Tus datos se guardaron correctamente.')
				})
		)
	}

	/**
	 * Asks again for what the section needs, after a failed attempt.
	 *
	 * @public
	 * @returns {void}
	 */
	public retryProfile(): void {
		this.subscriptions.add(this.profileService.load().subscribe())
		this.loadSexes()
	}

	/**
	 * Uploads the chosen picture. It is saved at once, apart from the form: the
	 * picture is already its own preview.
	 *
	 * @public
	 * @param {Event} event - Change of the file input.
	 * @returns {Promise<void>}
	 */
	public async changePhoto(event: Event): Promise<void> {
		const input: HTMLInputElement = event.target as HTMLInputElement
		const file: File | undefined = input.files?.[0]

		// Cleared so choosing the same file again still counts as a change
		input.value = ''
		if (file === undefined || this.isSavingPhoto) return

		try {
			this.savePhoto(await this.imageService.toProfilePhoto(file), 'Foto actualizada')
		} catch {
			this.toastMessage.add('error', 'No se pudo leer la imagen', 'Prueba con una foto en formato JPG, PNG o WebP.')
		}
	}

	/**
	 * Removes the picture.
	 *
	 * @public
	 * @returns {void}
	 */
	public removePhoto(): void {
		this.savePhoto(null, 'Foto eliminada')
	}

	//&===================== SECURITY ======================&\\
	/**
	 * Changes the password.
	 *
	 * @public
	 * @returns {void}
	 */
	public savePassword(): void {
		if (this.passwordForm.invalid || this.isSavingPassword) return

		const { currentPassword, password } = this.passwordForm.getRawValue()
		this.isSavingPassword = true

		this.subscriptions.add(
			this.profileService.changePassword({ currentPassword: currentPassword, newPassword: password }).subscribe((done: boolean) => {
				this.isSavingPassword = false
				if (!done) return

				this.passwordForm.reset()
				this.arePasswordsVisible = false
				this.toastMessage.add('success', 'Contraseña actualizada', 'Úsala la próxima vez que inicies sesión.')
			})
		)
	}

	/**
	 * Shows or hides what is typed in the password fields.
	 *
	 * @public
	 * @returns {void}
	 */
	public togglePasswords(): void {
		this.arePasswordsVisible = !this.arePasswordsVisible
	}

	/**
	 * What the new password must have, checked against what is typed. Together
	 * they say the same as `passwordValidator`, one piece at a time.
	 *
	 * @public
	 * @returns {passwordRule[]}
	 */
	public get passwordRules(): passwordRule[] {
		const password: string = this.passwordForm.controls.password.value

		return [
			{ label: 'Al menos 8 caracteres', isMet: password.length >= 8 },
			{ label: 'Una mayúscula y una minúscula', isMet: /[A-Z]/.test(password) && /[a-z]/.test(password) },
			{ label: 'Un número', isMet: /\d/.test(password) },
			{ label: 'Un símbolo, como # ! . o -', isMet: /[@$!%*?&^#_+=~.-]/.test(password) },
			{ label: 'Sin espacios, acentos ni ñ', isMet: /^[A-Za-z\d@$!%*?&^#_+=~.-]+$/.test(password) }
		]
	}

	/**
	 * Ends the session.
	 *
	 * @public
	 * @returns {void}
	 */
	public signOut(): void {
		this.sessionService.signOut()
	}

	//&==================== APPEARANCE =====================&\\
	/**
	 * Chooses the theme.
	 *
	 * @public
	 * @param {'light' | 'dark' | 'system'} mode - Theme to use.
	 * @returns {void}
	 */
	public setMode(mode: 'light' | 'dark' | 'system'): void {
		this.appearanceService.setMode(mode)
	}

	/**
	 * Which of the three theme options is the chosen one.
	 *
	 * @public
	 * @returns {'light' | 'dark' | 'system'}
	 */
	public get mode(): 'light' | 'dark' | 'system' {
		if (this.appearance.followSystem) return 'system'

		return this.isDarkTheme ? 'dark' : 'light'
	}

	/**
	 * Changes the accent colour.
	 *
	 * @public
	 * @param {accentName} accent - Colour to use.
	 * @returns {void}
	 */
	public setAccent(accent: accentName): void {
		this.appearanceService.update({ accent: accent })
	}

	/**
	 * Changes the text size.
	 *
	 * @public
	 * @param {number} fontSize - Size in pixels.
	 * @returns {void}
	 */
	public setFontSize(fontSize: number): void {
		this.appearanceService.update({ fontSize: fontSize })
	}

	/**
	 * Turns the animations off, or back on.
	 *
	 * @public
	 * @param {boolean} reduceMotion - True to turn them off.
	 * @returns {void}
	 */
	public setReduceMotion(reduceMotion: boolean): void {
		this.appearanceService.update({ reduceMotion: reduceMotion })
	}

	/**
	 * Goes back to the original look.
	 *
	 * @public
	 * @returns {void}
	 */
	public resetAppearance(): void {
		this.appearanceService.reset()
	}

	/**
	 * Expands the sidebar or reduces it to icons.
	 *
	 * @public
	 * @param {boolean} isCompact - True to show only the icons.
	 * @returns {void}
	 */
	public setSidebar(isCompact: boolean): void {
		this.themeService.toggleBar = isCompact
	}

	//&================= TEMPLATE HELPERS ==================&\\
	/**
	 * Whether a field should show its error: wrong, and already left by the
	 * user, so nobody is corrected while still typing.
	 *
	 * @public
	 * @param {AbstractControl} control - Control to check.
	 * @returns {boolean}
	 */
	public hasError(control: AbstractControl): boolean {
		return control.invalid && control.touched && control.dirty
	}

	//&====================== PRIVATE ======================&\\
	/**
	 * Loads the options of the sex field, named in Spanish.
	 *
	 * @private
	 * @returns {void}
	 */
	private loadSexes(): void {
		this.subscriptions.add(
			this.profileService.getSexes().subscribe((sexes: sexOption[]) => {
				this.sexes = sexes.map((sex: sexOption) => ({ id: sex.id, name: SEX_LABELS[sex.name] ?? sex.name }))
			})
		)
	}

	/**
	 * Saves the picture and says how it went.
	 *
	 * @private
	 * @param {string | null} photo - The picture, or null to remove it.
	 * @param {string} message - Title of the confirmation.
	 * @returns {void}
	 */
	private savePhoto(photo: string | null, message: string): void {
		this.isSavingPhoto = true

		this.subscriptions.add(
			this.profileService.updatePhoto(photo).subscribe((done: boolean) => {
				this.isSavingPhoto = false
				if (done) this.toastMessage.add('success', message, 'Ya se ve en toda la aplicación.')
			})
		)
	}

	/**
	 * A date as a `yyyy-MM-dd` value for a native date input, in local time.
	 *
	 * @private
	 * @param {Date} date - Date to format.
	 * @returns {string}
	 */
	private toInputDate(date: Date): string {
		const month: string = String(date.getMonth() + 1).padStart(2, '0')
		const day: string = String(date.getDate()).padStart(2, '0')

		return `${date.getFullYear()}-${month}-${day}`
	}
}

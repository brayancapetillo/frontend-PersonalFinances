// -Core Angular imports
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Component, inject } from '@angular/core'
import { CommonModule } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { firstValueFrom, take } from 'rxjs'

// -Particle Engine imports
import { Engine, ParticlesOptions, RecursivePartial } from '@tsparticles/engine'
import { particlesOptions } from '@assets/animations/particles/particles'
import { NgxParticlesModule } from '@tsparticles/angular'
import { loadSlim } from '@tsparticles/slim'

// -PrimeNG UI components imports
import { InputTextModule } from 'primeng/inputtext'
import { PasswordModule } from 'primeng/password'
import { ToastModule } from 'primeng/toast'

// -FontAwesome imports
import { FaIconLibrary, FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faFacebook, faGoogle, faGithub } from '@fortawesome/free-brands-svg-icons'
import { faLock, faEnvelope, faUser } from '@fortawesome/free-solid-svg-icons'

// -Custom components and shared modules imports
import { SwitchModeComponent } from '@shared/components/layout/switch-mode/switch-mode.component'
import { CheckboxComponent } from '@shared/components/input/checkbox/checkbox.component'
import { PasswordRulesComponent } from '@shared/components/form/password-rules/password-rules.component'
import { Model3dComponent } from '@shared/components/models/model3d/model3d.component'

// -Util's import
import { isOpenAsApp } from '@shared/utils/device/device'

// -Constant's imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { APP_REGION, LANGUAGES } from '@shared/constants/global/locale/locale'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// -Util's imports
import { safeReturnUrl } from '@shared/utils/navigation/returnUrl'

// -Validators imports
import { passwordMatchValidator, passwordValidator } from '@shared/validators/forms/passwordValidator'

// -Interface's and dto's imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { controlSelector } from '@shared/types/forms/errorControl'
import { verifyEmailState } from '@shared/interfaces/dtos/auth/accountLink.dto'
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { twoFactorChallengeDTO, twoFactorState } from '@shared/interfaces/dtos/auth/twoFactor.dto'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { signInDTO } from '@shared/interfaces/dtos/auth/signIn.dto'
import { signUpDTO, signUpResultDTO } from '@shared/interfaces/dtos/auth/signUp.dto'

// -Service's imports
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'
import { AppearanceService } from '@core/services/auth/theme/appearance.service'
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'
import { UserService } from '@core/services/auth/user/user.service'
import { AuthService } from '@core/services/api/auth/auth.service'

/**
 * LoginComponent - A component that allows users to sign in or register.
 * It includes particle animations, FontAwesome integration, and PrimeNG modules.
 */
@Component({
	selector: 'app-login',
	standalone: true,
	imports: [
		CommonModule,
		ReactiveFormsModule,
		NgxParticlesModule,
		SwitchModeComponent,
		CheckboxComponent,
		PasswordRulesComponent,
		RouterLink,
		Model3dComponent,
		InputTextModule,
		PasswordModule,
		ToastModule,
		FontAwesomeModule
	],
	providers: [],
	templateUrl: './login.component.html',
	styleUrl: './login.component.scss'
})
export class LoginComponent {
	//+============= SERVICES =============+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)
	private readonly libraryIcons: FaIconLibrary = inject(FaIconLibrary)
	private readonly themeColorsService: ThemeColorsService = inject(ThemeColorsService)
	private readonly appearanceService: AppearanceService = inject(AppearanceService)
	private readonly authService: AuthService = inject(AuthService)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly userService: UserService = inject(UserService)
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly router: Router = inject(Router)

	//+============== GLOBAL ==============+\\
	public particlesOptions!: RecursivePartial<ParticlesOptions>
	public isLogin = false
	public readonly routes = APP_ROUTES
	public readonly limits = FIELD_LIMITS

	/** Whether there is room for the 3D model, which the design shows from the `lg` breakpoint. */
	public readonly isWide: boolean = window.matchMedia('(min-width: 1024px)').matches

	/** The particles never rest, so they are left out for whoever asked for less movement. */
	public readonly hasParticles: boolean = !this.appearanceService.current.reduceMotion

	/** Whether a form is on its way, so it is not sent twice. */
	public isSending: boolean = false

	//+============== FORMS ===============+\\
	public formLogin = this.formBuilder.nonNullable.group({
		email: ['', [Validators.required, Validators.email]],
		// The rules are for choosing a password: whoever chose theirs before they existed has to get in too
		password: ['', Validators.required],
		// The application on a phone is of one person, and closing it must not leave them out while the server is off
		remember: [isOpenAsApp()]
	})
	public formRegister = this.formBuilder.nonNullable.group(
		{
			// Three letters at least, not counting the spaces around
			userName: ['', [Validators.required, Validators.minLength(FIELD_LIMITS.minPersonName), Validators.pattern(/^\s*\S.*\S\s*$/)]],
			email: ['', [Validators.required, Validators.email]],
			password: ['', [Validators.required, passwordValidator]],
			confirmPassword: ['', Validators.required]
		},
		{ validators: passwordMatchValidator }
	)

	/**
	 * Constructor for the component that registers necessary icons in the FontAwesome library
	 * and paints the particles with the accent in use.
	 */
	constructor() {
		this.libraryIcons.addIcons(faUser, faLock, faFacebook, faGoogle, faGithub, faEnvelope)

		// The 300 of the palette
		this.themeColorsService.colors.pipe(take(1)).subscribe((colors: themeColors) => {
			this.particlesOptions = particlesOptions(colors.primary[3], !this.isWide)
		})
	}

	/**
	 * Initializes the particle engine with a lightweight configuration.
	 *
	 * @param {Engine} engine - Particle engine provided by `@tsparticles/engine`.
	 * @returns A promise that resolves once particle configuration is loaded.
	 */
	async particlesInit(engine: Engine): Promise<void> {
		await loadSlim(engine)
	}

	/**
	 * Toggles the `isLogin` value to switch between login and registration forms.
	 * @public
	 * @returns {void}
	 */
	public changeForm(): void {
		this.isLogin = !this.isLogin
	}

	/**
	 * What to write under a field.
	 * @public
	 * @param {AbstractControl} control - Control of the field.
	 * @param {controlSelector} selector - Which messages to use.
	 * @returns {string}
	 */
	public messageOf(control: AbstractControl, selector: controlSelector): string {
		return this.validateForm.messageOf(control, selector)
	}

	//&============ FUNCTIONS FOR LOGIN ============&\\
	/**
	 * Ticks the box from the text next to it.
	 * @public
	 * @returns {void}
	 */
	public toggleRemember(): void {
		const { remember } = this.formLogin.controls

		remember.setValue(!remember.value)
	}

	/**
	 * Handles the user login process.
	 * Validates the form and registers the user if valid.
	 * @public
	 * @returns {Promise<void>} A promise that resolves once the login process completes.
	 */
	public async login(): Promise<void> {
		if (this.isSending) return
		if (this.formLogin.invalid) {
			this.formLogin.markAllAsTouched()
			return
		}

		const credentials: signInDTO = this.formLogin.getRawValue()

		this.isSending = true

		try {
			const { data }: successResponse<sessionDTO | twoFactorChallengeDTO> = await firstValueFrom(this.authService.signIn(credentials))

			if ('twoFactorToken' in data) {
				this.askForCode({ twoFactorToken: data.twoFactorToken, isRemembered: credentials.remember })
				return
			}

			this.userService.setUserByToken(data, credentials.remember)
			this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')))
		} catch (error: unknown) {
			if (this.isNotVerified(error)) await this.askToVerify(credentials.email)
			else this.errorHandleService.errorHandleHttp('warn', error, 'signIn')
		} finally {
			this.isSending = false
		}
	}

	/**
	 * Goes to the page that asks for the code. The page the user wanted to open
	 * goes along in the address.
	 * @private
	 * @param {twoFactorState} state - What that page needs to finish.
	 * @returns {void}
	 */
	private askForCode(state: twoFactorState): void {
		this.router.navigate([APP_ROUTES.twoFactor], { state, queryParamsHandling: 'preserve' })
	}

	/**
	 * Whether the password was right but the email is still to be confirmed.
	 * @private
	 * @param {unknown} error - What the sign in failed with.
	 * @returns {boolean}
	 */
	private isNotVerified(error: unknown): boolean {
		return error instanceof HttpErrorResponse && error.error?.message === 'email not verified'
	}

	/**
	 * Sends another link, since the first one may be lost or too old, and goes to
	 * the page that explains it.
	 * @private
	 * @param {string} email - Email to confirm.
	 * @returns {Promise<void>}
	 */
	private async askToVerify(email: string): Promise<void> {
		const isSent: boolean = await firstValueFrom(this.authService.resendVerification(email)).then(
			() => true,
			() => false
		)

		this.openVerifyEmail({ email, isSent })
	}

	/**
	 * Goes to the page that waits for the email. The address travels in the
	 * history of the browser and not in the URL, which ends up in logs.
	 * @private
	 * @param {verifyEmailState} state - What that page has to know.
	 * @returns {void}
	 */
	private openVerifyEmail(state: verifyEmailState): void {
		this.router.navigate([APP_ROUTES.verifyEmail], { state })
	}

	//&============ FUNCTIONS FOR REGISTER ============&\\
	/**
	 * What to write under the confirmation of the password.
	 * @public
	 * @returns {string}
	 */
	public get confirmMessage(): string {
		return this.validateForm.confirmMessageOf(this.formRegister)
	}

	/**
	 * Handles the user registration process.
	 * Validates the form and registers the user if valid.
	 * @public
	 * @returns {Promise<void>} A promise that resolves once the registration process completes.
	 */
	public async register(): Promise<void> {
		if (this.isSending) return
		if (this.formRegister.invalid) {
			this.formRegister.markAllAsTouched()
			return
		}

		const { userName, email, password } = this.formRegister.getRawValue()
		const registerData: signUpDTO = {
			name: userName.trim(),
			email,
			password,
			birthday: null,
			idLenguage: LANGUAGES[APP_REGION.language].id,
			idSex: 1,
			lastName: null,
			phone: null
		}

		this.isSending = true

		try {
			const resSignUp: successResponse<signUpResultDTO> = await firstValueFrom(this.authService.signUp(registerData))

			if (resSignUp.success) this.openVerifyEmail({ email, isSent: resSignUp.data.emailSent })
		} catch (error: unknown) {
			this.errorHandleService.errorHandleHttp('warn', error, 'signUp')
		} finally {
			this.isSending = false
		}
	}
}

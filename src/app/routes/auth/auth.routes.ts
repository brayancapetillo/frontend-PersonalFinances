// - Angular Imports
import { Routes } from '@angular/router'

// - Guard's Imports
import { guestGuard } from '@core/guards/guest.guard'

// - component's Imports
import { SessionExpiredComponent } from '@content/components/pages/auth/session-expired/session-expired.component'
import { NotFoundComponent } from '@content/components/pages/not-found/not-found.component'
import { VerifyEmailComponent } from '@content/components/pages/auth/verify-email/verify-email.component'
import { LoginComponent } from '@content/components/pages/auth/login/login.component'

export default [
	{ path: 'login', component: LoginComponent, title: $localize`Iniciar sesión | Personal Finances`, canActivate: [guestGuard] },
	{ path: 'sessionExpired', component: SessionExpiredComponent, title: $localize`Sesión expirada | Personal Finances`, canActivate: [guestGuard] },
	{ path: 'verifyEmail', component: VerifyEmailComponent, title: $localize`Verificar correo | Personal Finances` },
	{
		path: 'twoFactor',
		loadComponent: async () =>
			(await import('@content/components/pages/auth/two-factor-sign-in/two-factor-sign-in.component')).TwoFactorSignInComponent,
		title: $localize`Código de verificación | Personal Finances`,
		canActivate: [guestGuard]
	},
	{
		path: 'forgotPassword',
		loadComponent: async () => (await import('@content/components/pages/auth/forgot-password/forgot-password.component')).ForgotPasswordComponent,
		title: $localize`Recuperar contraseña | Personal Finances`,
		canActivate: [guestGuard]
	},
	// Without the guard: the link of the email also has to work where there is a session open
	{
		path: 'resetPassword',
		loadComponent: async () => (await import('@content/components/pages/auth/reset-password/reset-password.component')).ResetPasswordComponent,
		title: $localize`Contraseña nueva | Personal Finances`
	},
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: '**', component: NotFoundComponent, title: $localize`Página no encontrada | Personal Finances` }
] as Routes

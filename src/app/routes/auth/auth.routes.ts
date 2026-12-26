// - Angular Imports
import { Routes } from '@angular/router'

// - component's Imports
import { VerifyEmailComponent } from '@content/components/pages/auth/verify-email/verify-email.component'
import { LoginComponent } from '@content/components/pages/auth/login/login.component'

export default [
	{ path: 'login', component: LoginComponent, title: 'Iniciar sesión | Personal Finances' },
	{ path: 'verifyEmail', component: VerifyEmailComponent, title: 'Verificar correo | Personal Finances' },
	{ path: '**', redirectTo: 'login' }
] as Routes

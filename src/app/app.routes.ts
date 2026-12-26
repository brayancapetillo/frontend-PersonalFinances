// - Angular Imports
import { Routes } from '@angular/router'

// - token's Imports
import { tokenGuard } from '@core/guards/token.guard'

// - component's Imports
import { DashboardComponent } from '@shared/components/layout/dashboard/dashboard.component'

export const routes: Routes = [
	{ path: 'auth', loadChildren: () => import('./routes/auth/auth.routes') },
	{ path: 'dashboard', component: DashboardComponent, loadChildren: () => import('./routes/dashboard/dashboard.routes'), canActivate: [tokenGuard] },
	// The guard of the dashboard decides whether it opens or the sign in screen does
	{ path: '', pathMatch: 'full', redirectTo: 'dashboard' },
	{
		path: '**',
		title: $localize`Página no encontrada | Personal Finances`,
		loadComponent: async () => (await import('@content/components/pages/not-found/not-found.component')).NotFoundComponent
	}
]

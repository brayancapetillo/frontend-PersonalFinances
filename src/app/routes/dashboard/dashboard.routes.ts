// - Angular Imports
import { Routes } from '@angular/router'

// - Guard's Imports
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard'

// - component's Imports
import { NotFoundComponent } from '@content/components/pages/not-found/not-found.component'
import { AnalitycsComponent } from '@content/components/pages/dashboard/analitycs/analitycs.component'
import { BudgetsComponent } from '@content/components/pages/dashboard/budgets/budgets.component'
import { CardsComponent } from '@content/components/pages/dashboard/cards/cards.component'
import { GoalsComponent } from '@content/components/pages/dashboard/goals/goals.component'
import { HomeComponent } from '@content/components/pages/dashboard/home/home.component'
import { SettingsComponent } from '@content/components/pages/dashboard/settings/settings.component'
import { TransactionsComponent } from '@content/components/pages/dashboard/transactions/transactions.component'

// - Constant's Imports
import { sectionTitle } from '@shared/constants/global/dashboard/dashboardSections'

/** Every page asks before losing changes: the forms of the navbar can be open on any of them. */
const canDeactivate = [unsavedChangesGuard]

export default [
	{ path: 'home', component: HomeComponent, title: sectionTitle('home'), canDeactivate },
	{ path: 'analitycs', component: AnalitycsComponent, title: sectionTitle('analitycs'), canDeactivate },
	{ path: 'cards', component: CardsComponent, title: sectionTitle('cards'), canDeactivate },
	{ path: 'transactions', component: TransactionsComponent, title: sectionTitle('transactions'), canDeactivate },
	{ path: 'budgets', component: BudgetsComponent, title: sectionTitle('budgets'), canDeactivate },
	{ path: 'goals', component: GoalsComponent, title: sectionTitle('goals'), canDeactivate },
	// Its sections are a parameter of the address, and opening another one can lose changes too
	{
		path: 'settings',
		component: SettingsComponent,
		title: sectionTitle('settings'),
		canDeactivate,
		runGuardsAndResolvers: 'paramsOrQueryParamsChange'
	},
	{ path: '', pathMatch: 'full', redirectTo: 'home' },
	{ path: '**', component: NotFoundComponent, data: { isInsideDashboard: true }, title: $localize`Página no encontrada | Personal Finances` }
] as Routes

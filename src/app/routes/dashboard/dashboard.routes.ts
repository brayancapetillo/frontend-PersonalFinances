// - Angular Imports
import { Routes } from '@angular/router'

// - component's Imports
import { AnalitycsComponent } from '@content/components/pages/dashboard/analitycs/analitycs.component'
import { BudgetsComponent } from '@content/components/pages/dashboard/budgets/budgets.component'
import { CardsComponent } from '@content/components/pages/dashboard/cards/cards.component'
import { GoalsComponent } from '@content/components/pages/dashboard/goals/goals.component'
import { HomeComponent } from '@content/components/pages/dashboard/home/home.component'
import { SettingsComponent } from '@content/components/pages/dashboard/settings/settings.component'
import { TransactionsComponent } from '@content/components/pages/dashboard/transactions/transactions.component'

// - Constant's Imports
import { sectionTitle } from '@shared/constants/global/dashboard/dashboardSections'

export default [
	{ path: 'home', component: HomeComponent, title: sectionTitle('home') },
	{ path: 'analitycs', component: AnalitycsComponent, title: sectionTitle('analitycs') },
	{ path: 'cards', component: CardsComponent, title: sectionTitle('cards') },
	{ path: 'transactions', component: TransactionsComponent, title: sectionTitle('transactions') },
	{ path: 'budgets', component: BudgetsComponent, title: sectionTitle('budgets') },
	{ path: 'goals', component: GoalsComponent, title: sectionTitle('goals') },
	{ path: 'settings', component: SettingsComponent, title: sectionTitle('settings') },
	{ path: '**', redirectTo: 'home' }
] as Routes

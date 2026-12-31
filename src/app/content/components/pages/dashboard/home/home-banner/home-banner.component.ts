// - Angular Imports
import { Component, inject, Input } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Observable } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'

// - Interface's Imports
import { userProfile } from '@shared/interfaces/dtos/user/profile.dto'
import { quickAction } from '@shared/interfaces/components/home/quickAction'
import { kpiTile } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'

/**
 * How some designs open the home: a greeting, what there is today, a picture, and
 * what is done most often beside it.
 *
 * @component
 * @example
 * <app-home-banner [balance]="balance" [hasAccounts]="true" [actions]="actions" />
 */
@Component({
	selector: 'app-home-banner',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, SkeletonModule],
	templateUrl: './home-banner.component.html'
})
export class HomeBannerComponent {
	//+===================== SERVICES =====================+\\
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	public readonly profile$: Observable<userProfile | null> = inject(ProfileService).profile

	//+====================== INPUT ======================+\\
	@Input({ required: true }) balance!: Pick<kpiTile, 'amount' | 'caption'>
	@Input({ required: true }) actions!: readonly quickAction[]
	@Input() hasAccounts: boolean = false
	@Input() isLoading: boolean = false

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly addIcon = faPlus

	//&==================== TEMPLATE =======================&\\
	/**
	 * Opens the transaction form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		this.quickActions.addTransaction()
	}
}

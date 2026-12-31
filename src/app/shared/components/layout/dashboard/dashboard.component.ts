// - Angular Imports
import { RouterOutlet } from '@angular/router'
import { Component, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { Subscription } from 'rxjs'

// - Component's Imports
import { SidebarComponent } from '@shared/components/layout/sidebar/sidebar.component'
import { UnsavedChangesDialogComponent } from '@shared/components/layout/unsaved-changes-dialog/unsaved-changes-dialog.component'
import { UpdateNoticeComponent } from '@shared/components/layout/update-notice/update-notice.component'
import { NavbarComponent } from '@shared/components/layout/navbar/navbar.component'
import { TabBarComponent } from '@shared/components/layout/tab-bar/tab-bar.component'

// - Constant's Imports
import { DASHBOARD_SECTIONS } from '@shared/constants/global/dashboard/dashboardSections'

// - Interface's Imports
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'
import { NoticeService } from '@core/services/pwa/notice.service'
import { TokenService } from '@core/services/auth/token/token.service'
import { SyncService } from '@core/services/offline/sync.service'

/**
 * Dashboard component of the application.
 *
 * This component serves as the primary layout for the dashboard section of the application.
 * It integrates the `SidebarComponent` and `NavbarComponent` to provide navigation and functionality.
 * The routes for the sidebar are dynamically loaded, each with an icon and corresponding navigation link.
 *
 * @component
 * @example
 * <app-dashboard></app-dashboard>
 */
@Component({
	selector: 'app-dashboard',
	standalone: true,
	imports: [SidebarComponent, NavbarComponent, TabBarComponent, UnsavedChangesDialogComponent, UpdateNoticeComponent, RouterOutlet],
	templateUrl: './dashboard.component.html',
	styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly profileService: ProfileService = inject(ProfileService)
	private readonly noticeService: NoticeService = inject(NoticeService)
	private readonly tokenService: TokenService = inject(TokenService)
	private readonly sync: SyncService = inject(SyncService)

	@ViewChild('content', { static: true }) private readonly content!: ElementRef<HTMLElement>

	private readonly subscriptions: Subscription = new Subscription()

	/**
	 * List of routes displayed in the sidebar.
	 * Each route includes an icon, a name, and a navigation link.
	 *
	 * @type {sidebarRoute[]}
	 */
	public sidebarRoute: sidebarRoute[] = [...DASHBOARD_SECTIONS]

	/**
	 * Loads the profile once for the whole section: the navbar, the sidebar and
	 * the settings screen all read the same copy. From here on this device keeps
	 * what it needs to go on without the server.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(this.profileService.load().subscribe())
		this.sync.start(this.tokenService.user?.id ?? 0)
		this.noticeService.start()
	}

	/**
	 * Takes whoever uses the keyboard past the menu and the bar. The address
	 * does not change: it belongs to the router.
	 *
	 * @public
	 * @param {Event} event - Click or key on the link.
	 * @returns {void}
	 */
	public skipToContent(event: Event): void {
		event.preventDefault()
		this.content.nativeElement.focus()
	}

	/**
	 * Releases the subscriptions.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
		this.sync.stop()
	}
}

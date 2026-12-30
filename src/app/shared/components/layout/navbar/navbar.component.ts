// - Angular Imports
import { Component, ElementRef, HostListener, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Event as RouterEvent, NavigationEnd, Router } from '@angular/router'
import { distinctUntilChanged, filter, map, Observable, startWith, Subscription } from 'rxjs'

// - Component's Imports
import { CommandPaletteComponent } from '@shared/components/layout/command-palette/command-palette.component'
import { NotificationPanelComponent } from '@shared/components/layout/notification-panel/notification-panel.component'
import { SyncPanelComponent } from '@shared/components/layout/sync-panel/sync-panel.component'
import { UserAvatarComponent } from '@shared/components/media/user-avatar/user-avatar.component'

// -FontAwesome imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faArrowRightArrowLeft,
	faBarsStaggered,
	faBell,
	faCalendarCheck,
	faCaretDown,
	faCloudArrowUp,
	faLock,
	faMagnifyingGlass,
	faMicrophone,
	faMoon,
	faPalette,
	faPlugCircleXmark,
	faPlus,
	faReceipt,
	faRightFromBracket,
	faSun,
	faUser,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { DASHBOARD_SECTIONS } from '@shared/constants/global/dashboard/dashboardSections'

// - Interface's Imports
import { appNotification, navbarMenu } from '@shared/interfaces/components/navbar/navbar'
import { syncStatus } from '@shared/interfaces/offline/offline'
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { userProfile } from '@shared/interfaces/dtos/user/profile.dto'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'
import { SessionService } from '@core/services/auth/session/session.service'
import { ThemeService } from '@core/services/auth/theme/theme.service'
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { NotificationService } from '@core/services/notifications/notification.service'
import { SyncService } from '@core/services/offline/sync.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'

/**
 * Navbar component of the application.
 *
 * It names the section on screen and holds what has to be at hand in all of
 * them: the search, registering something, the theme, the notices and the menu
 * of the user.
 *
 * @component
 * @example
 * <app-navbar></app-navbar>
 */
@Component({
	selector: 'app-navbar',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, UserAvatarComponent, NotificationPanelComponent, SyncPanelComponent, CommandPaletteComponent],
	templateUrl: './navbar.component.html',
	styleUrl: './navbar.component.scss'
})
export class NavbarComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)
	private readonly router: Router = inject(Router)
	private readonly themeService: ThemeService = inject(ThemeService)
	private readonly sessionService: SessionService = inject(SessionService)
	private readonly userService: UserService = inject(UserService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly notificationService: NotificationService = inject(NotificationService)

	/** How this device is with the server. */
	public readonly sync$: Observable<syncStatus> = inject(SyncService).status

	/** The signed in user, null until it loads. */
	public readonly profile$: Observable<userProfile | null> = inject(ProfileService).profile

	//+================ TEMPLATE CONSTANTS ================+\\
	/** Names of the buttons that change what they do. */
	public readonly labels = {
		expandMenu: $localize`Expandir el menú lateral`,
		compactMenu: $localize`Compactar el menú lateral`,
		toLight: $localize`Cambiar a tema claro`,
		toDark: $localize`Cambiar a tema oscuro`
	}

	public readonly icons = {
		menu: faBarsStaggered,
		search: faMagnifyingGlass,
		add: faPlus,
		transaction: faReceipt,
		voice: faMicrophone,
		transfer: faArrowRightArrowLeft,
		account: faWallet,
		light: faSun,
		dark: faMoon,
		bell: faBell,
		sync: faCloudArrowUp,
		offline: faPlugCircleXmark,
		open: faCaretDown,
		profile: faUser,
		security: faLock,
		appearance: faPalette,
		jobs: faCalendarCheck,
		signOut: faRightFromBracket
	}

	/** Keys that open the search, as the keyboard of the user names them. */
	public readonly searchShortcut: string = /mac|iphone|ipad/i.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'

	//+====================== STATE =======================+\\
	/** Name of the section on screen. */
	public sectionName: string = ''

	/** Menu that is open, if any. */
	public openMenu: navbarMenu | null = null

	public isSearchOpen: boolean = false
	public isToggleBar: boolean = false
	public isDarkTheme: boolean = false

	public notifications: appNotification[] = []
	public unread: number = 0

	public idUser: number = 0

	/** What had the focus before a menu or the search opened, to give it back. */
	private trigger: HTMLElement | null = null

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	/**
	 * Follows the section on screen, the preferences and the notices.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.router.events
				.pipe(
					filter((event: RouterEvent) => event instanceof NavigationEnd),
					map(() => this.router.url),
					startWith(this.router.url)
				)
				.subscribe((url: string) => {
					this.sectionName = this.sectionOf(url)
					this.openMenu = null
				})
		)

		this.subscriptions.add(this.themeService.toggleBar.subscribe((state: boolean) => (this.isToggleBar = state)))
		this.subscriptions.add(this.themeService.darkTheme.subscribe((isDark: boolean) => (this.isDarkTheme = isDark)))

		this.subscriptions.add(this.notificationService.notifications.subscribe((items: appNotification[]) => (this.notifications = items)))
		this.subscriptions.add(this.notificationService.unread.subscribe((count: number) => (this.unread = count)))

		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					map((user: signInSummary) => user.id),
					distinctUntilChanged()
				)
				.subscribe((idUser: number) => {
					this.idUser = idUser
					this.notificationService.refresh(idUser)
				})
		)
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.notificationService.refresh(this.idUser)))
	}

	/**
	 * Angular lifecycle method that is called when the component is destroyed.
	 *
	 * Releases every subscription to prevent memory leaks.
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== MENUS =======================&\\
	/**
	 * Opens a menu, or closes it if it was the open one.
	 *
	 * @public
	 * @param {navbarMenu} menu - Menu whose button was pressed.
	 * @param {Event} event - Click on the button.
	 * @returns {void}
	 */
	public toggleMenu(menu: navbarMenu, event: Event): void {
		this.trigger = event.currentTarget as HTMLElement
		this.openMenu = this.openMenu === menu ? null : menu

		// What was saved in another tab or in the screen below shows up too
		if (this.openMenu === 'notifications') this.notificationService.refresh(this.idUser)
	}

	/**
	 * Closes the open menu when the click lands outside of it.
	 *
	 * @public
	 * @param {Event} event - Click anywhere on the page.
	 * @returns {void}
	 */
	@HostListener('document:click', ['$event'])
	public onDocumentClick(event: Event): void {
		// The path instead of `closest`: the element may have left the page while handling its own click
		const isInside: boolean = event
			.composedPath()
			.some((node: EventTarget) => node instanceof HTMLElement && node.hasAttribute('data-navbar-menu') && this.host.nativeElement.contains(node))

		if (!isInside) this.openMenu = null
	}

	/**
	 * Keyboard shortcuts: Escape closes the open menu, and Ctrl + K the search.
	 *
	 * @public
	 * @param {KeyboardEvent} event - Key that was pressed.
	 * @returns {void}
	 */
	@HostListener('document:keydown', ['$event'])
	public onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && this.openMenu !== null) {
			this.openMenu = null
			this.trigger?.focus()
			return
		}

		if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
			event.preventDefault()

			// Over an open form it would take the user away from what they are typing
			if (document.querySelector('.p-dialog') !== null) return

			if (this.isSearchOpen) this.closeSearch()
			else this.openSearch()
		}
	}

	//&====================== SEARCH ======================&\\
	/**
	 * Opens the search.
	 *
	 * @public
	 * @returns {void}
	 */
	public openSearch(): void {
		this.trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
		this.openMenu = null
		this.isSearchOpen = true
	}

	/**
	 * Closes the search and leaves the focus where it was.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeSearch(): void {
		this.isSearchOpen = false
		this.trigger?.focus()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Toggles the visibility of the sidebar.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggleBar(): void {
		this.themeService.toggleBar = !this.isToggleBar
	}

	/**
	 * Switches between the light and the dark theme.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggleTheme(): void {
		this.themeService.darkTheme = !this.isDarkTheme
	}

	/**
	 * Opens the transaction form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		this.openMenu = null
		this.quickActions.addTransaction()
	}

	/**
	 * Listens to a transaction.
	 *
	 * @public
	 * @returns {void}
	 */
	public addByVoice(): void {
		this.openMenu = null
		this.quickActions.addByVoice()
	}

	/**
	 * Opens the transfer form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransfer(): void {
		this.openMenu = null
		this.quickActions.addTransfer()
	}

	/**
	 * Opens the account form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		this.openMenu = null
		this.quickActions.addAccount()
	}

	/**
	 * Marks a notice as read and goes to the screen where it is solved.
	 *
	 * @public
	 * @param {appNotification} notification - Notice that was chosen.
	 * @returns {void}
	 */
	public openNotification(notification: appNotification): void {
		this.openMenu = null
		this.notificationService.markAsRead(notification.id)
		this.router.navigateByUrl(notification.link)
	}

	/**
	 * Marks every notice as read.
	 *
	 * @public
	 * @returns {void}
	 */
	public readAllNotifications(): void {
		this.notificationService.markAllAsRead()
	}

	/**
	 * Name of the notices button, with how many are new.
	 *
	 * @public
	 * @returns {string}
	 */
	public get noticesLabel(): string {
		return this.unread > 0 ? $localize`Avisos, ${this.unread} sin leer` : $localize`Avisos`
	}

	/**
	 * Name of the button of the connection, with what is waiting.
	 *
	 * @public
	 * @param {syncStatus} status - How this device is with the server.
	 * @returns {string}
	 */
	public syncLabelOf({ isOnline, pending, refused }: syncStatus): string {
		const count: number = pending.length + refused.length

		return isOnline ? $localize`Sincronización, ${count} por enviar` : $localize`Sin conexión con tu servidor, ${count} por enviar`
	}

	/**
	 * Goes to a section of the settings.
	 *
	 * @public
	 * @param {'profile' | 'security' | 'appearance' | 'jobs'} section - Section to open.
	 * @returns {void}
	 */
	public openSettings(section: 'profile' | 'security' | 'appearance' | 'jobs'): void {
		this.openMenu = null
		this.router.navigate([APP_ROUTES.settings], { queryParams: { section } })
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

	//&===================== PRIVATE ======================&\\
	/**
	 * Name of the section an address belongs to.
	 *
	 * @private
	 * @param {string} url - Current address.
	 * @returns {string}
	 */
	private sectionOf(url: string): string {
		const path: string = url.split(/[?#]/)[0]

		return DASHBOARD_SECTIONS.find((section: sidebarRoute) => path === `${APP_ROUTES.dashboard}/${section.routeLink}`)?.name ?? ''
	}
}

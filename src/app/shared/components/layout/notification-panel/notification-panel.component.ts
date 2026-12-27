// - Angular Imports
import { Component, EventEmitter, Input, Output } from '@angular/core'
import { CommonModule } from '@angular/common'

// -FontAwesome imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'

// - Interface's Imports
import { appNotification, notificationSeverity } from '@shared/interfaces/components/navbar/navbar'

/** Colour of the icon for each severity. */
const SEVERITY_CLASS: Record<notificationSeverity, string> = {
	danger: 'text-danger',
	warning: 'text-warning',
	info: 'text-primary-400'
}

/**
 * List of notices the bell of the navbar opens.
 *
 * It only shows them and says which one was chosen: reading them and going to
 * their screen belong to the navbar.
 *
 * @component
 * @example
 * <app-notification-panel [notifications]="items" (chosen)="open($event)" (readAll)="readAll()" />
 */
@Component({
	selector: 'app-notification-panel',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule],
	templateUrl: './notification-panel.component.html'
})
export class NotificationPanelComponent {
	//+===================== INPUTS =====================+\\
	/** Notices to list, the most pressing first. */
	@Input({ required: true }) notifications: appNotification[] = []

	//+====================== OUTPUT =====================+\\
	/** The user chose a notice. */
	@Output() chosen = new EventEmitter<appNotification>()

	/** The user asked to mark all of them as read. */
	@Output() readAll = new EventEmitter<void>()

	public readonly emptyIcon = faCircleCheck

	/**
	 * Whether any notice is still unread.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasUnread(): boolean {
		return this.notifications.some((item: appNotification) => !item.isRead)
	}

	/**
	 * Colour of a notice's icon.
	 *
	 * @public
	 * @param {notificationSeverity} severity - How pressing it is.
	 * @returns {string}
	 */
	public severityClass(severity: notificationSeverity): string {
		return SEVERITY_CLASS[severity]
	}
}

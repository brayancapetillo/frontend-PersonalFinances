// - Angular Imports
import { Component, HostBinding, inject, Input } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Observable } from 'rxjs'

// - Interface's Imports
import { userProfile } from '@shared/interfaces/dtos/user/profile.dto'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'

/**
 * The signed in user's picture, or their initials while they have none.
 *
 * It fills whatever box it is placed in, and reads the shared profile by
 * itself, so changing the picture updates every place it is shown at once.
 *
 * @component
 * @example
 * <app-user-avatar class="h-10 w-10" />
 */
@Component({
	selector: 'app-user-avatar',
	standalone: true,
	imports: [CommonModule],
	templateUrl: './user-avatar.component.html'
})
export class UserAvatarComponent {
	/** Added to the classes the parent gives it, not in place of them. */
	@HostBinding('class') public readonly hostClass: string = 'block overflow-hidden rounded-full'

	/** Text for screen readers. Leave it empty where the name is already next to the picture. */
	@Input() alt: string = ''

	/** The signed in user, null until it loads. */
	public readonly profile$: Observable<userProfile | null> = inject(ProfileService).profile

	/**
	 * First letter of the name and of the last name.
	 *
	 * @public
	 * @param {userProfile} profile - The signed in user.
	 * @returns {string}
	 */
	public initials(profile: userProfile): string {
		return `${profile.name.trim().charAt(0)}${profile.lastName?.trim().charAt(0) ?? ''}`.toUpperCase()
	}
}

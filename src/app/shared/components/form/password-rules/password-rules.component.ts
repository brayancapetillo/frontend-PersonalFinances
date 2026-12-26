// - Angular Imports
import { Component, Input } from '@angular/core'
import { NgClass } from '@angular/common'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCheck, faCircle } from '@fortawesome/free-solid-svg-icons'

// - Validator's Imports
import { passwordRule, passwordRules } from '@shared/validators/forms/passwordValidator'

/**
 * What a new password must have. Each rule is ticked off while it is typed.
 *
 * @component
 * @example
 * <app-password-rules [password]="form.controls.password.value" />
 */
@Component({
	selector: 'app-password-rules',
	standalone: true,
	imports: [FontAwesomeModule, NgClass],
	template: `
		<ul class="flex flex-col gap-3 text-left">
			@for (rule of rules; track rule.label) {
				<li class="flex items-center gap-3 text-sm" [ngClass]="rule.isMet ? 'text-base-color' : 'text-base-color-secundary'">
					<fa-icon
						class="w-4 text-center"
						[ngClass]="rule.isMet ? 'text-success' : 'text-[0.4rem]'"
						[icon]="rule.isMet ? icons.met : icons.pending"
					/>
					<span>{{ rule.label }}</span
					><span class="sr-only">{{ rule.isMet ? 'cumplido' : 'pendiente' }}</span>
				</li>
			}
		</ul>
	`
})
export class PasswordRulesComponent {
	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = { met: faCheck, pending: faCircle }

	public rules: passwordRule[] = passwordRules('')

	//+===================== INPUTS =====================+\\
	@Input({ required: true }) set password(value: string) {
		this.rules = passwordRules(value)
	}
}

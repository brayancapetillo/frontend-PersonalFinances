// - Angular Imports
import { Component, Input } from '@angular/core'

/**
 * How much of a whole is taken, as a ring, and what is left as another one inside.
 *
 * @component
 * @example
 * <app-ring class="h-24 w-24" label="Línea usada" [percent]="28" />
 */
@Component({
	selector: 'app-ring',
	standalone: true,
	templateUrl: './ring.component.html',
	styleUrl: './ring.component.scss'
})
export class RingComponent {
	//+====================== INPUT ======================+\\
	/** What it measures, for whoever cannot see it. */
	@Input({ required: true }) label!: string

	/** What is taken; it can be more than 100. */
	@Input({ required: true }) percent!: number

	//&==================== TEMPLATE =======================&\\
	/** What the ring draws, which never goes around twice. */
	public get level(): number {
		return Math.max(0, Math.min(100, this.percent))
	}
}

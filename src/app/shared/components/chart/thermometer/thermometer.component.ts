// - Angular Imports
import { Component, HostBinding, Input } from '@angular/core'

/** From here on it is close to the limit, in percent. */
const WARM: number = 85

/**
 * How much of a whole is gone, as a thermometer: it changes colour as it gets
 * close to the top, and stays full when it goes past it.
 *
 * @component
 * @example
 * <app-thermometer class="h-56" label="Gasto del mes" [percent]="72" />
 */
@Component({
	selector: 'app-thermometer',
	standalone: true,
	templateUrl: './thermometer.component.html',
	styleUrl: './thermometer.component.scss'
})
export class ThermometerComponent {
	@HostBinding('class.block') public readonly isBlock: boolean = true

	//+====================== INPUT ======================+\\
	/** What it measures, for whoever cannot see it. */
	@Input({ required: true }) label!: string

	/** What is gone; it can be more than 100. Null when there is nothing to compare it with. */
	@Input({ required: true }) percent!: number | null

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly marks: readonly number[] = [100, 75, 50, 25, 0]

	//&==================== TEMPLATE =======================&\\
	/** How high it is, always inside of the tube. */
	public get level(): number {
		return Math.max(0, Math.min(100, this.percent ?? 0))
	}

	/** Its colour. */
	public get tone(): string {
		if (this.percent === null || this.percent <= WARM) return 'var(--glow)'

		return this.percent <= 100 ? 'var(--color-warning)' : 'var(--color-danger)'
	}
}

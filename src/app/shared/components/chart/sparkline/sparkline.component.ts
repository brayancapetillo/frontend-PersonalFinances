// - Angular Imports
import { Component, HostBinding, Input, OnChanges } from '@angular/core'

// - Util's Imports
import { waveThrough } from '@shared/utils/chart/curve'

/** Size of the drawing, and the room it leaves over and under the curve. */
const WIDTH: number = 100
const HEIGHT: number = 40
const MARGIN: number = 4

/** Each drawing needs its own gradient: an id is shared by the whole page. */
let drawn: number = 0

/**
 * How a figure has been moving, without axes nor numbers: only the shape.
 *
 * @component
 * @example
 * <app-sparkline class="h-12" [values]="[120, 90, 140]" />
 */
@Component({
	selector: 'app-sparkline',
	standalone: true,
	templateUrl: './sparkline.component.html'
})
export class SparklineComponent implements OnChanges {
	@HostBinding('class.block') public readonly isBlock: boolean = true

	//+====================== INPUT ======================+\\
	/** What to draw, the oldest first. */
	@Input({ required: true }) values!: readonly number[]

	//+====================== STATE ======================+\\
	public readonly gradientId: string = `sparkline-${drawn++}`
	public line: string = ''
	public area: string = ''

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Turns the figures into the curve and what there is under it.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		const wave: number[] = waveThrough(this.values)
		if (wave.length < 2) {
			this.line = this.area = ''
			return
		}

		const lowest: number = Math.min(...wave)
		const range: number = Math.max(...wave) - lowest || 1
		const points: string[] = wave.map((value: number, index: number) => {
			const x: number = (index / (wave.length - 1)) * WIDTH
			const y: number = HEIGHT - MARGIN - ((value - lowest) / range) * (HEIGHT - MARGIN * 2)

			return `${x.toFixed(1)} ${y.toFixed(1)}`
		})

		this.line = `M${points.join('L')}`
		this.area = `${this.line}V${HEIGHT}H0Z`
	}
}

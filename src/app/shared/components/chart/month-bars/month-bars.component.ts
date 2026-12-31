// - Angular Imports
import { Component, Input, OnChanges } from '@angular/core'

// - Interface's Imports
import { dataDotted } from '@shared/interfaces/components/charts/dataDottedChart'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'

/** The two bars of a month, in percent of the tallest one. */
interface monthBars {
	label: string
	/** Both figures in words */
	description: string
	income: number
	expense: number
}

/**
 * What came in and what went out each month, one bar beside the other. It takes
 * its colours from the card it is in, so it also works on a night one.
 *
 * @component
 * @example
 * <app-month-bars class="h-48" [data]="flow" />
 */
@Component({
	selector: 'app-month-bars',
	standalone: true,
	templateUrl: './month-bars.component.html',
	styleUrl: './month-bars.component.scss'
})
export class MonthBarsComponent implements OnChanges {
	//+====================== INPUT ======================+\\
	/** The months, what went out (`barSerie`) and what came in (`lineSerie`). */
	@Input({ required: true }) data!: dataDotted

	//+====================== STATE ======================+\\
	public months: monthBars[] = []

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Turns the figures into heights.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		const { labels, lineSerie, barSerie }: dataDotted = this.data
		const tallest: number = Math.max(1, ...lineSerie.data, ...barSerie.data)
		const share = (value: number): number => Math.round((value / tallest) * 100)

		this.months = labels.map((label: string, index: number) => ({
			label,
			description: `${label}: ${lineSerie.title} ${formatMoney(lineSerie.data[index])}, ${barSerie.title} ${formatMoney(barSerie.data[index])}`,
			income: share(lineSerie.data[index]),
			expense: share(barSerie.data[index])
		}))
	}
}

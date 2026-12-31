// - Angular Imports
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core'
import { CommonModule } from '@angular/common'

// - Util's Imports
import { buildMonthPeriod } from '@shared/utils/date/date'

// - Interface's Imports
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

/** Months to choose from, and how many of them come after the chosen one when there are. */
const MONTHS_SHOWN: number = 6
const MONTHS_AFTER: number = 2

/**
 * Some months in a row, to go straight to one of them.
 *
 * @component
 * @example
 * <app-month-strip [period]="period" (chosen)="showPeriod($event)" />
 */
@Component({
	selector: 'app-month-strip',
	standalone: true,
	imports: [CommonModule],
	templateUrl: './month-strip.component.html'
})
export class MonthStripComponent implements OnChanges {
	//+====================== INPUT ======================+\\
	/** The month on screen. */
	@Input({ required: true }) period!: periodRange

	//+====================== OUTPUT ======================+\\
	@Output() readonly chosen: EventEmitter<periodRange> = new EventEmitter<periodRange>()

	//+====================== STATE ======================+\\
	public months: periodRange[] = []

	//&==================== LIFE CYCLES ====================&\\
	/** Moves the strip so the month on screen stays in sight, and never past today. */
	public ngOnChanges(): void {
		const today: Date = new Date()
		const { from }: periodRange = this.period
		const monthsToToday: number = (today.getFullYear() - from.getFullYear()) * 12 + today.getMonth() - from.getMonth()
		const last: number = from.getMonth() + Math.min(MONTHS_AFTER, monthsToToday)

		this.months = Array.from({ length: MONTHS_SHOWN }, (_: unknown, index: number) =>
			buildMonthPeriod(new Date(from.getFullYear(), last - MONTHS_SHOWN + 1 + index, 1))
		)
	}

	//&==================== TEMPLATE =======================&\\
	/**
	 * Whether a month is the one on screen.
	 *
	 * @public
	 * @param {periodRange} month - Month of the strip.
	 * @returns {boolean}
	 */
	public isSelected(month: periodRange): boolean {
		return month.from.getTime() === this.period.from.getTime()
	}
}

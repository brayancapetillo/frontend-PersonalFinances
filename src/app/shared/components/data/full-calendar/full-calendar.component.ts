// - Angular Imports
import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core'

// - FullCalendar Imports
import { FullCalendarModule } from '@fullcalendar/angular'
import { CalendarOptions, EventContentArg, EventInput } from '@fullcalendar/core'
import dayGridPlugin from '@fullcalendar/daygrid'
import esLocale from '@fullcalendar/core/locales/es'
import interactionPlugin from '@fullcalendar/interaction'

// - Constant's Imports
import { APP_REGION } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { calendarDay, calendarMark } from '@shared/interfaces/components/data/calendar/calendarDay'

/** Time to know whether a click is the first of two, in milliseconds. */
const DOUBLE_CLICK_TIME: number = 300

/** Dots that fit under a figure; the rest are counted. */
const MAX_MARKS: number = 4

/**
 * Month calendar.
 *
 * The events used to be a hardcoded list of January 2025 placeholders. They
 * now arrive from the caller, and clicking a day reports the date back, which
 * is what lets a screen use the calendar to drive a filter instead of only
 * decorating the page. Two clicks in a row on the same day are reported apart,
 * and then the single one is not.
 *
 * `calendarOptions` is rebuilt on every input change rather than mutated: the
 * FullCalendar wrapper redraws when the object reference changes.
 */
@Component({
	selector: 'app-full-calendar',
	standalone: true,
	imports: [FullCalendarModule],
	templateUrl: './full-calendar.component.html',
	styleUrl: './full-calendar.component.scss'
})
export class FullCalendarComponent implements OnChanges, OnDestroy {
	//+====================== INPUT ======================+\\
	/** Days with something to show. */
	@Input() days: calendarDay[] = []

	/** Month the calendar opens on. Defaults to the current one. */
	@Input() initialDate?: Date

	//+====================== OUTPUT =====================+\\
	/** The day the user clicked. */
	@Output() dayClick = new EventEmitter<Date>()

	/** The day the user clicked twice. */
	@Output() dayDoubleClick = new EventEmitter<Date>()

	//+====================== STATE ======================+\\
	public calendarOptions: CalendarOptions = this.buildOptions()

	/** Click waiting to know whether another one follows. */
	private pendingClick: { day: number; timer: ReturnType<typeof setTimeout> } | null = null

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Rebuilds the options so the grid picks up new events or a new month.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.calendarOptions = this.buildOptions()
	}

	/**
	 * Drops the click that was waiting.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		clearTimeout(this.pendingClick?.timer)
	}

	//&====================== PRIVATE ======================&\\
	/**
	 * Tells one click from two. The browser has its own event for it, but a
	 * phone does not send it.
	 *
	 * @private
	 * @param {Date} date - Day that was clicked.
	 * @returns {void}
	 */
	private onClick(date: Date): void {
		const day: number = date.getTime()
		const isSecond: boolean = this.pendingClick?.day === day

		clearTimeout(this.pendingClick?.timer)

		if (isSecond) {
			this.pendingClick = null
			this.dayDoubleClick.emit(date)
			return
		}

		const timer = setTimeout(() => {
			this.pendingClick = null
			this.dayClick.emit(date)
		}, DOUBLE_CLICK_TIME)
		this.pendingClick = { day, timer }
	}

	/**
	 * Draws a day: its figure, and a dot for each type of category. FullCalendar takes
	 * elements here, not Angular templates.
	 *
	 * @private
	 * @param {EventContentArg} content - Day to draw.
	 * @returns {{ domNodes: Node[] }}
	 */
	private drawDay({ event }: EventContentArg): { domNodes: Node[] } {
		const marks: calendarMark[] = event.extendedProps['marks'] ?? []
		const amount: HTMLElement = this.createElement('mp-day-amount', event.title)
		const dots: HTMLElement = this.createElement('mp-day-dots')
		const hidden: number = marks.length - MAX_MARKS

		dots.title = marks.map(({ name }: calendarMark) => name).join(', ')
		dots.append(
			...marks.slice(0, MAX_MARKS).map(({ color }: calendarMark) => {
				const dot: HTMLElement = this.createElement('mp-dot mp-dot-sm')
				dot.style.backgroundColor = color
				return dot
			})
		)
		if (hidden > 0) dots.append(this.createElement('mp-day-more', `+${hidden}`))

		return { domNodes: [amount, dots] }
	}

	/**
	 * @private
	 * @param {string} className - Its classes.
	 * @param {string} text - Its text.
	 * @returns {HTMLElement}
	 */
	private createElement(className: string, text: string = ''): HTMLElement {
		const element: HTMLElement = document.createElement('span')
		element.className = className
		element.textContent = text

		return element
	}

	/**
	 * Builds a fresh options object.
	 *
	 * @private
	 * @returns {CalendarOptions}
	 */
	private buildOptions(): CalendarOptions {
		return {
			plugins: [interactionPlugin, dayGridPlugin],
			initialView: 'dayGridMonth',
			initialDate: this.initialDate ?? new Date(),
			selectable: true,
			locales: [esLocale],
			locale: APP_REGION.language,
			height: 'auto',
			stickyHeaderDates: false,
			fixedWeekCount: false,
			headerToolbar: { left: 'title', center: '', right: '' },
			events: this.days.map(
				({ start, title, isPositive, marks }: calendarDay): EventInput => ({
					title,
					start,
					allDay: true,
					className: isPositive ? 'mp-day' : 'mp-day mp-day-negative',
					extendedProps: { marks }
				})
			),
			eventContent: (content: EventContentArg) => this.drawDay(content),
			dateClick: ({ date }) => this.onClick(date),
			// A click on a marker is not a click on its day unless it is forwarded
			eventClick: ({ event }) => {
				if (event.start !== null) this.onClick(event.start)
			}
		}
	}
}

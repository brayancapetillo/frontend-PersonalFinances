// - Angular Imports
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core'

// - FullCalendar Imports
import { FullCalendarModule } from '@fullcalendar/angular'
import { CalendarOptions, EventInput } from '@fullcalendar/core'
import dayGridPlugin from '@fullcalendar/daygrid'
import esLocale from '@fullcalendar/core/locales/es'
import interactionPlugin from '@fullcalendar/interaction'

// - Constant's Imports
import { APP_REGION } from '@shared/constants/global/locale/locale'

/**
 * Month calendar.
 *
 * The events used to be a hardcoded list of January 2025 placeholders. They
 * now arrive from the caller, and clicking a day reports the date back, which
 * is what lets a screen use the calendar to drive a filter instead of only
 * decorating the page.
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
export class FullCalendarComponent implements OnChanges {
	//+====================== INPUT ======================+\\
	/** Events to paint on the grid. */
	@Input() events: EventInput[] = []

	/** Month the calendar opens on. Defaults to the current one. */
	@Input() initialDate?: Date

	//+====================== OUTPUT =====================+\\
	/** The day the user clicked. */
	@Output() dayClick = new EventEmitter<Date>()

	//+====================== STATE ======================+\\
	public calendarOptions: CalendarOptions = this.buildOptions()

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

	//&====================== PRIVATE ======================&\\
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
			events: this.events,
			dateClick: (arg) => this.dayClick.emit(arg.date),
			// A click on a marker is not a click on its day unless it is forwarded
			eventClick: (arg) => {
				if (arg.event.start !== null) this.dayClick.emit(arg.event.start)
			}
		}
	}
}

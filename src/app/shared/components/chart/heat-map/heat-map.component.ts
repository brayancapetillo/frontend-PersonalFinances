// - Angular Imports
import { Component, ElementRef, inject, ViewChild, AfterViewInit, OnChanges, OnDestroy, Input } from '@angular/core'
import { Subscription } from 'rxjs'

// - Echart's Imports
import { CalendarComponent, GridComponent, TitleComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { CalendarComponentOption, EChartsCoreOption, HeatmapSeriesOption, TooltipComponentOption, VisualMapComponentOption } from 'echarts'
import { CallbackDataParams } from 'echarts/types/dist/shared'
import { CanvasRenderer } from 'echarts/renderers'
import { HeatmapChart } from 'echarts/charts'
import * as echarts from 'echarts/core'

// - Util's Imports
import { chartTheme } from '@shared/utils/chart/chartTheme'
import { monthNames, weekdayNames } from '@shared/utils/date/date'

// - Constant's Imports
import { GRAY_SCALE, TOOLTIP_SHADOW } from '@shared/constants/colors/themeColors'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { dataHeatMapChart } from '@shared/interfaces/components/charts/dataHeatMapChart'

// - Service's Imports
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'
import { DateFormatPipe } from '@shared/pipes/dates/date-format.pipe'

/**
 * Component for displaying a heatmap chart using ECharts.
 *
 * This component visualizes data in a heatmap format based on a provided dataset.
 * It supports dynamic theme updates and responsive resizing.
 *
 * @example
 * <app-heat-map [optionChartHeatMap]="data"></app-heat-map>
 */
@Component({
	selector: 'app-heat-map',
	standalone: true,
	imports: [],
	templateUrl: './heat-map.component.html',
	styleUrl: './heat-map.component.scss'
})
export class HeatMapComponent implements AfterViewInit, OnChanges, OnDestroy {
	//+==================== REFERENCES ====================+\\
	@ViewChild('containerChart', { static: true }) containerChart!: ElementRef
	@ViewChild('heatMapChart', { static: true }) heatMapChart!: ElementRef

	//+====================== INPUT ======================+\\
	@Input({ required: true }) optionChartHeatMap!: dataHeatMapChart[]

	//+===================== SERVICES =====================+\\
	private readonly themeColorsService: ThemeColorsService = inject(ThemeColorsService)

	//+====================== PIPES =======================+\\
	private readonly pipeDateFormat: DateFormatPipe = inject(DateFormatPipe)

	//+====================== CHARTS ======================+\\
	private myChart!: echarts.EChartsType
	private firstCallResize: boolean = false

	//+====================== GLOBAL ======================+\\
	private themeSubscription!: Subscription
	private resizeContainer!: ResizeObserver
	private colors!: themeColors

	//&====================== LIFE CYCLES ======================&\\
	/**
	 * Initializes the theme subscription to monitor changes in the theme (light/dark).
	 *
	 * @constructor
	 */
	constructor() {
		this.initializeThemeSubscription()
	}

	/**
	 * Angular lifecycle hook executed after the view has been initialized.
	 * Initializes the chart and sets up a resize observer to adjust the chart size.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		this.initializeChart()
		this.setupResizeObserver()
	}

	/**
	 * Angular lifecycle hook for input changes.
	 * Updates the chart with new data.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.updateChart()
	}

	/**
	 * Angular lifecycle hook for component destruction.
	 * Unsubscribes from theme changes, disconnects the resize observer, and disposes of the chart instance.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.themeSubscription.unsubscribe()
		this.resizeContainer?.disconnect()
		this.myChart?.dispose()
	}

	//&=============== CHART INITIALIZATION AND CONFIGURATION ===============&\\
	/**
	 * Initializes the ECharts instance and applies the necessary configuration.
	 *
	 * @private
	 * @returns {void}
	 */
	private initializeChart(): void {
		echarts.use([TitleComponent, GridComponent, CalendarComponent, TooltipComponent, VisualMapComponent, HeatmapChart, CanvasRenderer])
		this.myChart = echarts.init(this.heatMapChart.nativeElement, chartTheme())
		this.updateChart()
	}

	/**
	 * Updates the chart with the latest data.
	 *
	 * @private
	 * @returns {void}
	 */
	private updateChart(): void {
		if (this.myChart) {
			this.myChart.setOption(this.optionChart())
		}
	}

	/**
	 * Constructs and returns the configuration options for the chart.
	 *
	 * @private
	 * @returns {EChartsCoreOption} Configuration options for the chart.
	 */
	private optionChart(): EChartsCoreOption {
		const textColor: string = this.colors.textSecondary
		const backgroundColor: string = this.colors.surface
		const textColorSecundary: string = this.colors.textSecondary

		return {
			tooltip: this.getTooltipConfig(textColorSecundary, backgroundColor),
			visualMap: this.getVisualMapConfig(textColor),
			calendar: this.getCalendarConfig(textColor, backgroundColor),
			series: this.getSeriesConfig()
		}
	}

	/**
	 * Returns the tooltip configuration for the chart.
	 *
	 * @private
	 * @param {string} textColorSecundary - Secondary text color.
	 * @param {string} backgroundColor - Background color of the tooltip.
	 * @returns {TooltipComponentOption} Tooltip configuration.
	 */
	private getTooltipConfig(textColorSecundary: string, backgroundColor: string): TooltipComponentOption {
		return {
			trigger: 'item',
			formatter: (params: CallbackDataParams | CallbackDataParams[]): string => {
				const dataParams: CallbackDataParams = params as CallbackDataParams

				if (!Array.isArray(dataParams.data)) return ''
				const date: string = dataParams.data[0] as string
				const value = dataParams.data[1]
				const color = dataParams.color

				const formatDate = this.pipeDateFormat.transform(`${date}T00:00:00`, 'date')

				return `
					<div class="flex flex-col rounded-md border-0">
						<div class="font-semibold text-base-color dark:text-base-color-secundary">${formatDate}</div>
						<div class="mt-1 flex gap-2 items-center">
							<div class="h-4 w-4 rounded shadow-np-input-sm" style="background-color: ${color};"></div>
							<div class="text-base-color-secundary">${value}</div>
						</div>
					</div>
				`
			},
			backgroundColor: backgroundColor,
			borderColor: backgroundColor,
			textStyle: {
				color: textColorSecundary
			},
			extraCssText: TOOLTIP_SHADOW
		}
	}

	/**
	 * Returns the visual map configuration for the chart.
	 *
	 * @private
	 * @param {string} textColor - Text color used for visual map.
	 * @returns {VisualMapComponentOption} Visual map configuration.
	 */
	private getVisualMapConfig(textColor: string): VisualMapComponentOption {
		return {
			min: 0,
			max: this.maxValue(),
			type: 'piecewise',
			orient: 'horizontal',
			left: 'center',
			top: 0,
			inRange: {
				color: this.getColorRange()
			},
			textStyle: {
				color: textColor
			}
		}
	}

	/**
	 * Returns the calendar configuration for the chart.
	 *
	 * @private
	 * @param {string} textColor - Text color used for day labels.
	 * @param {string} backgroundColor - Background color of the calendar.
	 * @returns {CalendarComponentOption} Calendar configuration.
	 */
	private getCalendarConfig(textColor: string, backgroundColor: string): CalendarComponentOption {
		return {
			cellSize: [20, 20],
			range: this.getRangeCalendar(),
			itemStyle: {
				borderWidth: 4,
				borderColor: backgroundColor,
				color: backgroundColor
			},
			yearLabel: {
				show: false
			},
			splitLine: {
				show: false
			},
			monthLabel: {
				color: this.colors.text,
				nameMap: monthNames('short')
			},
			dayLabel: {
				color: textColor,
				nameMap: weekdayNames('narrow')
			},
			top: 80,
			left: 25,
			right: 25
		}
	}

	/**
	 * Configures and returns the series options for the heatmap chart.
	 * Maps the provided data to the required format and applies styling based on the theme.
	 *
	 * @private
	 * @returns {HeatmapSeriesOption} Configuration options for the heatmap series.
	 */
	private getSeriesConfig(): HeatmapSeriesOption {
		return {
			type: 'heatmap',
			coordinateSystem: 'calendar',
			data: this.optionChartHeatMap.map((item: dataHeatMapChart) => [item.date, item.value]),
			itemStyle: {
				borderRadius: this.colors.hasRelief ? 4 : 6,
				borderColor: this.colors.hasRelief ? this.colors.shadowInset : this.colors.surface,
				borderWidth: 0.5,
				shadowBlur: 4,
				shadowColor: 'rgba(0, 0, 0, 0)'
			},
			emphasis: {
				itemStyle: {
					color: this.colors.isDark ? this.colors.highlight : 'none',
					shadowBlur: 4,
					shadowColor: this.colors.highlight
				}
			}
		}
	}

	/**
	 * Calculates and returns the maximum value from the heatmap data.
	 *
	 * @private
	 * @returns {number} Maximum value in the dataset.
	 */
	private maxValue(): number {
		return Math.max(...this.optionChartHeatMap.map((item) => item.value))
	}

	/**
	 * Determines the date range for the heatmap calendar based on available data.
	 * If no data is present, returns the current date for both start and end.
	 *
	 * @private
	 * @returns {[Date, Date]} Start and end dates for the calendar range.
	 */
	private getRangeCalendar(): [Date, Date] {
		if (!this.optionChartHeatMap.length) return [new Date(), new Date()]

		const dates = this.optionChartHeatMap.map((item) => new Date(item.date)).sort((a, b) => a.getTime() - b.getTime())

		return [dates[0] || new Date(), dates[dates.length - 1] || new Date()]
	}

	/**
	 * Generates the color range for the heatmap based on the current theme.
	 * It goes from what is closest to the card to what stands out the most, through the
	 * accent or, in the original design, through the greys.
	 *
	 * @private
	 * @returns {string[]} Array of color values for the heatmap.
	 */
	private getColorRange(): string[] {
		const half: number = GRAY_SCALE.length / 2

		if (this.colors.hasRelief) return this.colors.isDark ? GRAY_SCALE.slice(half).reverse() : GRAY_SCALE.slice(0, half)

		return this.colors.isDark ? this.colors.primary.slice(2, 9).reverse() : this.colors.primary.slice(1, 8)
	}

	/**
	 * Resizes the chart to fit its container.
	 * Ensures that the chart responds to changes in container size.
	 *
	 * @private
	 * @returns {void}
	 */
	private resizeChart(): void {
		!this.firstCallResize ? (this.firstCallResize = true) : this.myChart?.resize()
	}

	//&==================== SUSCRIPTION TO THEME SERVICE ====================&\\
	/**
	 * Initializes the subscription to monitor theme changes.
	 * Updates the chart when the theme changes (light, dark or another accent).
	 *
	 * @private
	 * @returns {void}
	 */
	private initializeThemeSubscription(): void {
		this.themeSubscription = this.themeColorsService.colors.subscribe((colors: themeColors) => {
			this.colors = colors
			this.updateChart()
		})
	}

	//&===================== OBSERVER FOR RESIZE CHART ======================&\\
	/**
	 * Sets up a resize observer for the chart container.
	 * Automatically resizes the chart when the container's size changes.
	 *
	 * @private
	 * @returns {void}
	 */
	private setupResizeObserver(): void {
		this.resizeContainer = new ResizeObserver(() => this.resizeChart())
		this.resizeContainer.observe(this.containerChart.nativeElement)
	}
}

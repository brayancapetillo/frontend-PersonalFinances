// - Angular Imports
import { Component, ElementRef, inject, ViewChild, AfterViewInit, OnChanges, OnDestroy, Input } from '@angular/core'
import { Subscription } from 'rxjs'

// - Echart's Imports
import { TooltipComponent, GridComponent, LegendComponent, TitleComponent } from 'echarts/components'
import { LineChart, BarChart, PictorialBarChart } from 'echarts/charts'
import { EChartsCoreOption, SeriesOption } from 'echarts'
import { UniversalTransition } from 'echarts/features'
import { CanvasRenderer } from 'echarts/renderers'
import * as echarts from 'echarts/core'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { dataDottedChart } from '@shared/interfaces/components/charts/dataDottedChart'

// - Constant's Imports
import { GRAY_SCALE, TOOLTIP_SHADOW } from '@shared/constants/colors/themeColors'

// - Util's Imports
import { chartTheme } from '@shared/utils/chart/chartTheme'
import { formatMoney } from '@shared/utils/format/money'

// - Service's Imports
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'

/** What ECharts gives the tooltip about each series. */
interface tooltipPoint {
	name: string
	seriesName: string
	value: number
	/** Dot with the colour of the series, already as HTML. */
	marker: string
}

@Component({
	selector: 'app-dotted-bar-chart',
	standalone: true,
	imports: [],
	templateUrl: './dotted-bar-chart.component.html',
	styleUrl: './dotted-bar-chart.component.scss'
})
export class DottedBarChartComponent implements AfterViewInit, OnChanges, OnDestroy {
	//+==================== REFERENCES ====================+\\
	@ViewChild('containerChart', { static: true }) containerChart!: ElementRef
	@ViewChild('dottedBarChart', { static: true }) dottedBarChart!: ElementRef

	//+====================== INPUT ======================+\\
	@Input({ required: true }) optionChartDotted!: dataDottedChart

	//+===================== SERVICES =====================+\\
	private readonly themeColorsService: ThemeColorsService = inject(ThemeColorsService)

	//+====================== CHARTS ======================+\\
	private myChart!: echarts.EChartsType
	private firstCallResize: boolean = false

	//+====================== GLOBAL ======================+\\
	private themeSubscription!: Subscription
	private resizeContainer!: ResizeObserver
	private colors!: themeColors

	//&====================== LIFE CYCLES ======================&\\
	/**
	 * Initializes the theme subscription.
	 */
	constructor() {
		this.initializeThemeSubscription()
	}

	/**
	 * Angular lifecycle hook after the view has been initialized.
	 * Sets up the resize observer for the chart container.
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
	 * Initializes the ECharts instance and sets its configuration.
	 * @private
	 * @returns {void}
	 */
	private initializeChart(): void {
		echarts.use([
			TitleComponent,
			TooltipComponent,
			GridComponent,
			LegendComponent,
			LineChart,
			BarChart,
			PictorialBarChart,
			CanvasRenderer,
			UniversalTransition
		])
		this.myChart = echarts.init(this.dottedBarChart.nativeElement, chartTheme())
		this.updateChart()
	}

	/**
	 * Updates the chart configuration and resizes it.
	 * @private
	 * @returns {void}
	 */
	private updateChart(): void {
		if (this.myChart) {
			this.myChart.setOption(this.optionChart())
		}
	}

	/**
	 * Returns the configuration options for the chart.
	 * @private
	 * @returns {EChartsCoreOption}
	 */
	private optionChart(): EChartsCoreOption {
		const textColor: string = this.colors.textSecondary
		const backgroundColor: string = this.colors.surface
		const textColorSecundary: string = this.colors.textSecondary

		return {
			title: {
				text: this.optionChartDotted.title,
				textStyle: {
					color: textColor
				}
			},
			tooltip: {
				trigger: 'axis',
				formatter: (points: tooltipPoint | tooltipPoint[]) => this.tooltipOf(points),
				backgroundColor: backgroundColor,
				borderColor: backgroundColor,
				textStyle: {
					color: textColorSecundary
				},
				extraCssText: TOOLTIP_SHADOW
			},
			legend: {
				show: this.optionChartDotted.showLegend,
				textStyle: {
					color: textColor
				},
				data: [this.optionChartDotted.data.barSerie.title, this.optionChartDotted.data.lineSerie.title]
			},
			xAxis: {
				type: 'category',
				axisLabel: {
					color: textColorSecundary
				},
				data: this.optionChartDotted.data.labels
			},
			yAxis: {
				axisLabel: {
					color: textColorSecundary
				},
				splitLine: { show: false }
			},
			grid: {
				bottom: '5%',
				left: '1%',
				right: '2%',
				// Room for the axis labels: with a fixed margin a narrow card cut 18,000 down to 8,000
				containLabel: true
			},
			series: [this.createSeriesLine(), this.createSeriesBar(), this.createOverlayBar(), this.createPictorialBar()]
		}
	}

	/**
	 * What the tooltip says about a month: one line per figure.
	 *
	 * The chart draws the figure of the line three times, once as the line and
	 * twice as the dotted column behind it, and by default ECharts lists them all.
	 *
	 * @private
	 * @param {tooltipPoint | tooltipPoint[]} points - What is under the pointer.
	 * @returns {string} HTML of the tooltip.
	 */
	private tooltipOf(points: tooltipPoint | tooltipPoint[]): string {
		const names: Set<string> = new Set()
		const list: tooltipPoint[] = [points].flat().filter(({ seriesName }) => !names.has(seriesName) && names.add(seriesName))
		const lines: string[] = list.map(
			({ marker, seriesName, value }) =>
				`<div style="display:flex;justify-content:space-between;gap:1.5rem"><span>${marker}${echarts.format.encodeHTML(seriesName)}</span><strong>${formatMoney(value)}</strong></div>`
		)

		return [`<div>${echarts.format.encodeHTML(list[0]?.name ?? '')}</div>`, ...lines].join('')
	}

	/**
	 * Creates a series configuration for a line chart.
	 * @private
	 * @returns {SeriesOption}
	 */
	private createSeriesLine(): SeriesOption {
		return {
			name: this.optionChartDotted.data.lineSerie.title,
			type: 'line',
			smooth: true,
			showAllSymbol: true,
			symbol: 'emptyCircle',
			symbolSize: 10,
			lineStyle: { width: this.colors.hasRelief ? 2 : 3 },
			itemStyle: { color: this.colors.line },
			data: this.optionChartDotted.data.lineSerie.data
		}
	}

	/**
	 * Creates a series configuration for a bar chart.
	 * @private
	 * @returns {SeriesOption}
	 */
	private createSeriesBar(): SeriesOption {
		return {
			name: this.optionChartDotted.data.barSerie.title,
			type: 'bar',
			barWidth: 10,
			itemStyle: {
				borderRadius: 5,
				color: this.createLinearGradientGray(4)
			},
			data: this.optionChartDotted.data.barSerie.data
		}
	}

	/**
	 * Creates a series configuration for an overlay bar chart.
	 * @private
	 * @returns {SeriesOption}
	 */
	private createOverlayBar(): SeriesOption {
		return {
			name: this.optionChartDotted.data.lineSerie.title,
			type: 'bar',
			barGap: '-100%',
			barWidth: 10,
			itemStyle: {
				color: this.colors.isDark ? this.createLinearGradientGray(8) : this.createLinearGradientGray(10)
			},
			z: -12,
			data: this.optionChartDotted.data.lineSerie.data
		}
	}

	/**
	 * Creates a series configuration for a pictorial bar chart.
	 * @private
	 * @returns {SeriesOption}
	 */
	private createPictorialBar(): SeriesOption {
		const color = this.colors.surface
		return {
			name: this.optionChartDotted.data.lineSerie.title,
			type: 'pictorialBar',
			symbol: 'rect',
			itemStyle: { color },
			emphasis: { itemStyle: { color } },
			symbolRepeat: true,
			symbolSize: [12, 4],
			symbolMargin: 1,
			z: -10,
			data: this.optionChartDotted.data.lineSerie.data
		}
	}

	/**
	 * Creates a linear gradient for the bar colors.
	 * The gradient is based on the provided index and cycles through a predefined set of colors.
	 *
	 * @private
	 * @param {number} index - The index used to determine the gradient colors.
	 * @returns {echarts.graphic.LinearGradient} A linear gradient configuration for the bar.
	 */
	private createLinearGradientGray(index: number): echarts.graphic.LinearGradient {
		const colorBarOne: string = GRAY_SCALE[(index + 2) % GRAY_SCALE.length]
		const colorBarOneSub: string = GRAY_SCALE[(index + 1) % GRAY_SCALE.length]

		return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
			{ offset: 0, color: colorBarOne },
			{ offset: 0.7, color: colorBarOne },
			{ offset: 1, color: colorBarOneSub }
		])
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

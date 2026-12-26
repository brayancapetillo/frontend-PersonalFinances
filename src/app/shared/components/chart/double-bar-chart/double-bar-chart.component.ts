// - Angular Imports
import { Component, ElementRef, inject, ViewChild, OnDestroy, AfterViewInit, Input, OnChanges } from '@angular/core'
import { Subscription } from 'rxjs'

// - Echart's Imports
import { EChartsCoreOption, SeriesOption } from 'echarts'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import * as echarts from 'echarts/core'
import {
	TitleComponent,
	ToolboxComponent,
	TooltipComponent,
	GridComponent,
	LegendComponent,
	MarkLineComponent,
	MarkPointComponent
} from 'echarts/components'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { dataBar, dataDBarChart } from '@shared/interfaces/components/charts/dataDBarChart'

// - Constant's Imports
import { TOOLTIP_SHADOW } from '@shared/constants/colors/themeColors'

// - Service's Imports
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'

/**
 * Component for rendering a double bar chart using ECharts.
 *
 * This component is responsible for initializing, updating, and managing a customizable bar chart.
 * It supports dark mode and dynamically updates based on input data and theme changes.
 *
 * @component
 * @example
 * <app-double-bar-chart [optionChartBar]="chartData"></app-double-bar-chart>
 */
@Component({
	selector: 'app-double-bar-chart',
	standalone: true,
	imports: [],
	templateUrl: './double-bar-chart.component.html',
	styleUrl: './double-bar-chart.component.scss'
})
export class DoubleBarChartComponent implements AfterViewInit, OnChanges, OnDestroy {
	//+==================== REFERENCES ====================+\\
	@ViewChild('containerChart', { static: true }) containerChart!: ElementRef
	@ViewChild('doubleBarChart', { static: true }) doubleBarChart!: ElementRef

	//+====================== INPUT ======================+\\
	@Input() optionChartBar: dataDBarChart = {
		title: '',
		showLegend: false,
		data: []
	}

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
			ToolboxComponent,
			TooltipComponent,
			GridComponent,
			LegendComponent,
			MarkLineComponent,
			MarkPointComponent,
			BarChart,
			CanvasRenderer
		])
		this.myChart = echarts.init(this.doubleBarChart.nativeElement)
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
		return {
			title: {
				text: this.optionChartBar.title,
				textStyle: {
					color: this.colors.highlight
				}
			},
			tooltip: {
				trigger: 'axis',
				backgroundColor: this.colors.surface,
				borderColor: this.colors.surface,
				textStyle: {
					color: this.colors.textSecondary
				},
				extraCssText: TOOLTIP_SHADOW
			},
			legend: {
				show: this.optionChartBar.showLegend,
				left: 'right',
				textStyle: {
					color: this.colors.textSecondary
				}
			},

			grid: {
				left: 8,
				right: 8,
				bottom: 8,
				containLabel: true
			},
			calculable: true,
			xAxis: [
				{
					type: 'category',
					axisLabel: {
						color: this.colors.textSecondary
					},
					axisLine: {
						show: true,
						lineStyle: {
							color: this.colors.textSecondary
						}
					},
					data: this.generateXdataChart()
				}
			],
			yAxis: [
				{
					type: 'value',
					splitLine: {
						lineStyle: {
							width: 0.5
						}
					}
				}
			],
			series: this.generateSerieChart()
		}
	}

	/**
	 * Generates data for the x-axis based on the input data.
	 * @private
	 * @returns {string[]}
	 */
	private generateXdataChart(): string[] {
		return this.optionChartBar.data.map((item: dataBar) => item.value).pop() ?? ['']
	}

	/**
	 * Generates series data for the chart.
	 *
	 * @private
	 * @returns {SeriesOption[]}
	 */
	private generateSerieChart(): SeriesOption[] {
		return this.optionChartBar.data.map((item: dataBar, index: number) => ({
			name: item.title,
			type: 'bar',
			itemStyle: {
				color: this.createLinearGradientBar(index),
				borderRadius: [4, 4, 0, 0]
			},
			data: item.data
		}))
	}

	/**
	 * Creates a linear gradient for the bar colors.
	 * The gradient is based on the provided index and cycles through a predefined set of colors.
	 *
	 * @private
	 * @param {number} index - The index used to determine the gradient colors.
	 * @returns {echarts.graphic.LinearGradient} A linear gradient configuration for the bar.
	 */
	private createLinearGradientBar(index: number): echarts.graphic.LinearGradient {
		const colorBarOne: string = this.colors.primary[(index + 1) % this.colors.primary.length]
		const colorBarOneSub: string = this.colors.primary[(index + 2) % this.colors.primary.length]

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

// - Angular Imports
import { AfterViewInit, Component, ElementRef, inject, Input, NgZone, OnChanges, OnDestroy, ViewChild } from '@angular/core'
import { Subscription } from 'rxjs'

// - Echart's Imports
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { EChartsCoreOption, LineSeriesOption } from 'echarts'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { dataDotted, dataSerieDotted } from '@shared/interfaces/components/charts/dataDottedChart'

// - Constant's Imports
import { TOOLTIP_SHADOW } from '@shared/constants/colors/themeColors'

// - Util's Imports
import { chartTheme } from '@shared/utils/chart/chartTheme'
import { waveThrough } from '@shared/utils/chart/curve'
import { formatMoney } from '@shared/utils/format/money'

// - Service's Imports
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'

echarts.use([LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

/**
 * What came in against what went out, month by month, as two waves: the space
 * between them is what was left.
 *
 * @component
 * @example
 * <app-flow-waves [data]="flow" />
 */
@Component({
	selector: 'app-flow-waves',
	standalone: true,
	templateUrl: './flow-waves.component.html',
	styleUrl: './flow-waves.component.scss'
})
export class FlowWavesComponent implements AfterViewInit, OnChanges, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly themeColorsService: ThemeColorsService = inject(ThemeColorsService)
	private readonly zone: NgZone = inject(NgZone)

	//+====================== INPUT ======================+\\
	/** The months, what went out (`barSerie`) and what came in (`lineSerie`). */
	@Input({ required: true }) data!: dataDotted

	@ViewChild('canvas', { static: true }) private readonly canvas!: ElementRef<HTMLElement>

	//+====================== STATE ======================+\\
	private chart?: echarts.EChartsType
	private colors!: themeColors
	private readonly resizer: ResizeObserver = new ResizeObserver(() => this.chart?.resize())
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.subscriptions.add(
			this.themeColorsService.colors.subscribe((colors: themeColors) => {
				this.colors = colors
				this.draw()
			})
		)
	}

	/**
	 * Draws the chart, and follows the size of its panel. Outside of Angular:
	 * the pointer moving over it changes nothing of the page.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		this.zone.runOutsideAngular(() => {
			this.chart = echarts.init(this.canvas.nativeElement, chartTheme())
			this.resizer.observe(this.canvas.nativeElement)
		})
		this.draw()
	}

	/**
	 * Draws the new figures.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.draw()
	}

	/**
	 * Releases the chart.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
		this.resizer.disconnect()
		this.chart?.dispose()
	}

	//&==================== TEMPLATE =======================&\\
	/** The last month in words, for whoever cannot see the drawing. */
	public get description(): string {
		const { barSerie, labels, lineSerie }: dataDotted = this.data
		const lastOf = ({ title, data }: dataSerieDotted): string => `${title} ${formatMoney(data.at(-1) ?? 0)}`

		return `${labels.at(-1) ?? ''}: ${lastOf(lineSerie)}, ${lastOf(barSerie)}`
	}

	//&===================== PRIVATE ======================&\\
	/** Sends the figures and the colours of the theme to the chart. */
	private draw(): void {
		this.chart?.setOption(this.option())
	}

	/**
	 * Everything the chart shows. It has two horizontal axes over each other: the
	 * months, which are what the pointer finds, and the points of the curves.
	 */
	private option(): EChartsCoreOption {
		const { textSecondary, text, surface, income: incomeColor, expense: expenseColor }: themeColors = this.colors
		const { labels, lineSerie, barSerie }: dataDotted = this.data
		const label = { color: textSecondary, fontSize: 12 }
		const income: number[] = waveThrough(lineSerie.data)
		const expense: number[] = waveThrough(barSerie.data)
		const grid: string = `${textSecondary}33`

		return {
			tooltip: {
				trigger: 'axis',
				valueFormatter: (value: number) => formatMoney(value),
				backgroundColor: surface,
				borderColor: 'transparent',
				padding: [10, 14],
				textStyle: { color: text },
				axisPointer: { lineStyle: { color: textSecondary, type: 'solid', opacity: 0.6 } },
				extraCssText: TOOLTIP_SHADOW
			},
			legend: {
				right: 0,
				top: 0,
				icon: 'circle',
				itemWidth: 8,
				itemHeight: 8,
				itemGap: 18,
				selectedMode: false,
				textStyle: label,
				data: [lineSerie.title, barSerie.title]
			},
			grid: { left: 0, right: 14, top: 36, bottom: 0, containLabel: true },
			xAxis: [
				{
					type: 'category',
					boundaryGap: false,
					axisLine: { show: false },
					axisTick: { show: false },
					axisLabel: { ...label, margin: 12 },
					splitLine: { show: true, lineStyle: { color: grid } },
					data: labels
				},
				{ type: 'category', boundaryGap: false, show: false, axisPointer: { show: false }, data: income.map((_: number, index: number) => index) }
			],
			yAxis: { axisLabel: label, splitNumber: 4, splitLine: { lineStyle: { color: grid } } },
			series: [
				...this.band(income, expense),
				this.wave(income, incomeColor),
				this.wave(expense, expenseColor),
				this.months(lineSerie, incomeColor),
				this.months(barSerie, expenseColor)
			]
		}
	}

	/**
	 * What there is between the two waves: an invisible floor and, over it, what
	 * there is from one to the other.
	 *
	 * @private
	 * @param {number[]} income - Curve of what came in.
	 * @param {number[]} expense - Curve of what went out.
	 * @returns {LineSeriesOption[]}
	 */
	private band(income: number[], expense: number[]): LineSeriesOption[] {
		const area: LineSeriesOption = { type: 'line', xAxisIndex: 1, stack: 'band', silent: true, symbol: 'none', lineStyle: { opacity: 0 }, z: 1 }
		const color: string = this.colors.expense

		return [
			{ ...area, tooltip: { show: false }, data: income.map((value: number, index: number) => Math.min(value, expense[index])) },
			{
				...area,
				tooltip: { show: false },
				areaStyle: {
					color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
						{ offset: 0, color: `${color}8c` },
						{ offset: 0.5, color: `${color}40` },
						{ offset: 1, color: `${color}73` }
					])
				},
				data: income.map((value: number, index: number) => Math.abs(value - expense[index]))
			}
		]
	}

	/**
	 * The line of one of the waves.
	 *
	 * @private
	 * @param {number[]} curve - Its points.
	 * @param {string} color - Its colour.
	 * @returns {LineSeriesOption}
	 */
	private wave(curve: number[], color: string): LineSeriesOption {
		return {
			type: 'line',
			xAxisIndex: 1,
			silent: true,
			tooltip: { show: false },
			symbol: 'none',
			lineStyle: { color, width: 2.5 },
			z: 3,
			data: curve
		}
	}

	/**
	 * The figures themselves: a point in each month, which is what the pointer
	 * finds and the legend names. The line is already drawn.
	 *
	 * @private
	 * @param {dataSerieDotted} serie - Its name and its figures.
	 * @param {string} color - Its colour.
	 * @returns {LineSeriesOption}
	 */
	private months({ title, data }: dataSerieDotted, color: string): LineSeriesOption {
		return {
			name: title,
			type: 'line',
			symbol: 'circle',
			symbolSize: 7,
			showAllSymbol: true,
			itemStyle: { color },
			lineStyle: { opacity: 0 },
			z: 4,
			data
		}
	}
}

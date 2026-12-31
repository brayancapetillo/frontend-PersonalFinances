// - Angular Imports
import { CommonModule } from '@angular/common'
import { AfterViewInit, Component, ElementRef, EventEmitter, inject, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild } from '@angular/core'
import { Subscription } from 'rxjs'

// - Echart's Imports
import { EChartsCoreOption, PieSeriesOption } from 'echarts'
import { PieChart } from 'echarts/charts'
import { TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'

// - Constant's Imports
import { TOOLTIP_SHADOW } from '@shared/constants/colors/themeColors'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'
import { doughnutSlice } from '@shared/interfaces/components/charts/dataDoughnutChart'

// - Util's Imports
import { chartTheme } from '@shared/utils/chart/chartTheme'
import { reliefShadow } from '@shared/utils/chart/relief'
import { formatMoney } from '@shared/utils/format/money'

// - Service's Imports
import { ThemeColorsService } from '@core/services/auth/theme/theme-colors.service'

/** Radii and place of the ring, the same for what is drawn under it. */
const RING: Pick<PieSeriesOption, 'radius' | 'center'> = { radius: ['60%', '88%'], center: ['50%', '50%'] }

/** Smallest angle of a piece, in degrees: a thinner one could not be touched. */
const MIN_ANGLE: number = 6

/**
 * Doughnut whose pieces can be clicked, with the total in the middle.
 *
 * @component
 * @example
 * <app-doughnut-chart title="Total" [slices]="slices" [total]="total" (sliceClick)="open($event)" />
 */
@Component({
	selector: 'app-doughnut-chart',
	standalone: true,
	imports: [CommonModule],
	templateUrl: './doughnut-chart.component.html'
})
export class DoughnutChartComponent implements AfterViewInit, OnChanges, OnDestroy {
	//+==================== REFERENCES ====================+\\
	@ViewChild('container', { static: true }) private readonly container!: ElementRef<HTMLElement>
	@ViewChild('chart', { static: true }) private readonly chartElement!: ElementRef<HTMLElement>

	//+====================== INPUT ======================+\\
	@Input({ required: true }) slices!: doughnutSlice[]
	@Input({ required: true }) total!: number

	/** What the total is of. */
	@Input({ required: true }) title!: string

	//+====================== OUTPUT =====================+\\
	/** Key of the piece that was clicked. */
	@Output() readonly sliceClick: EventEmitter<string> = new EventEmitter<string>()

	//+===================== SERVICES =====================+\\
	private readonly themeColorsService: ThemeColorsService = inject(ThemeColorsService)
	private readonly zone: NgZone = inject(NgZone)

	//+====================== STATE ======================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	private chart: echarts.EChartsType | null = null
	private colors!: themeColors
	private readonly resizing: ResizeObserver = new ResizeObserver(() => this.chart?.resize())
	private readonly themeSubscription: Subscription = this.themeColorsService.colors.subscribe((colors: themeColors) => {
		this.colors = colors
		this.draw()
	})

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		echarts.use([TooltipComponent, PieChart, CanvasRenderer])
		this.chart = echarts.init(this.chartElement.nativeElement, chartTheme())
		this.chart.on('click', ({ dataIndex }) => {
			const slice: doughnutSlice | undefined = this.slices[dataIndex]
			if (slice?.isClickable === true) this.zone.run(() => this.sliceClick.emit(slice.key))
		})
		this.draw()
		this.resizing.observe(this.container.nativeElement)
	}

	/**
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.draw()
	}

	/**
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.themeSubscription.unsubscribe()
		this.resizing.disconnect()
		this.chart?.dispose()
	}

	//&===================== PRIVATE =====================&\\
	/**
	 * Draws everything again, so going into a category and coming back opens the
	 * ring from the start.
	 *
	 * @private
	 * @returns {void}
	 */
	private draw(): void {
		this.chart?.setOption(this.option, true)
	}

	private get option(): EChartsCoreOption {
		const isStill: boolean = matchMedia('(prefers-reduced-motion: reduce)').matches

		return {
			animation: !isStill,
			animationDuration: 600,
			tooltip: {
				trigger: 'item',
				confine: true,
				backgroundColor: this.colors.surface,
				borderColor: this.colors.surface,
				textStyle: { color: this.colors.textSecondary },
				extraCssText: TOOLTIP_SHADOW,
				// The names are written by the user: they are text, never code of the page
				formatter: ({ name, value, percent }: { name: string; value: number; percent: number }) =>
					`${echarts.format.encodeHTML(name)}<br><strong>${formatMoney(value)}</strong> · ${Math.round(percent)}%`
			},
			series: this.colors.hasRelief ? [this.relief(10), this.relief(-10), this.ring] : [this.ring]
		}
	}

	/**
	 * The raised edge under the ring, on one of its sides.
	 *
	 * @private
	 * @param {number} offset - Where its shadow falls.
	 * @returns {PieSeriesOption}
	 */
	private relief(offset: number): PieSeriesOption {
		return {
			...RING,
			type: 'pie',
			silent: true,
			animation: false,
			label: { show: false },
			itemStyle: { color: this.colors.surface, ...reliefShadow(this.colors, offset) },
			data: [{ value: 1 }]
		}
	}

	private get ring(): PieSeriesOption {
		return {
			...RING,
			type: 'pie',
			minAngle: MIN_ANGLE,
			padAngle: this.slices.length > 1 ? 2 : 0,
			label: { show: false },
			labelLine: { show: false },
			itemStyle: { borderRadius: 6 },
			emphasis: { scaleSize: 6 },
			data: this.slices.map(({ name, value, color, opacity, isClickable }: doughnutSlice) => ({
				name,
				value,
				cursor: isClickable ? 'pointer' : 'default',
				itemStyle: { color, opacity }
			}))
		}
	}
}

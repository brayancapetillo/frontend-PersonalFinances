// - Angular Imports
import { Component, HostBinding, inject, Input, OnChanges } from '@angular/core'

// - Component's Imports
import { DottedBarChartComponent } from '@shared/components/chart/dotted-bar-chart/dotted-bar-chart.component'
import { FlowWavesComponent } from '@shared/components/chart/flow-waves/flow-waves.component'

// - Interface's Imports
import { dataDotted, dataDottedChart } from '@shared/interfaces/components/charts/dataDottedChart'

// - Service's Imports
import { AppearanceService } from '@core/services/auth/theme/appearance.service'

/**
 * What came in against what went out, drawn the way of the design in use: bars
 * with a line over them, or two waves.
 *
 * @component
 * @example
 * <app-money-flow [data]="flow" />
 */
@Component({
	selector: 'app-money-flow',
	standalone: true,
	imports: [DottedBarChartComponent, FlowWavesComponent],
	templateUrl: './money-flow.component.html'
})
export class MoneyFlowComponent implements OnChanges {
	@HostBinding('class') public readonly hostClass: string = 'block h-full'

	//+====================== INPUT ======================+\\
	/** The months, what went out (`barSerie`) and what came in (`lineSerie`). */
	@Input({ required: true }) data!: dataDotted

	//+====================== STATE ======================+\\
	public readonly isWaves: boolean = inject(AppearanceService).theme.flowChart === 'waves'
	public bars: dataDottedChart = {
		title: '',
		showLegend: true,
		data: { labels: [], barSerie: { title: '', data: [] }, lineSerie: { title: '', data: [] } }
	}

	//&==================== LIFE CYCLES ====================&\\
	public ngOnChanges(): void {
		this.bars = { ...this.bars, data: this.data }
	}
}

import { Component, Input, TemplateRef } from '@angular/core'
import { dataColumn, statusTableEnum, typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'
import { TableModule } from 'primeng/table'
import { Tag, TagModule } from 'primeng/tag'
import { DateFormatPipe } from '@shared/pipes/dates/date-format.pipe'
import { CommonModule } from '@angular/common'
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { transactionTypeDetail, TransactionTypeDetails } from '@shared/constants/global/transaction/transaction'
// - Directive's Imports
import { RegionNameDirective } from '@shared/directives/region-name.directive'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'

@Component({
	selector: 'app-table-simple',
	standalone: true,
	imports: [CategoryLabelComponent, RegionNameDirective, TableModule, TagModule, DateFormatPipe, CommonModule],
	templateUrl: './table-simple.component.html',
	styleUrl: './table-simple.component.scss'
})
export class TableSimpleComponent<T, R> {
	@Input({ required: true }) dataTable: Partial<T>[] = []
	@Input({ required: true }) columns: dataColumn<R>[] = []

	/** What a screen reader calls the table. */
	@Input() name: string = $localize`Movimientos`

	/** Currency used by the BALANCE rows. */
	@Input() currencyCode: string = CURRENCY_CODE

	/** Buttons of each row, given the index it has in `dataTable`. Without it there is no such column. */
	@Input() actions: TemplateRef<{ $implicit: number }> | null = null

	public typeRow = typeRow

	constructor() {}

	getSeverity(value: number, typeStatus: statusTableEnum): Tag['severity'] {
		if (typeStatus === statusTableEnum.TYPE_TRANSACTION) {
			return TransactionTypeDetails.find((item: transactionTypeDetail) => item.id === value)?.severity ?? undefined
		}

		return undefined
	}

	getValueStatus(value: number, typeStatus: statusTableEnum): string {
		if (typeStatus === statusTableEnum.TYPE_TRANSACTION) {
			return TransactionTypeDetails.find((item: transactionTypeDetail) => item.id === value)?.name ?? ''
		}

		return 'error'
	}
}

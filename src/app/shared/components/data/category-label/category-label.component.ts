// - Angular Imports
import { Component, HostBinding, Input, OnChanges } from '@angular/core'

// - PrimeNG Imports
import { TooltipModule } from 'primeng/tooltip'

// - Util's Imports
import { categoryColor } from '@shared/utils/color/categoryColor'

/**
 * Name of a category: the colour of its type before it, and a mark after the ones the user
 * created, which are the only ones that do not change with the language.
 *
 * @component
 * @example
 * <app-category-label [idCategoryType]="item.idCategoryType" [name]="item.categoryName" [isOwn]="item.isOwnCategory" />
 */
@Component({
	selector: 'app-category-label',
	standalone: true,
	imports: [TooltipModule],
	templateUrl: './category-label.component.html'
})
export class CategoryLabelComponent implements OnChanges {
	@HostBinding('class') public readonly hostClass: string = 'inline-flex min-w-0 max-w-full'

	//+====================== INPUT ======================+\\
	@Input({ required: true }) name!: string

	/** Its type, which is what has a colour. Null for what has no category, like a transfer. */
	@Input({ required: true }) idCategoryType!: number | null

	/** Whether the user created it. */
	@Input() isOwn: boolean = false

	//+====================== STATE ======================+\\
	public color: string = ''

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.color = categoryColor(this.idCategoryType)
	}
}

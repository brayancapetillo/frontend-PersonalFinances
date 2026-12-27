// - Angular Imports
import { AfterViewInit, Directive, ElementRef, inject, Input } from '@angular/core'

/**
 * Names the region PrimeNG draws inside a carousel or a table, which it leaves
 * without one, and lets the arrow keys scroll it when it is wider than its card.
 *
 * @directive
 * @example
 * <p-carousel appRegionName="Mis cuentas" />
 */
@Directive({ selector: '[appRegionName]', standalone: true })
export class RegionNameDirective implements AfterViewInit {
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)

	@Input({ required: true }) appRegionName!: string

	/**
	 * Waits for the view: the region belongs to the component of PrimeNG.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		const region: HTMLElement | null = this.host.nativeElement.querySelector('.p-carousel, .p-datatable-wrapper')
		if (region === null) return

		region.setAttribute('role', 'region')
		region.setAttribute('aria-label', this.appRegionName)
		if (region.classList.contains('p-datatable-wrapper')) region.tabIndex = 0
	}
}

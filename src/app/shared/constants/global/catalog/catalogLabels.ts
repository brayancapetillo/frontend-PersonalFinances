/**
 * Names of the catalogues of the API, which are seeded in English and are the
 * same for everybody. A brand, like Netflix, has no entry: it stays as it is.
 */
const CATALOG_LABELS: Record<string, string> = {
	// Kinds of account
	Debit: $localize`Débito`,
	Credit: $localize`Crédito`,
	cash: $localize`Efectivo`,
	voucher: $localize`Vales`,

	// Entries of the list of banks that are not a brand
	Efectivo: $localize`Efectivo`,
	'Otro emisor de vales': $localize`Otro emisor de vales`,

	// Kinds of category
	Income: $localize`Ingresos`,
	'Fixed Expenses': $localize`Gastos fijos`,
	'Variable Expenses': $localize`Gastos variables`,
	'Savings and Investments': $localize`Ahorro e inversión`,
	Debts: $localize`Deudas`,
	Home: $localize`Hogar`,
	'Health and Wellness': $localize`Salud y bienestar`,
	Education: $localize`Educación`,
	Pets: $localize`Mascotas`,
	'Donations and Charity': $localize`Donaciones`,
	Taxes: $localize`Impuestos`,
	'Leisure and Vacations': $localize`Ocio y vacaciones`,
	Technology: $localize`Tecnología`,

	// Categories
	Salary: $localize`Salario`,
	Investments: $localize`Inversiones`,
	Bonuses: $localize`Bonos`,
	Reimbursements: $localize`Reembolsos`,
	'Other Income': $localize`Otros ingresos`,
	'Rent/Mortgage': $localize`Renta o hipoteca`,
	water: $localize`Agua`,
	electricity: $localize`Luz`,
	gas: $localize`Gas`,
	'Internet and Phone': $localize`Internet y teléfono`,
	health: $localize`Salud`,
	home: $localize`Hogar`,
	auto: $localize`Auto`,
	'Loan Payments': $localize`Pagos de préstamos`,
	Food: $localize`Comida`,
	Transportation: $localize`Transporte`,
	Entertainment: $localize`Entretenimiento`,
	'Dining Out': $localize`Comer fuera`,
	Clothing: $localize`Ropa`,
	Shopping: $localize`Compras`,
	'Emergency Savings': $localize`Ahorro para emergencias`,
	'Retirement Fund': $localize`Fondo de retiro`,
	'Stock Investments': $localize`Inversiones en acciones`,
	'Vacation Savings': $localize`Ahorro para vacaciones`,
	'Credit Cards': $localize`Tarjetas de crédito`,
	'Student Loans': $localize`Préstamos estudiantiles`,
	'Personal Loans': $localize`Préstamos personales`,
	Maintenance: $localize`Mantenimiento`,
	Repairs: $localize`Reparaciones`,
	Decoration: $localize`Decoración`,
	Supplies: $localize`Artículos del hogar`,
	'Medical Consultations': $localize`Consultas médicas`,
	Medications: $localize`Medicinas`,
	Gym: $localize`Gimnasio`,
	Therapy: $localize`Terapia`,
	'Tuition and Fees': $localize`Colegiaturas y cuotas`,
	'School Supplies': $localize`Útiles escolares`,
	'Courses and Workshops': $localize`Cursos y talleres`,
	'Veterinary Care': $localize`Veterinario`,
	'Toys and Accessories': $localize`Juguetes y accesorios`,
	'Donations to NGOs': $localize`Donaciones a asociaciones`,
	'Support to Family/Friends': $localize`Apoyo a familia o amigos`,
	'Income Taxes': $localize`Impuesto sobre la renta`,
	'Property Taxes': $localize`Predial`,
	Travel: $localize`Viajes`,
	'Weekend Getaways': $localize`Escapadas de fin de semana`,
	'Recreational Activities': $localize`Actividades recreativas`,
	'Electronic Devices': $localize`Aparatos electrónicos`,
	'Software and Apps': $localize`Software y aplicaciones`
}

/** The same names without capitals: databases seeded at different times do not agree on them. */
const LABELS_BY_KEY: ReadonlyMap<string, string> = new Map(Object.entries(CATALOG_LABELS).map(([name, label]) => [name.toLowerCase(), label]))

/**
 * Name of a catalogue entry in the language of the user.
 *
 * @param {string} name - Name as the API sends it.
 * @returns {string} The same one when it has no translation.
 */
export const catalogLabel = (name: string): string => LABELS_BY_KEY.get(name.trim().toLowerCase()) ?? name

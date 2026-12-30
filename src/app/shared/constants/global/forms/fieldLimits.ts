/** Longest text each field takes, and smallest and largest amount. The backend applies the same ones. */
export const FIELD_LIMITS = {
	/** First and last name of a person */
	personName: 255,
	minPersonName: 3,
	/** Name the user gives to a goal, to a scheduled movement or to a concept */
	name: 100,
	/** Note of a movement */
	note: 1000,
	/** Why money went in or out of a goal */
	goalNote: 200,
	categoryName: 50,
	street: 150,
	/** Neighborhood, city and state */
	place: 100,
	phone: 10,
	zipCode: 5,
	password: 72,
	minAmount: 0.01,
	amount: 999999.99
} as const

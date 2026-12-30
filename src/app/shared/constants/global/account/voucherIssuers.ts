// - Constant's Imports
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'

// - Model's Imports
import { Bank } from '@shared/models/bank/bank'

// - Type's Imports
import { tBank } from '@shared/types/global/bank/bank'

/** Entries of the bank catalogue that issue vouchers, and do not have any other account. */
export const VOUCHER_ISSUERS: readonly tBank[] = ['Edenred', 'Sí Vale', 'Pluxee', 'Efectivale', 'Broxel', 'Toka', 'Otro emisor de vales']

/** The same ones as they arrive: the only one that is not a brand is translated. */
const ISSUER_LABELS: ReadonlySet<string> = new Set(VOUCHER_ISSUERS.map((name: tBank) => catalogLabel(name)))

/**
 * Whether an entry of the bank catalogue issues vouchers.
 *
 * @param {Bank} bank - The entry.
 * @returns {boolean}
 */
export const isVoucherIssuer = ({ name }: Bank): boolean => ISSUER_LABELS.has(name)

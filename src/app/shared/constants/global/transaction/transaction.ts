// -Interface's Imports
import { tableTransaction, transactionTypeEnum } from '@shared/interfaces/components/data/table/tableTransaction'
import { columnDetail } from '@shared/interfaces/components/data/table/tablePrimeNg'

// -PrimeNg's Imports
import { Tag } from 'primeng/tag'

// +============ TYPES =============+
export type typetableTransaction = keyof tableTransaction

// +============ CONSTANTS =============+
export const TableTransactionColumns: columnDetail<typetableTransaction>[] = [
	{ columnName: 'id', name: 'ID', widthColumn: 5 },
	{ columnName: 'idCategory', name: $localize`ID Categoría`, widthColumn: 8 },
	{ columnName: 'idAccount', name: $localize`ID Cuenta`, widthColumn: 8 },
	{ columnName: 'amount', name: $localize`Monto`, widthColumn: 8 },
	{ columnName: 'transactionDate', name: $localize`Fecha`, widthColumn: 12 },
	{ columnName: 'idTransactionType', name: $localize`Tipo de transacción`, widthColumn: 12 },
	{ columnName: 'thirdParties', name: $localize`Terceros`, widthColumn: 10 },
	{ columnName: 'description', name: $localize`Descripción`, widthColumn: 18 },
	{ columnName: 'createdAt', name: $localize`Fecha de registro`, widthColumn: 12 },
	{ columnName: 'nameCategory', name: $localize`Categoría`, widthColumn: 12 },
	{ columnName: 'idCategoryType', name: $localize`ID Tipo de Categoría`, widthColumn: 12 },
	{ columnName: 'categoryTypeName', name: $localize`Tipo de categoría`, widthColumn: 12 },
	{ columnName: 'nameAccount', name: $localize`Cuenta`, widthColumn: 15 },
	{ columnName: 'idBank', name: $localize`ID Banco`, widthColumn: 8 },
	{ columnName: 'idAccountType', name: $localize`ID Tipo de Cuenta`, widthColumn: 8 },
	{ columnName: 'balance', name: $localize`Saldo de la cuenta`, widthColumn: 12 },
	{ columnName: 'accountNumber', name: $localize`Número de cuenta`, widthColumn: 8 },
	{ columnName: 'bankCreatedAt', name: $localize`Alta de la cuenta`, widthColumn: 12 },
	{ columnName: 'bankUpdatedAt', name: $localize`Último cambio de la cuenta`, widthColumn: 12 },
	{ columnName: 'nameBank', name: $localize`Banco`, widthColumn: 12 },
	{ columnName: 'accountType', name: $localize`Tipo de cuenta`, widthColumn: 12 }
]

export const TransactionTypeDetails: transactionTypeDetail[] = [
	{ id: transactionTypeEnum.NOT_REQUIRED, name: $localize`No necesario`, severity: 'danger' },
	{ id: transactionTypeEnum.REQUIRED, name: $localize`Necesario`, severity: 'success' },
	{ id: transactionTypeEnum.OPTIONAL, name: $localize`Opcional`, severity: 'warning' }
]

// +============ INTERFACES =============+
export interface transactionTypeDetail {
	id: transactionTypeEnum
	name: string
	severity: Tag['severity']
}

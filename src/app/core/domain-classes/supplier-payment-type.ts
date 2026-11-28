export enum SupplierPaymentType {
  Cash = 1,
  BankTransfer = 2,
  Cheque = 3,
  Credit = 4,
}

export const supplierPaymentTypeOptions = [
  { id: SupplierPaymentType.Cash, name: 'PAYMENT_TYPE_CASH' },
  { id: SupplierPaymentType.BankTransfer, name: 'PAYMENT_TYPE_BANK_TRANSFER' },
  { id: SupplierPaymentType.Cheque, name: 'PAYMENT_TYPE_CHEQUE' },
  { id: SupplierPaymentType.Credit, name: 'PAYMENT_TYPE_CREDIT' },
];

/** Maps supplier payment type to ACCPaymentMethod used on PO payments. */
export function mapSupplierPaymentTypeToPaymentMethod(
  paymentType?: SupplierPaymentType | number | null
): number | null {
  switch (paymentType) {
    case SupplierPaymentType.Cash:
      return 1; // Cash
    case SupplierPaymentType.BankTransfer:
      return 5; // Net Banking / Bank Transfer
    case SupplierPaymentType.Cheque:
      return 6; // Cheque
    case SupplierPaymentType.Credit:
      return 7; // Credit
    default:
      return null;
  }
}

export enum SupplierPaymentTerms {
  Cash = 1,
  Days7 = 2,
  Days14 = 3,
  Days15 = 4,
  Days30 = 5,
  Days45 = 6,
  Days60 = 7,
  Days90 = 8,
  Cheque = 9,
  BillToBill = 10,
}

export const supplierPaymentTermsOptions = [
  { id: SupplierPaymentTerms.Cash, name: 'PAYMENT_TERMS_CASH' },
  { id: SupplierPaymentTerms.Days7, name: 'PAYMENT_TERMS_7_DAYS' },
  { id: SupplierPaymentTerms.Days14, name: 'PAYMENT_TERMS_14_DAYS' },
  { id: SupplierPaymentTerms.Days15, name: 'PAYMENT_TERMS_15_DAYS' },
  { id: SupplierPaymentTerms.Days30, name: 'PAYMENT_TERMS_30_DAYS' },
  { id: SupplierPaymentTerms.Days45, name: 'PAYMENT_TERMS_45_DAYS' },
  { id: SupplierPaymentTerms.Days60, name: 'PAYMENT_TERMS_60_DAYS' },
  { id: SupplierPaymentTerms.Days90, name: 'PAYMENT_TERMS_90_DAYS' },
  { id: SupplierPaymentTerms.Cheque, name: 'PAYMENT_TERMS_CHEQUE' },
  { id: SupplierPaymentTerms.BillToBill, name: 'PAYMENT_TERMS_BILL_TO_BILL' },
];

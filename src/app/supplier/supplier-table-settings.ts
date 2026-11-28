import { TableSettingJson } from "@core/domain-classes/table-setting-json";

export const SupplierTableSettings: TableSettingJson[] = [
  {
    key: 'action',
    header: 'ACTION',
    width: 100,
    type: 'text',
    isVisible: true,
    orderNumber: 1,
    allowSort: false
  },
  {
    key: 'supplierName',
    header: 'SUPPLIER_NAME',
    width: 160,
    type: 'text',
    isVisible: true,
    orderNumber: 2,
    allowSort: true
  },
  {
    key: 'contactPerson',
    header: 'CONTACT_PERSON',
    width: 140,
    type: 'text',
    isVisible: true,
    orderNumber: 3,
    allowSort: false
  },
  {
    key: 'email',
    header: 'EMAIL',
    width: 180,
    type: 'text',
    isVisible: true,
    orderNumber: 4,
    allowSort: true
  },
  {
    key: 'taxNumber',
    header: 'TRN_NUMBER',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 5,
    allowSort: false
  },
  {
    key: 'mobileNo',
    header: 'MOBILE_NUMBER',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 6,
    allowSort: true
  },
  {
    key: 'phoneNo',
    header: 'PHONE_NUMBER',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 7,
    allowSort: false
  },
  {
    key: 'paymentTerms',
    header: 'PAYMENT_TERMS',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 8,
    allowSort: false
  },
  {
    key: 'paymentType',
    header: 'PAYMENT_TYPE',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 9,
    allowSort: false
  },
  {
    key: 'bankName',
    header: 'BANK_NAME',
    width: 140,
    type: 'text',
    isVisible: true,
    orderNumber: 10,
    allowSort: false
  },
  {
    key: 'accountHolderName',
    header: 'ACCOUNT_HOLDER_NAME',
    width: 150,
    type: 'text',
    isVisible: true,
    orderNumber: 11,
    allowSort: false
  },
  {
    key: 'accountNumber',
    header: 'ACCOUNT_NUMBER',
    width: 140,
    type: 'text',
    isVisible: true,
    orderNumber: 12,
    allowSort: false
  },
  {
    key: 'branchName',
    header: 'BRANCH_NAME',
    width: 130,
    type: 'text',
    isVisible: true,
    orderNumber: 13,
    allowSort: false
  },
  {
    key: 'iban',
    header: 'IBAN',
    width: 160,
    type: 'text',
    isVisible: true,
    orderNumber: 14,
    allowSort: false
  },
  {
    key: 'swiftCode',
    header: 'SWIFT_CODE',
    width: 120,
    type: 'text',
    isVisible: true,
    orderNumber: 15,
    allowSort: false
  },
  {
    key: 'country',
    header: 'COUNTRY',
    width: 120,
    type: 'text',
    isVisible: true,
    orderNumber: 16,
    allowSort: true
  },
  {
    key: 'city',
    header: 'CITY',
    width: 120,
    type: 'text',
    isVisible: true,
    orderNumber: 17,
    allowSort: false
  },
  {
    key: 'website',
    header: 'WEBSITE',
    width: 140,
    type: 'text',
    isVisible: true,
    orderNumber: 18,
    allowSort: true
  }
];

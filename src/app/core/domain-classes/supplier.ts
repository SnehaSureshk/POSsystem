import { EntityState } from './entity-state';
import { ContactAddress } from './contact-address';
import { SupplierPaymentTerms } from './supplier-payment-terms';
import { SupplierPaymentType } from './supplier-payment-type';

export interface Supplier {
  id: string;
  supplierName: string;
  contactPerson: string;
  mobileNo: string;
  phoneNo: string;
  objectState?: EntityState;
  isDeleted?: boolean;
  isVerify?: boolean;
  isSendMail?: boolean;
  billingAddress?: ContactAddress | null;
  shippingAddress?: ContactAddress | null;
  description: string;
  website: string;
  url?: string;
  imageUrl?: string;
  logo?: string;
  isImageUpload?: boolean;
  email?: string;
  taxNumber?: string;
  paymentTerms?: SupplierPaymentTerms | null;
  paymentType?: SupplierPaymentType | null;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  iban?: string;
  swiftCode?: string;
  branchName?: string;
  billingAddressId?: string;
  shippingAddressId?: string;
  country?: string;
  city?: string;
}

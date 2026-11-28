import { buildCountriesAndCities } from './country-city-data';

const STORAGE_KEY = 'posdemo_mock_db_v2';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function paginate<T>(items: T[], skip = 0, pageSize = 30): T[] {
  const size = pageSize > 0 ? pageSize : items.length;
  return items.slice(skip, skip + size);
}

export function paginationHeader(totalCount: number, pageSize = 30, skip = 0) {
  const size = pageSize > 0 ? pageSize : totalCount || 1;
  return JSON.stringify({
    totalCount,
    pageSize: size,
    skip,
    totalPages: Math.ceil(totalCount / size) || 0,
    totalAmount: 0,
  });
}

function seedDb() {
  const { countries, cities } = buildCountriesAndCities();
  const taxVat = { id: 'tax-vat', name: 'VAT', percentage: 5 };
  const units = [
    { id: 'unit-pcs', name: 'Piece', parentId: '', code: 'PCS' },
    { id: 'unit-kg', name: 'Kilogram', parentId: '', code: 'KG' },
    { id: 'unit-box', name: 'Box', parentId: 'unit-pcs', code: 'BOX', operator: 1, value: '12' },
  ];
  const categories = [
    { id: 'cat-bev', name: 'Beverages', parentId: '', description: 'Drinks' },
    { id: 'cat-dairy', name: 'Dairy', parentId: '', description: 'Milk & dairy' },
    { id: 'cat-groc', name: 'Grocery', parentId: '', description: 'Grocery staples' },
    { id: 'cat-snack', name: 'Snacks', parentId: '', description: 'Snacks' },
    { id: 'cat-care', name: 'Personal Care', parentId: '', description: 'Personal care' },
  ];
  const brands = [
    { id: 'brand-1', name: 'FreshFarm', imageUrl: '', categoryId: 'cat-dairy', categoryName: 'Dairy' },
    { id: 'brand-2', name: 'AquaPure', imageUrl: '', categoryId: 'cat-bev', categoryName: 'Beverages' },
    { id: 'brand-3', name: 'Crunchy', imageUrl: '', categoryId: 'cat-snack', categoryName: 'Snacks' },
    { id: 'brand-4', name: 'DailyCare', imageUrl: '', categoryId: 'cat-care', categoryName: 'Personal Care' },
    { id: 'brand-5', name: 'HomeMart', imageUrl: '', categoryId: 'cat-groc', categoryName: 'Grocery' },
  ];

  const productDefs = [
    { id: 'p1', name: 'Mineral Water 1.5L', categoryId: 'cat-bev', unitId: 'unit-pcs', barcode: '8901000000011', purchasePrice: 1.2, salesPrice: 2.5, brandId: 'brand-2' },
    { id: 'p2', name: 'Cola Soft Drink 330ml', categoryId: 'cat-bev', unitId: 'unit-pcs', barcode: '8901000000028', purchasePrice: 1.5, salesPrice: 3.0, brandId: 'brand-2' },
    { id: 'p3', name: 'Full Cream Milk 1L', categoryId: 'cat-dairy', unitId: 'unit-pcs', barcode: '8901000000035', purchasePrice: 3.5, salesPrice: 5.5, brandId: 'brand-1' },
    { id: 'p4', name: 'Greek Yogurt 500g', categoryId: 'cat-dairy', unitId: 'unit-pcs', barcode: '8901000000042', purchasePrice: 4.0, salesPrice: 7.0, brandId: 'brand-1' },
    { id: 'p5', name: 'Basmati Rice 5kg', categoryId: 'cat-groc', unitId: 'unit-pcs', barcode: '8901000000059', purchasePrice: 18, salesPrice: 28, brandId: 'brand-5' },
    { id: 'p6', name: 'Sunflower Oil 1L', categoryId: 'cat-groc', unitId: 'unit-pcs', barcode: '8901000000066', purchasePrice: 6, salesPrice: 9.5, brandId: 'brand-5' },
    { id: 'p7', name: 'Potato Chips 150g', categoryId: 'cat-snack', unitId: 'unit-pcs', barcode: '8901000000073', purchasePrice: 2, salesPrice: 4.5, brandId: 'brand-3' },
    { id: 'p8', name: 'Chocolate Cookies', categoryId: 'cat-snack', unitId: 'unit-pcs', barcode: '8901000000080', purchasePrice: 2.5, salesPrice: 5, brandId: 'brand-3' },
    { id: 'p9', name: 'Hand Wash 250ml', categoryId: 'cat-care', unitId: 'unit-pcs', barcode: '8901000000097', purchasePrice: 3, salesPrice: 6.5, brandId: 'brand-4' },
    { id: 'p10', name: 'Toothpaste 100g', categoryId: 'cat-care', unitId: 'unit-pcs', barcode: '8901000000103', purchasePrice: 2.8, salesPrice: 5.5, brandId: 'brand-4' },
    { id: 'p11', name: 'Orange Juice 1L', categoryId: 'cat-bev', unitId: 'unit-pcs', barcode: '8901000000110', purchasePrice: 4, salesPrice: 7.5, brandId: 'brand-2' },
    { id: 'p12', name: 'Cheddar Cheese 200g', categoryId: 'cat-dairy', unitId: 'unit-pcs', barcode: '8901000000127', purchasePrice: 5, salesPrice: 9, brandId: 'brand-1' },
    { id: 'p13', name: 'Sugar 1kg', categoryId: 'cat-groc', unitId: 'unit-pcs', barcode: '8901000000134', purchasePrice: 2.2, salesPrice: 3.75, brandId: 'brand-5' },
    { id: 'p14', name: 'Mixed Nuts 250g', categoryId: 'cat-snack', unitId: 'unit-pcs', barcode: '8901000000141', purchasePrice: 8, salesPrice: 14, brandId: 'brand-3' },
    { id: 'p15', name: 'Shampoo 400ml', categoryId: 'cat-care', unitId: 'unit-pcs', barcode: '8901000000158', purchasePrice: 7, salesPrice: 12, brandId: 'brand-4' },
  ];

  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? '';
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? '';

  const products = productDefs.map((p) => ({
    ...p,
    code: p.barcode,
    skuCode: `SKU-${p.id.toUpperCase()}`,
    skuName: p.name,
    description: p.name,
    mrp: +(p.salesPrice * 1.1).toFixed(2),
    alertQuantity: 10,
    categoryName: catName(p.categoryId),
    unitName: unitName(p.unitId),
    productTaxes: [{ taxId: taxVat.id, productId: p.id }],
    productTaxIds: [taxVat.id],
    hasVariant: false,
  }));

  const productStock = products.flatMap((p) =>
    ['loc-main', 'loc-2'].map((locationId) => ({
      id: `stock-${p.id}-${locationId}`,
      productId: p.id,
      currentStock: 40 + Math.floor(Math.random() * 80),
      pricePerUnit: p.salesPrice,
      productName: p.name,
      unitName: p.unitName,
      averagePurchasePrice: p.purchasePrice,
      averageSalesPrice: p.salesPrice,
      unitId: p.unitId,
      locationId,
      type: 'Stock',
      productTaxes: p.productTaxes,
      taxIds: p.productTaxIds,
    }))
  );

  const customers = [
    {
      id: 'cust-walkin',
      customerName: 'Walk-in Customer',
      contactPerson: 'Walk-in',
      email: 'walkin@demo.com',
      mobileNo: '0500000000',
      phoneNo: '',
      description: 'Default walk-in',
      website: '',
      isWalkIn: true,
      taxNumber: '',
    },
    {
      id: 'cust-1',
      customerName: 'Ahmed Ali',
      contactPerson: 'Ahmed',
      email: 'ahmed@demo.com',
      mobileNo: '0501112233',
      phoneNo: '',
      description: '',
      website: '',
      isWalkIn: false,
      taxNumber: 'TRN1001',
    },
    {
      id: 'cust-2',
      customerName: 'Sara Khan',
      contactPerson: 'Sara',
      email: 'sara@demo.com',
      mobileNo: '0502223344',
      phoneNo: '',
      description: '',
      website: '',
      isWalkIn: false,
      taxNumber: '',
    },
    {
      id: 'cust-3',
      customerName: 'Omar Trading',
      contactPerson: 'Omar',
      email: 'omar@demo.com',
      mobileNo: '0503334455',
      phoneNo: '',
      description: 'Corporate',
      website: '',
      isWalkIn: false,
      taxNumber: 'TRN2002',
    },
  ];

  const suppliers = [
    {
      id: 'sup-1',
      supplierName: 'Gulf Distributors',
      contactPerson: 'Khalid',
      email: 'gulf@demo.com',
      mobileNo: '0504445566',
      phoneNo: '',
      description: '',
      website: '',
      taxNumber: 'TRN3003',
    },
    {
      id: 'sup-2',
      supplierName: 'City Wholesale',
      contactPerson: 'Fatima',
      email: 'city@demo.com',
      mobileNo: '0505556677',
      phoneNo: '',
      description: '',
      website: '',
      taxNumber: 'TRN4004',
    },
  ];

  const now = new Date();
  const fyStart = new Date(now.getFullYear(), 0, 1);
  const fyEnd = new Date(now.getFullYear(), 11, 31);

  const salesOrders = [
    {
      id: 'so-1',
      orderNumber: 'SO-1001',
      soCreatedDate: new Date(now.getTime() - 86400000 * 2).toISOString(),
      isSalesOrderRequest: false,
      salesOrderStatus: 0,
      deliveryDate: new Date(now.getTime() - 86400000 * 2).toISOString(),
      deliveryStatus: 0,
      customerId: 'cust-walkin',
      customerName: 'Walk-in Customer',
      locationId: 'loc-main',
      businessLocation: 'Main Branch',
      totalQuantity: 3,
      totalAmount: 15.75,
      totalTax: 0.75,
      flatDiscount: 0,
      totalDiscount: 0,
      totalPaidAmount: 15.75,
      paymentStatus: 0,
      isPOSScreenOrder: true,
      totalRefundAmount: 0,
      salesOrderItems: [
        {
          id: 'soi-1',
          productId: 'p1',
          productName: 'Mineral Water 1.5L',
          unitPrice: 2.5,
          unitId: 'unit-pcs',
          quantity: 2,
          taxValue: 0.25,
          discount: 0,
          discountPercentage: 0,
          salesOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 0.25 }],
        },
        {
          id: 'soi-2',
          productId: 'p7',
          productName: 'Potato Chips 150g',
          unitPrice: 4.5,
          unitId: 'unit-pcs',
          quantity: 1,
          taxValue: 0.225,
          discount: 0,
          discountPercentage: 0,
          salesOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 0.225 }],
        },
      ],
      salesOrderPayments: [
        {
          id: 'sop-1',
          salesOrderId: 'so-1',
          amount: 15.75,
          paymentMethod: 0,
          referenceNumber: 'CASH',
          createdDate: new Date(now.getTime() - 86400000 * 2).toISOString(),
        },
      ],
    },
    {
      id: 'so-2',
      orderNumber: 'SO-1002',
      soCreatedDate: new Date(now.getTime() - 86400000).toISOString(),
      isSalesOrderRequest: false,
      salesOrderStatus: 0,
      deliveryDate: new Date(now.getTime() - 86400000).toISOString(),
      deliveryStatus: 0,
      customerId: 'cust-1',
      customerName: 'Ahmed Ali',
      locationId: 'loc-main',
      businessLocation: 'Main Branch',
      totalQuantity: 2,
      totalAmount: 35.7,
      totalTax: 1.7,
      flatDiscount: 0,
      totalDiscount: 0,
      totalPaidAmount: 35.7,
      paymentStatus: 0,
      isPOSScreenOrder: true,
      totalRefundAmount: 0,
      salesOrderItems: [
        {
          id: 'soi-3',
          productId: 'p5',
          productName: 'Basmati Rice 5kg',
          unitPrice: 28,
          unitId: 'unit-pcs',
          quantity: 1,
          taxValue: 1.4,
          discount: 0,
          discountPercentage: 0,
          salesOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 1.4 }],
        },
        {
          id: 'soi-4',
          productId: 'p3',
          productName: 'Full Cream Milk 1L',
          unitPrice: 5.5,
          unitId: 'unit-pcs',
          quantity: 1,
          taxValue: 0.275,
          discount: 0,
          discountPercentage: 0,
          salesOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 0.275 }],
        },
      ],
      salesOrderPayments: [],
    },
  ];

  const purchaseOrders = [
    {
      id: 'po-1',
      orderNumber: 'PO-5001',
      poCreatedDate: new Date(now.getTime() - 86400000 * 5).toISOString(),
      isPurchaseOrderRequest: false,
      purchaseOrderStatus: 0,
      deliveryDate: new Date(now.getTime() - 86400000 * 3).toISOString(),
      deliveryStatus: 0,
      supplierId: 'sup-1',
      supplierName: 'Gulf Distributors',
      locationId: 'loc-main',
      totalAmount: 240,
      totalTax: 12,
      totalDiscount: 0,
      flatDiscount: 0,
      totalPaidAmount: 240,
      paymentStatus: 0,
      totalRefundAmount: 0,
      purchaseOrderItems: [
        {
          id: 'poi-1',
          productId: 'p1',
          productName: 'Mineral Water 1.5L',
          unitPrice: 1.2,
          unitId: 'unit-pcs',
          quantity: 100,
          taxValue: 6,
          discount: 0,
          discountPercentage: 0,
          purchaseOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 6 }],
        },
        {
          id: 'poi-2',
          productId: 'p5',
          productName: 'Basmati Rice 5kg',
          unitPrice: 18,
          unitId: 'unit-pcs',
          quantity: 5,
          taxValue: 4.5,
          discount: 0,
          discountPercentage: 0,
          purchaseOrderItemTaxes: [{ taxId: 'tax-vat', taxValue: 4.5 }],
        },
      ],
    },
  ];

  return {
    companyProfile: {
      id: 'company-1',
      title: 'Meem Supermarket',
      taxName: 'VAT',
      taxNumber: '100000000000003',
      address: 'Dubai, UAE',
      logoUrl: 'images/meem-logo.jpg',
      phone: '+971500000000',
      email: 'info@meem-demo.com',
      currencyCode: 'AED',
      defaultTaxId: 'tax-vat',
      licenseKey: 'demo',
      purchaseCode: 'demo',
      languages: [
        { id: 'en', name: 'English', code: 'en', imageUrl: 'images/flags/en.png', isDefault: true },
      ],
      locations: [
        { id: 'loc-main', name: 'Main Branch', address: 'Dubai Marina', mobile: '0500000001', email: 'main@meem-demo.com' },
        { id: 'loc-2', name: 'Branch 2', address: 'Al Quoz', mobile: '0500000002', email: 'b2@meem-demo.com' },
      ],
      financialYears: [
        {
          id: 'fy-current',
          startDate: fyStart.toISOString(),
          endDate: fyEnd.toISOString(),
          isClosed: false,
        },
      ],
    },
    taxes: [taxVat],
    units,
    categories,
    brands,
    products,
    productStock,
    customers,
    suppliers,
    salesOrders,
    purchaseOrders,
    salesOrderPayments: salesOrders.flatMap((s: any) => s.salesOrderPayments || []) as any[],
    purchaseOrderPayments: [] as any[],
    users: [
      {
        id: 'user-admin',
        userName: 'admin@demo.com',
        email: 'admin@demo.com',
        firstName: 'Demo',
        lastName: 'Admin',
        phoneNumber: '0501234567',
        profilePhoto: '',
        isActive: true,
        password: 'Admin@123',
        roleIds: ['role-admin'],
        locations: ['loc-main', 'loc-2'],
        selectedLocation: 'loc-main',
      },
    ] as any[],
    roles: [{ id: 'role-admin', name: 'Admin', isSystemRole: true }] as any[],
    locations: [
      { id: 'loc-main', name: 'Main Branch', address: 'Dubai Marina', mobile: '0500000001', email: 'main@meem-demo.com' },
      { id: 'loc-2', name: 'Branch 2', address: 'Al Quoz', mobile: '0500000002', email: 'b2@meem-demo.com' },
    ] as any[],
    countries: countries as any[],
    cities: cities as any[],
    currencies: [{ id: 'cur-aed', name: 'UAE Dirham', code: 'AED', symbol: 'AED' }] as any[],
    languages: [{ id: 'en', name: 'English', code: 'en', isDefault: true }] as any[],
    expenses: [] as any[],
    expenseCategories: [{ id: 'exp-cat-1', name: 'Utilities' }] as any[],
    inquiries: [] as any[],
    inquiryStatuses: [{ id: 'inq-st-1', name: 'New' }] as any[],
    inquirySources: [{ id: 'inq-src-1', name: 'Walk-in' }] as any[],
    stockTransfers: [] as any[],
    damagedStocks: [] as any[],
    reminders: [] as any[],
    notifications: [] as any[],
    variants: [] as any[],
    emailTemplates: [] as any[],
    emailSmtpSettings: [] as any[],
    emailLogs: [] as any[],
    loginAudits: [] as any[],
    nlogs: [] as any[],
    pageHelpers: [] as any[],
    tableSettings: [] as any[],
    financialYears: [
      {
        id: 'fy-current',
        startDate: fyStart.toISOString(),
        endDate: fyEnd.toISOString(),
        isClosed: false,
      },
    ] as any[],
    ledgerAccounts: [] as any[],
    transactions: [] as any[],
    loans: [] as any[],
    payRolls: [] as any[],
    orderCounter: 1002,
    poCounter: 5001,
  };
}

export type MockDb = ReturnType<typeof seedDb>;

let memoryDb: MockDb | null = null;

export function getDb(): MockDb {
  if (memoryDb) {
    return memoryDb;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memoryDb = JSON.parse(raw);
      return memoryDb!;
    }
  } catch {
    /* ignore */
  }
  memoryDb = seedDb();
  saveDb();
  return memoryDb;
}

export function saveDb(): void {
  if (!memoryDb) {
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
}

export function resetDb(): void {
  memoryDb = seedDb();
  saveDb();
}

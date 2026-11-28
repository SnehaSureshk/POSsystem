/** Build SoftReport / report payloads from mock DB so report screens don't break. */

function paymentLabel(method: number | undefined | null): string {
  switch (Number(method)) {
    case 1:
      return 'Cash';
    case 2:
      return 'Debit Card';
    case 3:
      return 'Credit Card';
    case 4:
      return 'UPI';
    case 5:
      return 'Net Banking';
    case 6:
      return 'Cheque';
    case 7:
      return 'Credit / Pay Later';
    default:
      return 'Other';
  }
}

function inDateRange(dateVal: any, fromDate?: string, toDate?: string): boolean {
  if (!fromDate && !toDate) return true;
  const t = dateVal ? new Date(dateVal).getTime() : NaN;
  if (!Number.isFinite(t)) return true;
  if (fromDate) {
    const from = new Date(fromDate).getTime();
    if (Number.isFinite(from) && t < from) return false;
  }
  if (toDate) {
    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999);
    if (Number.isFinite(to.getTime()) && t > to.getTime()) return false;
  }
  return true;
}

function filterByLocation(items: any[], locationId?: string): any[] {
  if (!locationId) return items;
  return items.filter((x) => !x.locationId || x.locationId === locationId);
}

export function buildSoftReport(
  db: any,
  category: string,
  slug: string,
  fromDate?: string,
  toDate?: string,
  locationId?: string
): any {
  const title = slug
    .split('/')
    .join(' ')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const reportKey = `${category}/${slug}`;

  let sales = filterByLocation(
    (db.salesOrders || []).filter((s: any) =>
      inDateRange(s.soCreatedDate || s.deliveryDate, fromDate, toDate)
    ),
    locationId
  );
  let purchases = filterByLocation(
    (db.purchaseOrders || []).filter((p: any) =>
      inDateRange(p.poCreatedDate || p.deliveryDate, fromDate, toDate)
    ),
    locationId
  );
  let payments = (db.salesOrderPayments || []).filter((p: any) =>
    inDateRange(p.paymentDate || p.createdDate, fromDate, toDate)
  );
  if (locationId) {
    const soIds = new Set(
      (db.salesOrders || [])
        .filter((s: any) => s.locationId === locationId)
        .map((s: any) => s.id)
    );
    payments = payments.filter((p: any) => soIds.has(p.salesOrderId));
  }

  let columns: string[] = [];
  let rows: any[] = [];

  const cat = (category || '').toLowerCase();
  const s = (slug || '').toLowerCase();

  if (
    cat.includes('payment') ||
    cat.includes('cash') ||
    s.includes('payment') ||
    s.includes('cash') ||
    s.includes('card')
  ) {
    columns = ['Date', 'Order Number', 'Customer', 'Payment Method', 'Reference', 'Amount', 'POS'];
    rows = payments.map((p: any) => {
      const so = (db.salesOrders || []).find((o: any) => o.id === p.salesOrderId) || {};
      return {
        Date: p.paymentDate || p.createdDate || '',
        'Order Number': so.orderNumber || '',
        Customer: so.customerName || '',
        'Payment Method': paymentLabel(p.paymentMethod ?? so.paymentMethod),
        Reference: p.referenceNumber || '',
        Amount: p.amount || 0,
        POS: so.isPOSScreenOrder ? 'Yes' : 'No',
      };
    });
  } else if (cat.includes('purchase') || cat.includes('supplier')) {
    columns = ['Date', 'Order Number', 'Supplier', 'Location', 'Total', 'Tax', 'Paid'];
    rows = purchases.map((p: any) => ({
      Date: p.poCreatedDate || p.deliveryDate || '',
      'Order Number': p.orderNumber || '',
      Supplier: p.supplierName || '',
      Location: p.businessLocation || '',
      Total: p.totalAmount || 0,
      Tax: p.totalTax || 0,
      Paid: p.totalPaidAmount || 0,
    }));
  } else if (cat.includes('inventory') || cat.includes('stock') || cat.includes('product')) {
    columns = ['Product', 'Location', 'Stock', 'Unit', 'Avg Sales Price'];
    rows = (db.productStock || []).map((st: any) => ({
      Product:
        st.productName ||
        (db.products || []).find((p: any) => p.id === st.productId)?.name ||
        '',
      Location:
        (db.locations || []).find((l: any) => l.id === st.locationId)?.name ||
        st.locationId ||
        '',
      Stock: st.currentStock ?? 0,
      Unit: st.unitName || '',
      'Avg Sales Price': st.averageSalesPrice ?? st.pricePerUnit ?? 0,
    }));
  } else if (s.includes('cashier') || s.includes('employee') || cat.includes('employee')) {
    columns = ['Cashier', 'Orders', 'Sales Amount', 'Cash', 'Card'];
    const byCashier = new Map<string, any>();
    for (const so of sales) {
      const key = so.createdByName || so.cashierName || 'POS Cashier';
      const row =
        byCashier.get(key) ||
        { Cashier: key, Orders: 0, 'Sales Amount': 0, Cash: 0, Card: 0 };
      row.Orders += 1;
      row['Sales Amount'] += Number(so.totalAmount) || 0;
      const method = Number(so.paymentMethod);
      if (method === 1) row.Cash += Number(so.totalAmount) || 0;
      else if (method === 2 || method === 3) row.Card += Number(so.totalAmount) || 0;
      byCashier.set(key, row);
    }
    rows = [...byCashier.values()];
  } else {
    columns = [
      'Date',
      'Order Number',
      'Customer',
      'Location',
      'Payment Method',
      'Total',
      'Tax',
      'Paid',
      'POS',
    ];
    rows = sales.map((so: any) => ({
      Date: so.soCreatedDate || so.deliveryDate || '',
      'Order Number': so.orderNumber || '',
      Customer: so.customerName || '',
      Location: so.businessLocation || '',
      'Payment Method': paymentLabel(so.paymentMethod),
      Total: so.totalAmount || 0,
      Tax: so.totalTax || 0,
      Paid: so.totalPaidAmount || 0,
      POS: so.isPOSScreenOrder ? 'Yes' : 'No',
    }));
  }

  return {
    title,
    description: `Demo report for ${reportKey}`,
    category,
    reportKey,
    columns,
    rows,
    totalCount: rows.length,
  };
}

export function buildSalesPaymentReportRows(db: any): any[] {
  return (db.salesOrderPayments || []).map((p: any) => {
    const so = (db.salesOrders || []).find((o: any) => o.id === p.salesOrderId) || {};
    return {
      ...p,
      orderNumber: so.orderNumber || '',
      customerName: so.customerName || '',
      salesOrder: so,
      paymentDate: p.paymentDate || p.createdDate,
    };
  });
}

export function buildPurchasePaymentReportRows(db: any): any[] {
  return (db.purchaseOrderPayments || db.purchasePayments || []).map((p: any) => {
    const po = (db.purchaseOrders || []).find((o: any) => o.id === p.purchaseOrderId) || {};
    return {
      ...p,
      orderNumber: po.orderNumber || '',
      supplierName: po.supplierName || '',
      purchaseOrder: po,
      paymentDate: p.paymentDate || p.createdDate,
    };
  });
}

export function buildProfitLossFromSales(db: any): any {
  const orders = db.salesOrders || [];
  const items = orders.flatMap((s: any) => s.salesOrderItems || []);
  return {
    total: orders.reduce((a: number, s: any) => a + (Number(s.totalAmount) || 0), 0),
    totalTax: orders.reduce((a: number, s: any) => a + (Number(s.totalTax) || 0), 0),
    totalDiscount: orders.reduce((a: number, s: any) => a + (Number(s.totalDiscount) || 0), 0),
    paidPayment: orders.reduce((a: number, s: any) => a + (Number(s.totalPaidAmount) || 0), 0),
    totalItem: items.reduce((a: number, i: any) => a + (Number(i.quantity) || 0), 0),
  };
}

export function buildProfitLossFromPurchase(db: any): any {
  const orders = db.purchaseOrders || [];
  const items = orders.flatMap((p: any) => p.purchaseOrderItems || p.items || []);
  return {
    total: orders.reduce((a: number, s: any) => a + (Number(s.totalAmount) || 0), 0),
    totalTax: orders.reduce((a: number, s: any) => a + (Number(s.totalTax) || 0), 0),
    totalDiscount: orders.reduce((a: number, s: any) => a + (Number(s.totalDiscount) || 0), 0),
    paidPayment: orders.reduce((a: number, s: any) => a + (Number(s.totalPaidAmount) || 0), 0),
    totalItem: items.reduce((a: number, i: any) => a + (Number(i.quantity) || 0), 0),
  };
}

import { HttpInterceptorFn, HttpResponse, HttpHeaders } from '@angular/common/http';
import { delay, of } from 'rxjs';
import { environment } from '@environments/environment';
import { createDemoJwt } from './mock-jwt';
import { getDb, saveDb, uid, paginate, paginationHeader } from './mock-db';
import {
  buildSoftReport,
  buildSalesPaymentReportRows,
  buildPurchasePaymentReportRows,
  buildProfitLossFromSales,
  buildProfitLossFromPurchase,
} from './mock-reports';

function ok(body: unknown, extraHeaders?: Record<string, string>) {
  let headers = new HttpHeaders();
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers = headers.set(k, v);
    }
  }
  return of(new HttpResponse({ status: 200, body, headers })).pipe(delay(80));
}

function err(status: number, body: unknown) {
  return of(new HttpResponse({ status, body })).pipe(delay(50));
}

function q(params: URLSearchParams, key: string): string {
  return params.get(key) ?? '';
}

function qNum(params: URLSearchParams, key: string, fallback = 0): number {
  const v = params.get(key);
  const n = v != null && v !== '' ? Number(v) : fallback;
  return Number.isFinite(n) ? n : fallback;
}

function matchPath(path: string, pattern: string): RegExpMatchArray | null {
  const regex = new RegExp(
    `^${pattern.replace(/\//g, '\\/').replace(/:([a-zA-Z]+)/g, '([^/]+)')}$`,
    'i'
  );
  return path.match(regex);
}

function filterBySearch<T extends Record<string, any>>(
  items: T[],
  search: string,
  fields: string[]
): T[] {
  if (!search?.trim()) {
    return items;
  }
  const s = search.trim().toLowerCase();
  return items.filter((item) =>
    fields.some((f) => String(item[f] ?? '').toLowerCase().includes(s))
  );
}

export const MockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!(environment as any).useMockApi) {
    return next(req);
  }
  if (req.url.includes('i18n')) {
    return next(req);
  }

  const rawUrl = req.url.split('?')[0];
  const query = new URLSearchParams(req.url.includes('?') ? req.url.split('?')[1] : '');
  // Also merge Angular HttpParams if present on the request
  req.params.keys().forEach((key) => {
    const vals = req.params.getAll(key);
    if (vals?.length) {
      query.set(key, vals[vals.length - 1]);
    }
  });

  let path = rawUrl.replace(/^https?:\/\/[^/]+/i, '');
  path = path.replace(/^\/+/, '');
  path = path.replace(/^api\//i, '');
  const method = req.method.toUpperCase();
  const db = getDb();
  const body = req.body as any;

  // ---------- Auth ----------
  if (method === 'POST' && /^authentication$/i.test(path)) {
    const email = (body?.userName || body?.email || '').toString().toLowerCase();
    const password = (body?.password || '').toString();
    const user =
      db.users.find((u) => u.email.toLowerCase() === email && u.password === password) ||
      (email && password ? db.users[0] : null);
    if (!user) {
      return err(401, 'Invalid email or password');
    }
    const token = createDemoJwt({
      email: user.email,
      unique_name: user.email,
      nameid: user.id,
      sub: user.id,
      locationIds: (user.locations || ['loc-main']).join(','),
    });
    const authUser = {
      id: user.id,
      email: user.email,
      userName: user.userName,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      profilePhoto: user.profilePhoto || '',
      selectedLocation: user.selectedLocation || 'loc-main',
    };
    return ok({
      isAuthenticated: true,
      bearerToken: token,
      authorisation: { token, type: 'Bearer' },
      user: authUser,
      id: user.id,
      email: user.email,
      userName: user.userName,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      status: 'success',
      tokenTime: new Date().toISOString(),
    });
  }

  // ---------- Company ----------
  if (/^companyprofile$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.companyProfile);
    }
    if (method === 'POST' || method === 'PUT') {
      db.companyProfile = { ...db.companyProfile, ...body };
      saveDb();
      return ok(db.companyProfile);
    }
  }

  // ---------- Products ----------
  if (method === 'GET' && /^product\/dropdowns$/i.test(path)) {
    let items = [...db.products];
    const name = q(query, 'name') || q(query, 'searchQuery');
    const categoryId = q(query, 'categoryId');
    const brandId = q(query, 'brandId');
    const barcode = q(query, 'barcode');
    const id = q(query, 'id');
    if (id) items = items.filter((p) => p.id === id);
    if (categoryId) items = items.filter((p) => p.categoryId === categoryId);
    if (brandId) items = items.filter((p) => p.brandId === brandId);
    if (barcode) items = items.filter((p) => (p.barcode || '').includes(barcode));
    items = filterBySearch(items, name, ['name', 'barcode', 'code', 'skuCode']);
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize));
  }

  if (method === 'GET' && /^product\/price-check$/i.test(path)) {
    const term = (q(query, 'q') || '').trim();
    const currencyCode =
      (db.companyProfile as any)?.currencyCode ||
      db.currencies?.[0]?.code ||
      'AED';
    if (!term) {
      return ok({ found: false, currencyCode, products: [] });
    }
    const normalized = term.toLowerCase();
    let matches = db.products.filter(
      (p) =>
        !p.hasVariant &&
        ((p.barcode || '').toLowerCase() === normalized ||
          (p.code || '').toLowerCase() === normalized ||
          (p.skuCode || '').toLowerCase() === normalized ||
          (p.name || '').toLowerCase().includes(normalized))
    );
    const exact = matches.filter(
      (p) =>
        (p.barcode || '').toLowerCase() === normalized ||
        (p.code || '').toLowerCase() === normalized ||
        (p.skuCode || '').toLowerCase() === normalized
    );
    if (exact.length > 0) {
      matches = exact;
    }
    const products = matches.slice(0, 25).map((p: any) => {
      const salesPrice = Number(p.salesPrice) || 0;
      const mrp = p.mrp != null ? Number(p.mrp) : null;
      const hasDiscount = mrp != null && mrp > salesPrice && salesPrice >= 0;
      const discountAmount = hasDiscount ? +(mrp! - salesPrice).toFixed(2) : 0;
      const discountPercent =
        hasDiscount && mrp! > 0 ? +((discountAmount / mrp!) * 100).toFixed(2) : 0;
      return {
        name: p.name,
        barcode: p.barcode,
        salesPrice,
        mrp,
        discountAmount,
        discountPercent,
        hasDiscount,
        unitName: p.unitName || '',
        productUrl: p.productUrl || null,
      };
    });
    return ok({
      found: products.length > 0,
      currencyCode,
      products,
    });
  }

  if (method === 'GET' && /^product\/weigh-check$/i.test(path)) {
    const term = (q(query, 'q') || '').trim();
    const currencyCode =
      (db.companyProfile as any)?.currencyCode ||
      db.currencies?.[0]?.code ||
      'AED';
    if (!term) {
      return ok({ found: false, currencyCode, product: null });
    }
    const normalized = term.toLowerCase();
    const product: any = db.products.find(
      (p) =>
        (p.barcode || '').toLowerCase() === normalized ||
        (p.code || '').toLowerCase() === normalized ||
        (p.skuCode || '').toLowerCase() === normalized ||
        (p.name || '').toLowerCase().includes(normalized)
    );
    if (!product) {
      return ok({ found: false, currencyCode, product: null });
    }
    return ok({
      found: true,
      currencyCode,
      product: {
        name: product.name,
        barcode: product.barcode,
        salesPrice: Number(product.salesPrice) || 0,
        unitName: product.unitName || '',
        productUrl: product.productUrl || null,
      },
    });
  }

  {
    const m = matchPath(path, 'product/:id');
    if (m && method === 'GET' && !/dropdowns|price-check|weigh-check/i.test(path)) {
      const product = db.products.find((p) => p.id === m[1]);
      return product ? ok(product) : err(404, 'Product not found');
    }
    if (m && method === 'PUT') {
      const idx = db.products.findIndex((p) => p.id === m[1]);
      if (idx < 0) return err(404, 'Product not found');
      db.products[idx] = { ...db.products[idx], ...body, id: m[1] };
      saveDb();
      return ok(db.products[idx]);
    }
    if (m && method === 'DELETE') {
      db.products = db.products.filter((p) => p.id !== m[1]);
      db.productStock = db.productStock.filter((s) => s.productId !== m[1]);
      saveDb();
      return ok(null);
    }
  }

  if (/^product$/i.test(path)) {
    if (method === 'GET') {
      let items = [...db.products];
      const name = q(query, 'name') || q(query, 'searchQuery');
      const categoryId = q(query, 'categoryId');
      const brandId = q(query, 'brandId');
      const barcode = q(query, 'barcode');
      const id = q(query, 'id');
      if (id) items = items.filter((p) => p.id === id);
      if (categoryId) items = items.filter((p) => p.categoryId === categoryId);
      if (brandId) items = items.filter((p) => p.brandId === brandId);
      if (barcode) items = items.filter((p) => (p.barcode || '').includes(barcode));
      items = filterBySearch(items, name, ['name', 'barcode', 'code', 'skuCode']);
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      const page = paginate(items, skip, pageSize);
      return ok(page, { 'X-Pagination': paginationHeader(items.length, pageSize, skip) });
    }
    if (method === 'POST') {
      const product = {
        ...body,
        id: uid('p'),
        categoryName: db.categories.find((c) => c.id === body.categoryId)?.name || '',
        unitName: db.units.find((u) => u.id === body.unitId)?.name || '',
      };
      db.products.unshift(product);
      for (const loc of db.locations) {
        db.productStock.push({
          id: uid('stock'),
          productId: product.id,
          currentStock: 0,
          pricePerUnit: product.salesPrice || 0,
          productName: product.name,
          unitName: product.unitName,
          averagePurchasePrice: product.purchasePrice || 0,
          averageSalesPrice: product.salesPrice || 0,
          unitId: product.unitId,
          locationId: loc.id,
          type: 'Stock',
          productTaxes: product.productTaxes || [],
          taxIds: product.productTaxIds || [],
        });
      }
      saveDb();
      return ok(product);
    }
  }

  if (/^productstock\/check$/i.test(path)) {
    if (method === 'POST') {
      const locationId = body?.locationId;
      const productIds: any[] = Array.isArray(body?.productIds) ? body.productIds : [];
      const result = productIds.map((pu) => {
        const productId = pu?.productId || pu;
        const product = db.products.find((p) => p.id === productId);
        const stock = db.productStock.find(
          (s) => s.productId === productId && (!locationId || s.locationId === locationId)
        );
        return {
          productId,
          id: productId,
          name: product?.name || stock?.productName || '',
          stock: stock?.currentStock ?? 999,
          currentStock: stock?.currentStock ?? 999,
          unitName: product?.unitName || stock?.unitName || '',
          unitId: pu?.unitId || product?.unitId,
        };
      });
      return ok(result);
    }
    if (method === 'GET') {
      const productId = q(query, 'productId') || body?.productId;
      const locationId = q(query, 'locationId') || body?.locationId;
      const stock = db.productStock.find(
        (s) => s.productId === productId && (!locationId || s.locationId === locationId)
      );
      return ok({
        id: stock?.id,
        productId,
        stock: stock?.currentStock ?? 0,
        currentStock: stock?.currentStock ?? 0,
      });
    }
  }

  // ---------- Categories ----------
  if (method === 'GET' && /^productcategories$/i.test(path)) {
    return ok(db.categories);
  }
  {
    const m = matchPath(path, 'ProductCategories/:id/subcategories');
    if (m && method === 'GET') {
      return ok(db.categories.filter((c) => c.parentId === m[1]));
    }
  }
  if (/^productcategory\/?/i.test(path)) {
    const m = matchPath(path, 'ProductCategory/:id') || matchPath(path, 'productcategory/:id');
    if (m && method === 'GET') return ok(db.categories.find((c) => c.id === m[1]) || null);
    if (m && method === 'PUT') {
      const idx = db.categories.findIndex((c) => c.id === m[1]);
      if (idx >= 0) {
        db.categories[idx] = { ...db.categories[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.categories[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.categories = db.categories.filter((c) => c.id !== m[1]);
      saveDb();
      return ok(null);
    }
    if (/^productcategory$/i.test(path) && method === 'POST') {
      const cat = { ...body, id: uid('cat'), parentId: body.parentId || '' };
      db.categories.push(cat);
      saveDb();
      return ok(cat);
    }
  }

  // ---------- Brands ----------
  if (method === 'GET' && /^brands$/i.test(path)) {
    return ok(db.brands);
  }
  if (/^brand\/?/i.test(path)) {
    const m = matchPath(path, 'Brand/:id') || matchPath(path, 'brand/:id');
    if (m && method === 'GET') return ok(db.brands.find((b) => b.id === m[1]) || null);
    if (m && method === 'PUT') {
      const idx = db.brands.findIndex((b) => b.id === m[1]);
      if (idx >= 0) {
        db.brands[idx] = { ...db.brands[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.brands[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.brands = db.brands.filter((b) => b.id !== m[1]);
      saveDb();
      return ok(null);
    }
    if (/^brand$/i.test(path) && method === 'POST') {
      const brand = { ...body, id: uid('brand') };
      db.brands.push(brand);
      saveDb();
      return ok(brand);
    }
  }

  // ---------- Tax / Units ----------
  if (/^tax$/i.test(path)) {
    if (method === 'GET') return ok(db.taxes);
    if (method === 'POST') {
      const tax = { ...body, id: uid('tax') };
      db.taxes.push(tax);
      saveDb();
      return ok(tax);
    }
  }
  {
    const m = matchPath(path, 'Tax/:id') || matchPath(path, 'tax/:id');
    if (m && method === 'PUT') {
      const idx = db.taxes.findIndex((t) => t.id === m[1]);
      if (idx >= 0) {
        db.taxes[idx] = { ...db.taxes[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.taxes[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.taxes = db.taxes.filter((t) => t.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }

  if (method === 'GET' && /^unitconversations$/i.test(path)) {
    return ok(db.units);
  }
  if (/^unitconversation\/?/i.test(path)) {
    const m = matchPath(path, 'UnitConversation/:id') || matchPath(path, 'unitconversation/:id');
    if (m && method === 'GET') return ok(db.units.find((u) => u.id === m[1]) || null);
    if (m && method === 'PUT') {
      const idx = db.units.findIndex((u) => u.id === m[1]);
      if (idx >= 0) {
        db.units[idx] = { ...db.units[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.units[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.units = db.units.filter((u) => u.id !== m[1]);
      saveDb();
      return ok(null);
    }
    if (/^unitconversation$/i.test(path) && method === 'POST') {
      const unit = { ...body, id: uid('unit'), parentId: body.parentId || '' };
      db.units.push(unit);
      saveDb();
      return ok(unit);
    }
  }

  // ---------- Customers ----------
  if (method === 'GET' && /^customersearch$/i.test(path)) {
    let items = [...db.customers];
    const search = q(query, 'searchQuery');
    const id = q(query, 'id');
    if (id) items = items.filter((c) => c.id === id);
    items = filterBySearch(items, search, ['customerName', 'mobileNo', 'email', 'contactPerson']);
    return ok(paginate(items, 0, qNum(query, 'pageSize', 10)));
  }

  if (method === 'GET' && /^customer\/getcustomerpayment$/i.test(path)) {
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    const payments = db.customers.map((c) => ({
      id: c.id,
      customerName: c.customerName,
      totalAmount: 0,
      totalPaidAmount: 0,
      totalPendingAmount: 0,
    }));
    return ok(paginate(payments, skip, pageSize), {
      'X-Pagination': paginationHeader(payments.length, pageSize, skip),
    });
  }

  {
    const m = matchPath(path, 'customer/:id');
    if (m && method === 'GET' && m[1].toLowerCase() !== 'getcustomerpayment') {
      return ok(db.customers.find((c) => c.id === m[1]) || null);
    }
    if (m && method === 'PUT') {
      const idx = db.customers.findIndex((c) => c.id === m[1]);
      if (idx >= 0) {
        db.customers[idx] = { ...db.customers[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.customers[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.customers = db.customers.filter((c) => c.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }

  if (/^customer$/i.test(path)) {
    if (method === 'GET') {
      let items = [...db.customers];
      const search = q(query, 'searchQuery') || q(query, 'customerName');
      items = filterBySearch(items, search, ['customerName', 'mobileNo', 'email', 'contactPerson']);
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(items, skip, pageSize), {
        'X-Pagination': paginationHeader(items.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      const customer = { ...body, id: uid('cust'), isWalkIn: !!body.isWalkIn };
      db.customers.unshift(customer);
      saveDb();
      return ok(customer);
    }
  }

  // ---------- Suppliers ----------
  if (method === 'GET' && /^suppliersearch$/i.test(path)) {
    let items = [...db.suppliers];
    items = filterBySearch(items, q(query, 'searchQuery'), ['supplierName', 'email', 'mobileNo']);
    return ok(paginate(items, 0, 10));
  }
  if (method === 'GET' && /^supplier\/getsupplierpayment$/i.test(path)) {
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    const payments = db.suppliers.map((s) => ({
      id: s.id,
      supplierName: s.supplierName,
      totalAmount: 0,
      totalPaidAmount: 0,
      totalPendingAmount: 0,
    }));
    return ok(paginate(payments, skip, pageSize), {
      'X-Pagination': paginationHeader(payments.length, pageSize, skip),
    });
  }
  {
    const m = matchPath(path, 'supplier/:id');
    if (m && method === 'GET' && m[1].toLowerCase() !== 'getsupplierpayment') {
      return ok(db.suppliers.find((s) => s.id === m[1]) || null);
    }
    if (m && method === 'PUT') {
      const idx = db.suppliers.findIndex((s) => s.id === m[1]);
      if (idx >= 0) {
        db.suppliers[idx] = { ...db.suppliers[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.suppliers[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.suppliers = db.suppliers.filter((s) => s.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }
  if (/^supplier$/i.test(path)) {
    if (method === 'GET') {
      let items = [...db.suppliers];
      items = filterBySearch(items, q(query, 'searchQuery') || q(query, 'supplierName'), [
        'supplierName',
        'email',
        'mobileNo',
      ]);
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(items, skip, pageSize), {
        'X-Pagination': paginationHeader(items.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      const supplier = { ...body, id: uid('sup') };
      db.suppliers.unshift(supplier);
      saveDb();
      return ok(supplier);
    }
  }

  // ---------- Sales Orders ----------
  if (method === 'GET' && /^salesorder\/newordernumber\//i.test(path)) {
    db.orderCounter += 1;
    saveDb();
    return ok({ orderNumber: `SO-${db.orderCounter}` });
  }
  if (method === 'GET' && /^salesorder-request\/newordernumber$/i.test(path)) {
    db.orderCounter += 1;
    saveDb();
    return ok({ orderNumber: `SOR-${db.orderCounter}` });
  }
  if (method === 'GET' && /^salesorder\/returns$/i.test(path)) {
    return ok(db.salesOrders.filter((s) => s.salesOrderStatus === 1));
  }
  if (method === 'GET' && /^salesorder\/recentshipment$/i.test(path)) {
    return ok(
      db.salesOrders.slice(0, 5).map((s) => ({
        salesOrderId: s.id,
        orderNumber: s.orderNumber,
        customerName: s.customerName,
        expectedShipmentDate: s.deliveryDate,
        quantity: s.totalQuantity,
      }))
    );
  }
  if (method === 'GET' && /^salesorder\/total$/i.test(path)) {
    return ok({
      totalAmount: db.salesOrders.reduce((a, s) => a + (s.totalAmount || 0), 0),
      totalTax: db.salesOrders.reduce((a, s) => a + (s.totalTax || 0), 0),
      totalDiscount: 0,
      totalPaidAmount: db.salesOrders.reduce((a, s) => a + (s.totalPaidAmount || 0), 0),
    });
  }
  if (method === 'GET' && /^salesorder\/items\/profitloss$/i.test(path)) {
    return ok(buildProfitLossFromSales(db));
  }
  if (method === 'GET' && /^salesorder\/items/i.test(path)) {
    const items = db.salesOrders.flatMap((s) =>
      (s.salesOrderItems || []).map((i: any) => ({
        ...i,
        salesOrderNumber: s.orderNumber,
        customerName: s.customerName,
        soCreatedDate: s.soCreatedDate,
      }))
    );
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize), {
      'X-Pagination': paginationHeader(items.length, pageSize, skip),
    });
  }
  {
    const m = matchPath(path, 'salesOrder/:id/markasdelivered');
    if (m && (method === 'PUT' || method === 'POST')) {
      const so = db.salesOrders.find((s) => s.id === m[1]);
      if (so) {
        so.deliveryStatus = 0;
        saveDb();
      }
      return ok(so || {});
    }
  }
  {
    const m = matchPath(path, 'salesOrder/:id/return');
    if (m && (method === 'PUT' || method === 'POST')) {
      const so = { ...body, id: uid('so'), salesOrderStatus: 1, orderNumber: `SR-${++db.orderCounter}` };
      db.salesOrders.unshift(so);
      saveDb();
      return ok(so);
    }
  }
  {
    const m = matchPath(path, 'salesOrder/:id');
    if (m && method === 'GET' && !/returns|items|total|newordernumber|recentshipment/i.test(path)) {
      const so = db.salesOrders.find((s) => s.id === m[1]);
      if (!so) return ok(null);
      // Hydrate product names for invoice/bill printing.
      const hydrated = {
        ...so,
        salesOrderItems: (so.salesOrderItems || []).map((item: any) => {
          const product = db.products.find((p) => p.id === item.productId);
          return {
            ...item,
            status: item.status ?? 0,
            productName: item.productName || product?.name || '',
            unitName: item.unitName || product?.unitName || '',
            product: item.product || (product
              ? { id: product.id, name: product.name, barcode: product.barcode }
              : undefined),
          };
        }),
      };
      return ok(hydrated);
    }
    if (m && method === 'PUT') {
      const idx = db.salesOrders.findIndex((s) => s.id === m[1]);
      if (idx >= 0) {
        db.salesOrders[idx] = { ...db.salesOrders[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.salesOrders[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.salesOrders = db.salesOrders.filter((s) => s.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }
  if (/^salesorder$/i.test(path)) {
    if (method === 'GET') {
      let items = [...db.salesOrders];
      const customerId = q(query, 'customerId');
      const locationId = q(query, 'locationId');
      const orderNumber = q(query, 'orderNumber') || q(query, 'searchQuery');
      const isReq = q(query, 'isSalesOrderRequest');
      if (customerId) items = items.filter((s) => s.customerId === customerId);
      if (locationId) items = items.filter((s) => s.locationId === locationId);
      if (isReq === 'true') items = items.filter((s) => s.isSalesOrderRequest);
      if (isReq === 'false') items = items.filter((s) => !s.isSalesOrderRequest);
      if (orderNumber) {
        items = filterBySearch(items, orderNumber, ['orderNumber', 'customerName']);
      }
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(items, skip, pageSize), {
        'X-Pagination': paginationHeader(items.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      if (!body.orderNumber) {
        db.orderCounter += 1;
        body.orderNumber = `SO-${db.orderCounter}`;
      }
      const so = {
        ...body,
        id: uid('so'),
        soCreatedDate: body.soCreatedDate || new Date().toISOString(),
        customerName:
          body.customerName ||
          db.customers.find((c) => c.id === body.customerId)?.customerName ||
          '',
        businessLocation:
          body.businessLocation ||
          db.locations.find((l) => l.id === body.locationId)?.name ||
          '',
        totalRefundAmount: body.totalRefundAmount || 0,
        totalQuantity:
          body.totalQuantity ??
          (body.salesOrderItems || []).reduce(
            (sum: number, item: any) => sum + (Number(item.quantity) || 0),
            0
          ),
      };
      // Enrich item names for list/detail views (same data POS already has on product).
      so.salesOrderItems = (so.salesOrderItems || []).map((item: any) => {
        const product = db.products.find((p) => p.id === item.productId);
        return {
          ...item,
          id: item.id || uid('soi'),
          status: item.status ?? 0,
          productName: item.productName || product?.name || '',
          unitName: item.unitName || product?.unitName || '',
          product: item.product || (product
            ? { id: product.id, name: product.name, barcode: product.barcode }
            : undefined),
        };
      });
      // reduce stock for POS/sales
      for (const item of so.salesOrderItems || []) {
        const stock = db.productStock.find(
          (s) => s.productId === item.productId && s.locationId === so.locationId
        );
        if (stock) {
          stock.currentStock = Math.max(0, stock.currentStock - (item.quantity || 0));
        }
      }
      // Match fullstack: POS screen orders auto-record payment (cash/card).
      if (so.isPOSScreenOrder && so.paymentMethod != null && Number(so.paymentMethod) !== 7) {
        const pay = {
          id: uid('sop'),
          salesOrderId: so.id,
          amount: Number(so.totalAmount) || 0,
          paymentMethod: so.paymentMethod,
          referenceNumber: so.referenceNumber || '',
          paymentDate: new Date().toISOString(),
          createdDate: new Date().toISOString(),
          note: so.note || '',
        };
        so.salesOrderPayments = [pay];
        so.totalPaidAmount = pay.amount;
        so.paymentStatus = 0; // Paid
        db.salesOrderPayments.push(pay);
      } else if (so.salesOrderPayments?.length) {
        for (const pay of so.salesOrderPayments) {
          pay.id = pay.id || uid('sop');
          pay.salesOrderId = so.id;
          db.salesOrderPayments.push(pay);
        }
        so.totalPaidAmount =
          so.totalPaidAmount ??
          so.salesOrderPayments.reduce(
            (sum: number, p: any) => sum + (Number(p.amount) || 0),
            0
          );
      } else {
        so.totalPaidAmount = so.totalPaidAmount ?? 0;
        so.paymentStatus = so.paymentStatus ?? 1; // Pending
      }
      db.salesOrders.unshift(so);
      saveDb();
      return ok(so);
    }
  }

  if (method === 'GET' && /^salesorderpayment\/report$/i.test(path)) {
    let items = buildSalesPaymentReportRows(db);
    const orderNumber = q(query, 'orderNumber') || q(query, 'searchQuery');
    const customerName = q(query, 'customerName');
    const locationId = q(query, 'locationId');
    if (orderNumber) items = filterBySearch(items, orderNumber, ['orderNumber', 'referenceNumber']);
    if (customerName) items = filterBySearch(items, customerName, ['customerName']);
    if (locationId) {
      items = items.filter((p) => (p.salesOrder as any)?.locationId === locationId);
    }
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize), {
      'X-Pagination': paginationHeader(items.length, pageSize, skip),
    });
  }
  if (/^salesorderpayment$/i.test(path)) {
    if (method === 'GET') {
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(db.salesOrderPayments, skip, pageSize), {
        'X-Pagination': paginationHeader(db.salesOrderPayments.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      const pay = { ...body, id: uid('sop') };
      db.salesOrderPayments.push(pay);
      const so = db.salesOrders.find((s) => s.id === pay.salesOrderId);
      if (so) {
        so.totalPaidAmount = (so.totalPaidAmount || 0) + (pay.amount || 0);
        so.paymentStatus = so.totalPaidAmount >= so.totalAmount ? 0 : 2;
      }
      saveDb();
      return ok(pay);
    }
  }
  {
    const m = matchPath(path, 'SalesOrderPayment/:id');
    if (m && method === 'DELETE') {
      db.salesOrderPayments = db.salesOrderPayments.filter((p) => p.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }

  // ---------- Purchase Orders ----------
  if (method === 'GET' && /^purchaseorder\/newordernumber\//i.test(path)) {
    db.poCounter += 1;
    saveDb();
    return ok({ orderNumber: `PO-${db.poCounter}` });
  }
  if (method === 'GET' && /^purchaseorder\/recentdelivery$/i.test(path)) {
    return ok(
      db.purchaseOrders.slice(0, 5).map((p) => ({
        purchaseOrderId: p.id,
        orderNumber: p.orderNumber,
        supplierName: p.supplierName,
        expectedDeliveryDate: p.deliveryDate,
        quantity: 0,
      }))
    );
  }
  if (method === 'GET' && /^purchaseorder\/total$/i.test(path)) {
    return ok({
      totalAmount: db.purchaseOrders.reduce((a, p) => a + (p.totalAmount || 0), 0),
      totalTax: db.purchaseOrders.reduce((a, p) => a + (p.totalTax || 0), 0),
      totalDiscount: 0,
      totalPaidAmount: db.purchaseOrders.reduce((a, p) => a + (p.totalPaidAmount || 0), 0),
    });
  }
  if (method === 'GET' && /^purchaseorder\/items/i.test(path)) {
    const items = db.purchaseOrders.flatMap((p) => p.purchaseOrderItems || []);
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize), {
      'X-Pagination': paginationHeader(items.length, pageSize, skip),
    });
  }
  {
    const m = matchPath(path, 'purchaseOrder/:id') || matchPath(path, 'PurchaseOrder/:id');
    if (m && method === 'GET') {
      return ok(db.purchaseOrders.find((p) => p.id === m[1]) || null);
    }
    if (m && method === 'PUT') {
      const idx = db.purchaseOrders.findIndex((p) => p.id === m[1]);
      if (idx >= 0) {
        db.purchaseOrders[idx] = { ...db.purchaseOrders[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.purchaseOrders[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.purchaseOrders = db.purchaseOrders.filter((p) => p.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }
  if (/^purchaseorder$/i.test(path)) {
    if (method === 'GET') {
      let items = [...db.purchaseOrders];
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      const search = q(query, 'searchQuery') || q(query, 'orderNumber');
      if (search) items = filterBySearch(items, search, ['orderNumber', 'supplierName']);
      return ok(paginate(items, skip, pageSize), {
        'X-Pagination': paginationHeader(items.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      if (!body.orderNumber) {
        db.poCounter += 1;
        body.orderNumber = `PO-${db.poCounter}`;
      }
      const po = {
        ...body,
        id: uid('po'),
        poCreatedDate: body.poCreatedDate || new Date().toISOString(),
        supplierName:
          body.supplierName ||
          db.suppliers.find((s) => s.id === body.supplierId)?.supplierName ||
          '',
        totalRefundAmount: body.totalRefundAmount || 0,
      };
      db.purchaseOrders.unshift(po);
      saveDb();
      return ok(po);
    }
  }
  if (method === 'GET' && /^purchaseorderpayment\/report$/i.test(path)) {
    let items = buildPurchasePaymentReportRows(db);
    const orderNumber = q(query, 'orderNumber') || q(query, 'searchQuery');
    const supplierName = q(query, 'supplierName');
    if (orderNumber) items = filterBySearch(items, orderNumber, ['orderNumber', 'referenceNumber']);
    if (supplierName) items = filterBySearch(items, supplierName, ['supplierName']);
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize), {
      'X-Pagination': paginationHeader(items.length, pageSize, skip),
    });
  }
  if (/^purchaseorderpayment$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.purchaseOrderPayments, {
        'X-Pagination': paginationHeader(db.purchaseOrderPayments.length),
      });
    }
    if (method === 'POST') {
      const pay = { ...body, id: uid('pop') };
      db.purchaseOrderPayments.push(pay);
      saveDb();
      return ok(pay);
    }
  }
  if (method === 'GET' && /^purchaseorder\/items\/profitloss$/i.test(path)) {
    return ok(buildProfitLossFromPurchase(db));
  }

  // ---------- Inventory / Stock ----------
  if (method === 'GET' && /^productstock\/stock-alert$/i.test(path)) {
    const alerts = db.productStock
      .filter((s) => {
        const product = db.products.find((p) => p.id === s.productId);
        return product && s.currentStock <= (product.alertQuantity || 10);
      })
      .map((s) => ({
        ...s,
        name: s.productName,
        alertQuantity: db.products.find((p) => p.id === s.productId)?.alertQuantity || 10,
      }));
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(alerts, skip, pageSize), {
      'X-Pagination': paginationHeader(alerts.length, pageSize, skip),
    });
  }
  if (method === 'GET' && /^productstock\/history$/i.test(path)) {
    return ok([], { 'X-Pagination': paginationHeader(0) });
  }
  if (method === 'GET' && /^productstock\/count$/i.test(path)) {
    return ok({ count: db.productStock.length });
  }
  if (/^productstock$/i.test(path) && method === 'GET') {
    let items = [...db.productStock];
    const locationId = q(query, 'locationId');
    const productId = q(query, 'productId');
    const search = q(query, 'searchQuery') || q(query, 'productName');
    if (locationId) items = items.filter((s) => s.locationId === locationId);
    if (productId) items = items.filter((s) => s.productId === productId);
    if (search) items = filterBySearch(items, search, ['productName']);
    const skip = qNum(query, 'skip');
    const pageSize = qNum(query, 'pageSize', 30);
    return ok(paginate(items, skip, pageSize), {
      'X-Pagination': paginationHeader(items.length, pageSize, skip),
    });
  }
  if (/^productstock$/i.test(path) && method === 'POST') {
    const stock = { ...body, id: uid('stock') };
    db.productStock.push(stock);
    saveDb();
    return ok(stock);
  }

  // ---------- Dashboard ----------
  if (method === 'GET' && /^dashboard\/statistics$/i.test(path)) {
    return ok({
      totalPurchase: db.purchaseOrders.reduce((a, p) => a + (p.totalAmount || 0), 0),
      totalSales: db.salesOrders.reduce((a, s) => a + (s.totalAmount || 0), 0),
      totalSalesReturn: 0,
      totalPurchaseReturn: 0,
    });
  }
  if (method === 'GET' && /^dashboard\/bestsellingproduct$/i.test(path)) {
    return ok(
      db.products.slice(0, 5).map((p, i) => ({
        productId: p.id,
        name: p.name,
        count: 20 - i * 3,
        totalSalesPrice: (20 - i * 3) * (p.salesPrice || 0),
      }))
    );
  }
  if (method === 'GET' && /^dashboard\/reminders\//i.test(path)) {
    return ok([]);
  }
  if (method === 'GET' && /^dashboard\//i.test(path)) {
    return ok([]);
  }

  // ---------- Locations / geo / settings ----------
  if (/^location$/i.test(path)) {
    if (method === 'GET') return ok(db.locations);
    if (method === 'POST') {
      const loc = { ...body, id: uid('loc') };
      db.locations.push(loc);
      db.companyProfile.locations = [...db.locations];
      saveDb();
      return ok(loc);
    }
  }
  {
    const m = matchPath(path, 'location/:id');
    if (m && method === 'PUT') {
      const idx = db.locations.findIndex((l) => l.id === m[1]);
      if (idx >= 0) {
        db.locations[idx] = { ...db.locations[idx], ...body, id: m[1] };
        db.companyProfile.locations = [...db.locations];
        saveDb();
        return ok(db.locations[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.locations = db.locations.filter((l) => l.id !== m[1]);
      db.companyProfile.locations = [...db.locations];
      saveDb();
      return ok(null);
    }
  }

  if (method === 'GET' && /^countries$/i.test(path)) return ok(db.countries);
  if (/^country$/i.test(path)) {
    if (method === 'GET') return ok(db.countries);
    if (method === 'POST') {
      const c = { ...body, id: uid('country') };
      db.countries.push(c);
      saveDb();
      return ok(c);
    }
  }
  if (method === 'GET' && /^city\/country$/i.test(path)) {
    const countryName = q(query, 'countryName');
    const cityName = q(query, 'cityName');
    const country = db.countries.find(
      (c) => String((c as any).countryName || '').toLowerCase() === countryName.toLowerCase()
    );
    if (!country) {
      return ok([]);
    }
    let cities = db.cities.filter((c) => (c as any).countryId === (country as any).id);
    if (cityName) {
      const needle = cityName.toLowerCase();
      cities = cities.filter((c) =>
        String((c as any).cityName || '').toLowerCase().includes(needle)
      );
    }
    return ok(cities);
  }
  if (/^city$/i.test(path)) {
    if (method === 'GET') {
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(db.cities, skip, pageSize), {
        'X-Pagination': paginationHeader(db.cities.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      const c = { ...body, id: uid('city') };
      db.cities.push(c);
      saveDb();
      return ok(c);
    }
  }
  if (method === 'GET' && /^currency$/i.test(path)) return ok(db.currencies);
  if (/^language$/i.test(path)) {
    if (method === 'GET') return ok(db.languages);
    if (method === 'POST') {
      const l = { ...body, id: uid('lang') };
      db.languages.push(l);
      saveDb();
      return ok(l);
    }
  }
  if (method === 'GET' && /^language\/default$/i.test(path)) {
    return ok(db.languages.find((l) => (l as any).isDefault) || db.languages[0]);
  }

  // ---------- Users / Roles ----------
  if (method === 'GET' && /^user\/getusers$/i.test(path)) return ok(db.users.map(({ password, ...u }) => u));
  if (method === 'GET' && /^user\/getallusers$/i.test(path)) return ok(db.users.map(({ password, ...u }) => u));
  if (method === 'GET' && /^user\/getrecentlyregisteredusers$/i.test(path)) return ok(db.users.slice(0, 5));
  {
    const m = matchPath(path, 'user/:id');
    if (m && method === 'GET' && !/getusers|getAllUsers|profile|resetpassword|changepassword/i.test(path)) {
      const user = db.users.find((u) => u.id === m[1]);
      if (!user) return err(404, 'User not found');
      const { password, ...rest } = user;
      return ok(rest);
    }
    if (m && method === 'PUT') {
      const idx = db.users.findIndex((u) => u.id === m[1]);
      if (idx >= 0) {
        db.users[idx] = { ...db.users[idx], ...body, id: m[1] };
        saveDb();
        const { password, ...rest } = db.users[idx];
        return ok(rest);
      }
    }
    if (m && method === 'DELETE') {
      db.users = db.users.filter((u) => u.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }
  if (/^user$/i.test(path)) {
    if (method === 'GET') {
      const users = db.users.map(({ password, ...u }) => u);
      const skip = qNum(query, 'skip');
      const pageSize = qNum(query, 'pageSize', 30);
      return ok(paginate(users, skip, pageSize), {
        'X-Pagination': paginationHeader(users.length, pageSize, skip),
      });
    }
    if (method === 'POST') {
      const user = { ...body, id: uid('user') };
      db.users.push(user);
      saveDb();
      const { password, ...rest } = user;
      return ok(rest);
    }
  }
  if (method === 'GET' && /^userclaim\//i.test(path)) return ok([]);
  if (/^role$/i.test(path)) {
    if (method === 'GET') return ok(db.roles);
    if (method === 'POST') {
      const role = { ...body, id: uid('role') };
      db.roles.push(role);
      saveDb();
      return ok(role);
    }
  }
  {
    const m = matchPath(path, 'role/:id');
    if (m && method === 'GET') return ok(db.roles.find((r) => r.id === m[1]) || null);
    if (m && method === 'PUT') {
      const idx = db.roles.findIndex((r) => r.id === m[1]);
      if (idx >= 0) {
        db.roles[idx] = { ...db.roles[idx], ...body, id: m[1] };
        saveDb();
        return ok(db.roles[idx]);
      }
    }
    if (m && method === 'DELETE') {
      db.roles = db.roles.filter((r) => r.id !== m[1]);
      saveDb();
      return ok(null);
    }
  }
  if (method === 'GET' && /^roleusers\//i.test(path)) return ok([]);

  // ---------- Notifications ----------
  if (method === 'GET' && /^notification\/count$/i.test(path)) return ok(0);
  if (method === 'GET' && /^notification\/top10$/i.test(path)) return ok([]);
  if (method === 'GET' && /^notification\/all$/i.test(path)) return ok([]);
  if (method === 'POST' && /^notification\/mark/i.test(path)) return ok(true);
  if (/^notification/i.test(path)) return ok([]);

  // ---------- Expense / Inquiry / Stock transfer / Damaged ----------
  if (/^expensecategories$/i.test(path) && method === 'GET') return ok(db.expenseCategories);
  if (/^expensecategory$/i.test(path) && method === 'POST') {
    const c = { ...body, id: uid('expcat') };
    db.expenseCategories.push(c);
    saveDb();
    return ok(c);
  }
  if (/^expense$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.expenses, { 'X-Pagination': paginationHeader(db.expenses.length) });
    }
    if (method === 'POST') {
      const e = { ...body, id: uid('exp') };
      db.expenses.push(e);
      saveDb();
      return ok(e);
    }
  }
  if (/^inquirystatuses$/i.test(path) && method === 'GET') return ok(db.inquiryStatuses);
  if (/^inquirysources$/i.test(path) && method === 'GET') return ok(db.inquirySources);
  if (/^inquiry$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.inquiries, { 'X-Pagination': paginationHeader(db.inquiries.length) });
    }
    if (method === 'POST') {
      const i = { ...body, id: uid('inq') };
      db.inquiries.push(i);
      saveDb();
      return ok(i);
    }
  }
  if (/^stocktransfer$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.stockTransfers, { 'X-Pagination': paginationHeader(db.stockTransfers.length) });
    }
    if (method === 'POST') {
      const t = { ...body, id: uid('st') };
      db.stockTransfers.push(t);
      saveDb();
      return ok(t);
    }
  }
  if (/^damagedstock$/i.test(path)) {
    if (method === 'GET') {
      return ok(db.damagedStocks, { 'X-Pagination': paginationHeader(db.damagedStocks.length) });
    }
    if (method === 'POST') {
      const d = { ...body, id: uid('dmg') };
      db.damagedStocks.push(d);
      saveDb();
      return ok(d);
    }
  }

  // ---------- Accounting / reports / misc stubs ----------
  if (/^financialyear$/i.test(path)) {
    if (method === 'GET') return ok(db.financialYears);
    if (method === 'POST') {
      const fy = { ...body, id: uid('fy') };
      db.financialYears.push(fy);
      saveDb();
      return ok(fy);
    }
  }
  if (/^ledgeraccount/i.test(path) && method === 'GET') return ok(db.ledgerAccounts);
  if (/^transaction$/i.test(path) && method === 'GET') {
    return ok([], { 'X-Pagination': paginationHeader(0) });
  }
  if (/^loan$/i.test(path) && method === 'GET') return ok([], { 'X-Pagination': paginationHeader(0) });
  if (/^payroll$/i.test(path) && method === 'GET') {
    return ok([], { 'X-Pagination': paginationHeader(0) });
  }
  if (/^variant$/i.test(path) && method === 'GET') return ok(db.variants);
  if (/^reminder/i.test(path) && method === 'GET') {
    return ok(db.reminders, { 'X-Pagination': paginationHeader(0) });
  }
  if (/^tablesettings/i.test(path)) return ok([]);
  if (/^pagehelper/i.test(path)) return ok([]);
  if (/^pages$/i.test(path)) return ok([]);
  if (/^action/i.test(path)) return ok([]);
  if (/^customerledger/i.test(path)) return ok([]);
  if (method === 'GET' && /^softreport$/i.test(path)) {
    return ok(
      buildSoftReport(
        db,
        q(query, 'category'),
        q(query, 'slug'),
        q(query, 'fromDate') || undefined,
        q(query, 'toDate') || undefined,
        q(query, 'locationId') || undefined
      )
    );
  }
  if (/^reports\//i.test(path) || /^dailyreport\//i.test(path)) {
    // Accounting daily/report stubs — return empty structured payload, not a broken array.
    return ok({ columns: [], rows: [], totalCount: 0 });
  }
  if (/^generalentry$/i.test(path)) return ok([], { 'X-Pagination': paginationHeader(0) });
  if (/^yearendclosing/i.test(path)) return ok({});
  if (/^email/i.test(path)) {
    if (method === 'GET') return ok([], { 'X-Pagination': paginationHeader(0) });
    return ok({ success: true });
  }
  if (/^loginaudit/i.test(path)) return ok([], { 'X-Pagination': paginationHeader(0) });
  if (/^nlog/i.test(path)) {
    if (method === 'POST') return ok({});
    return ok([], { 'X-Pagination': paginationHeader(0) });
  }
  if (/^forgotpassword$/i.test(path) || /^resetpassword/i.test(path) || /^recoverpassword/i.test(path)) {
    return ok({ success: true });
  }

  // ---------- Default fallback ----------
  if (method === 'GET') {
    return ok([], { 'X-Pagination': paginationHeader(0) });
  }
  if (method === 'POST') {
    return ok({ ...(body || {}), id: body?.id || uid('gen') });
  }
  if (method === 'PUT' || method === 'PATCH') {
    return ok(body || {});
  }
  if (method === 'DELETE') {
    return ok(null);
  }
  return ok({});
};

import { Component, OnDestroy, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { BaseComponent } from '../base.component';
import { SecurityService } from '@core/security/security.service';
import { environment } from '@environments/environment';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';

export interface PriceCheckProduct {
  name: string;
  barcode?: string;
  salesPrice: number;
  mrp?: number | null;
  discountAmount: number;
  discountPercent: number;
  hasDiscount: boolean;
  unitName?: string;
  productUrl?: string | null;
}

export interface PriceCheckResult {
  found: boolean;
  currencyCode?: string;
  products: PriceCheckProduct[];
}

@Component({
  selector: 'app-price-checker',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    TranslateModule,
    MatIconModule,
    MatButtonModule,
    CustomCurrencyPipe,
  ],
  templateUrl: './price-checker.component.html',
  styleUrls: ['./price-checker.component.scss'],
})
export class PriceCheckerComponent extends BaseComponent implements OnInit, OnDestroy {
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  searchText = '';
  isSearching = false;
  products: PriceCheckProduct[] = [];
  selectedProduct: PriceCheckProduct | null = null;
  notFound = false;
  logoImage = '';
  companyTitle = 'Meem Supermarket';

  constructor(
    private http: HttpClient,
    private securityService: SecurityService
  ) {
    super();
  }

  ngOnInit(): void {
    this.sub$.sink = this.securityService.companyProfile.subscribe((profile) => {
      if (profile) {
        this.companyTitle = profile.title || 'Meem Supermarket';
        if (profile.logoUrl) {
          this.logoImage = profile.logoUrl;
        }
      }
    });
    setTimeout(() => this.focusScanner(), 300);
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  onSearchSubmit(): void {
    const value = this.searchText.trim();
    if (!value || this.isSearching) {
      return;
    }
    this.checkPrice(value);
  }

  checkPrice(query: string): void {
    this.isSearching = true;
    this.notFound = false;
    this.selectedProduct = null;
    this.products = [];

    this.sub$.sink = this.http
      .get<PriceCheckResult>('product/price-check', { params: { q: query } })
      .subscribe({
        next: (result: any) => {
          this.isSearching = false;
          this.searchText = '';
          this.focusScanner();

          // Normalize mock/API shapes: { found, products } or a single product object.
          let payload: PriceCheckResult;
          if (result && Array.isArray(result.products)) {
            payload = result as PriceCheckResult;
          } else if (result && (result.name || result.salesPrice != null)) {
            const salesPrice = Number(result.salesPrice) || 0;
            const mrp = result.mrp != null ? Number(result.mrp) : null;
            const hasDiscount = mrp != null && mrp > salesPrice;
            const discountAmount = hasDiscount ? +(mrp! - salesPrice).toFixed(2) : 0;
            payload = {
              found: true,
              currencyCode: result.currencyCode,
              products: [
                {
                  name: result.name,
                  barcode: result.barcode,
                  salesPrice,
                  mrp,
                  discountAmount,
                  discountPercent:
                    hasDiscount && mrp! > 0
                      ? +((discountAmount / mrp!) * 100).toFixed(2)
                      : 0,
                  hasDiscount,
                  unitName: result.unitName,
                  productUrl: result.productUrl,
                },
              ],
            };
          } else {
            payload = { found: false, products: [] };
          }

          if (payload.currencyCode) {
            this.securityService.currencyCode = payload.currencyCode;
          }

          const items = (payload.products ?? []).map((item) => {
            if (item.productUrl) {
              item.productUrl = `${environment.apiUrl}${item.productUrl.replace(/\\/g, '/')}`;
            }
            return item;
          });

          if (payload.found && items.length > 0) {
            this.products = items;
            this.selectedProduct = items.length === 1 ? items[0] : null;
            this.notFound = false;
          } else {
            this.notFound = true;
          }
        },
        error: () => {
          this.isSearching = false;
          this.notFound = true;
          this.searchText = '';
          this.focusScanner();
        },
      });
  }

  selectProduct(product: PriceCheckProduct): void {
    this.selectedProduct = product;
    this.focusScanner();
  }

  backToResults(): void {
    this.selectedProduct = null;
    this.focusScanner();
  }

  focusScanner(): void {
    this.searchInput?.nativeElement?.focus();
  }
}

import { Component, OnDestroy, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs/operators';
import { BaseComponent } from '../base.component';
import { SecurityService } from '@core/security/security.service';
import { environment } from '@environments/environment';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';

export interface WeighCheckProduct {
  name: string;
  scannedBarcode?: string;
  productCode?: string;
  barcode?: string;
  weightKg: number;
  weightGrams: number;
  unitPrice: number;
  totalPrice: number;
  unitName?: string;
  productUrl?: string | null;
}

export interface WeighCheckResult {
  found: boolean;
  currencyCode?: string;
  message?: string;
  product?: WeighCheckProduct | null;
}

@Component({
  selector: 'app-weighing-machine',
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
  templateUrl: './weighing-machine.component.html',
  styleUrls: ['./weighing-machine.component.scss'],
})
export class WeighingMachineComponent extends BaseComponent implements OnInit, OnDestroy {
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  searchText = '';
  isSearching = false;
  notFound = false;
  invalidBarcode = false;
  selectedProduct: WeighCheckProduct | null = null;
  logoImage = '';
  companyTitle = 'Meem Supermarket';

  private readonly barcodeInput$ = new Subject<string>();
  private lastQueried = '';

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

    // Barcode scanners type quickly then pause; auto-calculate when a full code is present.
    this.sub$.sink = this.barcodeInput$
      .pipe(
        debounceTime(180),
        distinctUntilChanged(),
        filter((value) => {
          const digits = value.replace(/\D/g, '');
          return digits.length >= 12 && digits.length <= 14;
        })
      )
      .subscribe((value) => this.checkWeightBarcode(value.trim()));

    setTimeout(() => this.focusScanner(), 300);
  }

  override ngOnDestroy(): void {
    this.barcodeInput$.complete();
    super.ngOnDestroy();
  }

  onBarcodeTyped(value: string): void {
    this.searchText = value;
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    // Allow re-scan of the same label after the box is cleared / overwritten.
    if (digits.length < 12) {
      this.lastQueried = '';
    }
    this.barcodeInput$.next(trimmed);
  }

  onSearchSubmit(): void {
    const value = this.searchText.trim();
    if (!value || this.isSearching) {
      return;
    }
    this.checkWeightBarcode(value);
  }

  checkWeightBarcode(query: string): void {
    const normalized = query.trim();
    if (!normalized || this.isSearching || normalized === this.lastQueried) {
      return;
    }

    this.lastQueried = normalized;
    this.searchText = normalized;
    this.isSearching = true;
    this.notFound = false;
    this.invalidBarcode = false;
    this.selectedProduct = null;

    this.sub$.sink = this.http
      .get<WeighCheckResult>('product/weigh-check', { params: { q: normalized } })
      .subscribe({
        next: (result) => {
          this.isSearching = false;
          // Keep scanned barcode in the input box.
          this.searchText = normalized;
          this.selectInputForNextScan();

          if (result?.currencyCode) {
            this.securityService.currencyCode = result.currencyCode;
          }

          if (result?.found && result.product) {
            const item = result.product;
            if (item.productUrl) {
              item.productUrl = `${environment.apiUrl}${item.productUrl.replace(/\\/g, '/')}`;
            }
            this.selectedProduct = item;
            this.notFound = false;
            this.invalidBarcode = false;
            return;
          }

          this.selectedProduct = null;
          const msg = (result?.message || '').toUpperCase();
          if (msg === 'INVALID_WEIGHT_BARCODE' || msg === 'INVALID_WEIGHT' || msg === 'EMPTY') {
            this.invalidBarcode = true;
          } else {
            this.notFound = true;
          }
        },
        error: () => {
          this.isSearching = false;
          this.selectedProduct = null;
          this.notFound = true;
          this.searchText = normalized;
          this.selectInputForNextScan();
        },
      });
  }

  focusScanner(): void {
    this.searchInput?.nativeElement?.focus();
  }

  /** Keep focus ready so the next scan replaces the previous barcode. */
  private selectInputForNextScan(): void {
    setTimeout(() => {
      const el = this.searchInput?.nativeElement;
      if (!el) {
        return;
      }
      el.focus();
      el.select();
    }, 50);
  }
}

import { Component, inject, Inject, OnInit, Optional } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { PageHelpTextComponent } from '@shared/page-help-text/page-help-text.component';
import { ReportService } from '../report.service';
import { BaseComponent } from '../../../base.component';
import { SalesSummary } from './model/daily-sales-summary';
import { PaymentSummary } from './model/daily-payment-summary';
import { PurchaseSummary } from './model/daily-purchase-summary';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { FormsModule } from '@angular/forms';
import { SoftReportResult, SoftReportService } from '@core/services/soft-report.service';
import { CommonModule } from '@angular/common';

export interface DailyReportSummaryData {
  salesOnly?: boolean;
}

type ReportPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

@Component({
  selector: 'app-daily-report-summary',
  imports: [
    CommonModule,
    MatDialogModule,
    MatIconModule,
    PageHelpTextComponent,
    TranslateModule,
    MatCardModule,
    CustomCurrencyPipe,
    MatTooltipModule,
    MatButtonModule,
    MatDatepickerModule,
    FormsModule
  ],
  templateUrl: './daily-report-summary.html',
  styleUrl: './daily-report-summary.scss'
})
export class DailyReportSummary extends BaseComponent implements OnInit {
  reportService = inject(ReportService);
  softReportService = inject(SoftReportService);
  salesSummary: SalesSummary = {} as SalesSummary;
  purchaseSummary: PurchaseSummary = {} as PurchaseSummary;
  paymentSummary: PaymentSummary = {} as PaymentSummary;
  toDate: Date = new Date();
  fromDate: Date = new Date();
  salesOnly = false;
  selectedPeriod: ReportPeriod = 'today';
  cashierReport: SoftReportResult | null = null;
  workstationReport: SoftReportResult | null = null;
  lowPurchasedStockReport: SoftReportResult | null = null;
  highPurchasedStockReport: SoftReportResult | null = null;
  dailyTrendReport: SoftReportResult | null = null;
  loadingBreakdowns = false;

  constructor(
    public dialogRef: MatDialogRef<DailyReportSummary>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: DailyReportSummaryData | null
  ) {
    super();
    this.salesOnly = !!data?.salesOnly;
  }

  ngOnInit() {
    this.applyPeriod('today');
  }

  applyPeriod(period: ReportPeriod) {
    this.selectedPeriod = period;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (period === 'today') {
      this.fromDate = new Date(today);
      this.toDate = new Date(today);
    } else if (period === 'yesterday') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      this.fromDate = yesterday;
      this.toDate = new Date(yesterday);
    } else if (period === 'week') {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      this.fromDate = start;
      this.toDate = new Date(today);
    } else if (period === 'month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      this.fromDate = start;
      this.toDate = new Date(today);
    }

    this.reloadReports();
  }

  onCustomDateChange() {
    this.selectedPeriod = 'custom';
    if (this.fromDate > this.toDate) {
      this.fromDate = new Date(this.toDate);
    }
    this.reloadReports();
  }

  reloadReports() {
    const isSingleDay = this.isSameDay(this.fromDate, this.toDate);
    if (isSingleDay) {
      this.getDailySalesSummary(this.toDate);
      this.getDailyPaymentSummary(this.toDate);
    } else {
      this.loadRangeSalesSummary();
      this.loadRangePaymentSummary();
    }
    if (!this.salesOnly) {
      this.getDailyPurchaseSummary(this.toDate);
    }
    this.loadBreakdowns();
  }

  isSameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();
  }

  getDailySalesSummary(toDate: Date) {
    this.sub$.sink = this.reportService.getDailySalesSummary(toDate).subscribe((report) => {
      if (report && report.body) {
        this.salesSummary = report.body;
      }
    });
  }

  getDailyPurchaseSummary(toDate: Date) {
    this.sub$.sink = this.reportService.getDailyPurchaseSummary(toDate).subscribe((report) => {
      if (report && report.body) {
        this.purchaseSummary = report.body;
      }
    });
  }

  getDailyPaymentSummary(toDate: Date) {
    this.sub$.sink = this.reportService.getDailyPaymentSummary(toDate).subscribe((report) => {
      if (report && report.body) {
        this.paymentSummary = report.body;
      }
    });
  }

  loadRangeSalesSummary() {
    this.sub$.sink = this.softReportService.getReport({
      category: 'sales',
      slug: 'daily-sales-summary',
      fromDate: this.fromDate,
      toDate: this.toDate
    }).subscribe((report) => {
      this.dailyTrendReport = report;
      const rows = report.rows || [];
      let txn = 0;
      let gross = 0;
      let discount = 0;
      let tax = 0;
      let paid = 0;
      rows.forEach((row) => {
        txn += Number(row['Transactions'] ?? 0);
        gross += Number(row['Gross Sales'] ?? 0);
        discount += Number(row['Discount'] ?? 0);
        tax += Number(row['Tax'] ?? 0);
        paid += Number(row['Net Paid'] ?? 0);
      });
      const netSales = Math.max(0, gross - discount + tax);
      this.salesSummary = {
        ...this.salesSummary,
        transactionCount: txn,
        grossSales: gross,
        discounts: discount,
        totalTax: tax,
        netSales,
        averageSale: txn ? netSales / txn : 0,
        taxableAmount: gross - discount,
        itemsSoldCount: 0,
        itemsReturn: 0
      };
      this.paymentSummary = {
        ...this.paymentSummary,
        totalCollected: paid || netSales
      };
    });

    this.sub$.sink = this.softReportService.getReport({
      category: 'sales',
      slug: 'item-wise-sales',
      fromDate: this.fromDate,
      toDate: this.toDate
    }).subscribe({
      next: (report) => {
        const qty = (report.rows || []).reduce(
          (sum, row) => sum + Number(row['Quantity'] ?? row['Qty'] ?? 0),
          0
        );
        this.salesSummary = {
          ...this.salesSummary,
          itemsSoldCount: qty
        };
      },
      error: () => {
        this.salesSummary = {
          ...this.salesSummary,
          itemsSoldCount: 0
        };
      }
    });
  }

  loadRangePaymentSummary() {
    this.sub$.sink = this.softReportService.getReport({
      category: 'sales',
      slug: 'sales-by-payment-type',
      fromDate: this.fromDate,
      toDate: this.toDate
    }).subscribe({
      next: (report) => {
        let cash = 0;
        let card = 0;
        let cashTxn = 0;
        let cardTxn = 0;
        let total = 0;
        (report.rows || []).forEach((row) => {
          const method = String(row['Payment Method'] ?? '').toLowerCase();
          const amount = Number(row['Amount'] ?? 0);
          const txn = Number(row['Transaction Count'] ?? 0);
          total += amount;
          if (method.includes('cash')) {
            cash += amount;
            cashTxn += txn;
          } else if (method.includes('card') || method.includes('bank') || method.includes('cheque') || method.includes('online')) {
            card += amount;
            cardTxn += txn;
          }
        });
        this.paymentSummary = {
          ...this.paymentSummary,
          cashReceived: cash,
          bankReceived: card,
          cashTransactionCount: cashTxn,
          cardTransactionCount: cardTxn,
          totalCollected: total || this.paymentSummary.totalCollected || 0
        };
      },
      error: () => {
        this.paymentSummary = {
          ...this.paymentSummary,
          cashReceived: 0,
          bankReceived: 0,
          cashTransactionCount: 0,
          cardTransactionCount: 0
        };
      }
    });
  }

  loadBreakdowns() {
    this.loadingBreakdowns = true;
    this.sub$.sink = this.softReportService.getReport({
      category: 'sales',
      slug: 'cashier-wise-sales',
      fromDate: this.fromDate,
      toDate: this.toDate
    }).subscribe({
      next: (report) => {
        this.cashierReport = report;
        this.loadingBreakdowns = false;
      },
      error: () => {
        this.cashierReport = null;
        this.loadingBreakdowns = false;
      }
    });

    this.sub$.sink = this.softReportService.getReport({
      category: 'sales',
      slug: 'workstation-wise-sales',
      fromDate: this.fromDate,
      toDate: this.toDate
    }).subscribe({
      next: (report) => {
        this.workstationReport = report;
      },
      error: () => {
        this.workstationReport = null;
      }
    });

    if (this.salesOnly) {
      this.sub$.sink = this.softReportService.getReport({
        category: 'purchase',
        slug: 'low-purchased-stock',
        fromDate: this.fromDate,
        toDate: this.toDate
      }).subscribe({
        next: (report) => {
          this.lowPurchasedStockReport = report;
        },
        error: () => {
          this.lowPurchasedStockReport = null;
        }
      });

      this.sub$.sink = this.softReportService.getReport({
        category: 'purchase',
        slug: 'high-purchased-stock',
        fromDate: this.fromDate,
        toDate: this.toDate
      }).subscribe({
        next: (report) => {
          this.highPurchasedStockReport = report;
        },
        error: () => {
          this.highPurchasedStockReport = null;
        }
      });
    } else {
      this.lowPurchasedStockReport = null;
      this.highPurchasedStockReport = null;
    }
  }

  cellValue(row: Record<string, unknown>, column: string): unknown {
    return row[column];
  }

  isAmountColumn(column: string): boolean {
    const key = column.toLowerCase();
    return key.includes('amount')
      || key.includes('sales')
      || key.includes('basket')
      || key.includes('paid')
      || key.includes('discount')
      || key.includes('tax')
      || key.includes('cost');
  }

  onCancel() {
    this.dialogRef.close();
  }
}

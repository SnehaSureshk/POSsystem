import { Component, Inject, ViewChild, AfterViewInit, inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { SalesOrder } from '@core/domain-classes/sales-order';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';
import { SalesOrderInvoiceComponent } from '@shared/sales-order-invoice/sales-order-invoice.component';

export interface PosPrintDialogData {
  salesOrder: SalesOrder;
}

@Component({
  selector: 'app-pos-print-dialog',
  standalone: true,
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    TranslateModule,
    CustomCurrencyPipe,
    SalesOrderInvoiceComponent,
  ],
  templateUrl: './pos-print-dialog.component.html',
  styleUrl: './pos-print-dialog.component.scss',
})
export class PosPrintDialogComponent implements AfterViewInit {
  private dialogRef = inject(MatDialogRef<PosPrintDialogComponent, boolean>);

  @ViewChild(SalesOrderInvoiceComponent) invoice?: SalesOrderInvoiceComponent;

  invoiceReady = false;

  constructor(@Inject(MAT_DIALOG_DATA) public data: PosPrintDialogData) {}

  ngAfterViewInit(): void {
    // Allow invoice content to render before enabling Print.
    setTimeout(() => {
      this.invoiceReady = true;
    }, 400);
  }

  print(): void {
    if (this.invoice) {
      this.invoice.printInvoice();
    }
    this.dialogRef.close(true);
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}

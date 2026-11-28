import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CompanyProfile } from '@core/domain-classes/company-profile';
import { SalesOrder } from '@core/domain-classes/sales-order';
import { SalesOrderItem } from '@core/domain-classes/sales-order-item';
import { SecurityService } from '@core/security/security.service';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import { UTCToLocalTime } from '@shared/pipes/utc-to-local-time.pipe';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';
import { PaymentStatusPipe } from '@shared/pipes/payment-status.pipe';

@Component({
  selector: 'app-sales-order-invoice',
  templateUrl: './sales-order-invoice.component.html',
  styleUrls: ['./sales-order-invoice.component.scss'],
  standalone: true,
  imports: [
    MatIconModule,
    MatDialogModule,
    MatButtonModule,
    TranslateModule,
    UTCToLocalTime,
    CustomCurrencyPipe,
    PaymentStatusPipe,
    DecimalPipe,
  ]
})
export class SalesOrderInvoiceComponent implements OnInit, OnChanges {
  @Input() salesOrder!: SalesOrder | null;
  @Input() sendEmail!: boolean;
  /** When false, invoice renders but does not auto-open the browser print dialog. */
  @Input() autoPrint = true;
  /** Modern thermal Meem-style receipt layout (POS print). */
  @Input() receiptLayout = false;
  @Output() emailBlob: EventEmitter<string> = new EventEmitter<string>();
  isquatation: boolean = false;
  isVisible = false;
  salesOrderForInvoice!: SalesOrder | null;
  companyProfile!: CompanyProfile | null;
  salesOrderItems: SalesOrderItem[] = [];
  salesOrderReturnsItems: SalesOrderItem[] = [];
  fallbackLogo = '/images/meem-logo.jpg';

  constructor(private securityService: SecurityService) { }

  get logoSrc(): string {
    // Always print the official Meem logo image shipped with the app.
    return `${window.location.origin}${this.fallbackLogo}`;
  }

  get paymentMethodLabel(): string {
    const method = this.salesOrderForInvoice?.paymentMethod;
    switch (method) {
      case 1:
        return 'Cash';
      case 2:
        return 'Card';
      case 3:
        return 'Card';
      case 4:
        return 'UPI';
      case 5:
        return 'Net Banking';
      case 6:
        return 'Cheque';
      case 7:
        return 'Credit';
      default:
        return 'Paid';
    }
  }

  get currencyCode(): string {
    return this.companyProfile?.currencyCode || 'AED';
  }

  lineTotal(item: SalesOrderItem): number {
    return (item.unitPrice * item.quantity) - (item.discount || 0) + (item.taxValue || 0);
  }

  ngOnInit(): void {
    this.subScribeCompanyProfile();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['salesOrder']) {
      if (this.salesOrder) {
        this.isquatation = this.salesOrder.isSalesOrderRequest;
        const items = this.salesOrder.salesOrderItems || [];
        // POS/demo items may omit status; treat missing status as a sold line (0), not a return (1).
        this.salesOrder.totalQuantity = items.length
          ? items
              .map((item) =>
                item.status == 1 ? -1 * item.quantity : item.quantity
              )
              .reduce((prev, next) => prev + next, 0)
          : 0;
        this.salesOrderItems = items.filter((c) => c.status != 1);
        this.salesOrderReturnsItems = items.filter((c) => c.status == 1);
        this.salesOrderForInvoice = this.salesOrder;
        this.salesOrder = null;
      }
    }
    if (changes['sendEmail']?.currentValue) {
      this.isVisible = true;
      setTimeout(() => {
        this.emailInvoice();
      }, 1000);
    } else if (this.autoPrint) {
      this.isVisible = true;
      setTimeout(() => {
        this.printInvoice();
      }, 1000);
    } else {
      // Preview mode (e.g. POS print dialog) — no loading overlay.
      this.isVisible = false;
    }
  }

  subScribeCompanyProfile() {
    this.securityService.companyProfile.subscribe(data => {
      this.companyProfile = data;
    });
  }

  printInvoice() {
    this.isVisible = false;
    let name = this.salesOrderForInvoice?.orderNumber ?? '';
    let printContents, popupWin;
    printContents = document.getElementById('salesOrderForInvoice')?.innerHTML;
    popupWin = window.open('', '_blank', 'top=0,left=0,height=100%,width=auto');
    if (popupWin) {
      const receiptStyles = this.receiptLayout
        ? `
            @page { size: 80mm auto; margin: 4mm; }
            body { margin: 0; }
            .meem-receipt {
              --meem-red: #e31e24;
              --meem-teal: #66c2b2;
              --meem-ink: #111827;
              --meem-muted: #6b7280;
              --meem-line: #e5e7eb;
              width: 72mm;
              margin: 0 auto;
              padding: 2mm;
              color: var(--meem-ink);
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .meem-receipt .accent-bar {
              height: 3px; border-radius: 999px;
              background: linear-gradient(90deg, var(--meem-red), var(--meem-teal));
              margin-bottom: 8px;
            }
            .meem-receipt .logo-wrap { text-align: center; margin-bottom: 6px; }
            .meem-receipt .logo-wrap img { max-height: 52px; max-width: 190px; width: 100%; object-fit: contain; }
            .meem-receipt .title-block, .meem-receipt .meta, .meem-receipt .footer-note,
            .meem-receipt .thanks, .meem-receipt .served { text-align: center; }
            .meem-receipt .doc-title { margin: 0; font-size: 13px; font-weight: 800; color: var(--meem-red); letter-spacing: .04em; }
            .meem-receipt .doc-title-ar { margin: 2px 0 6px; font-size: 12px; font-weight: 700; }
            .meem-receipt .brand-name { margin: 0; font-size: 14px; font-weight: 800; }
            .meem-receipt .meta, .meem-receipt .footer-note, .meem-receipt .served { font-size: 10px; color: var(--meem-muted); line-height: 1.4; }
            .meem-receipt .divider { border: 0; border-top: 1px dashed var(--meem-line); margin: 8px 0; }
            .meem-receipt .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; font-size: 10px; }
            .meem-receipt .info-grid .label { color: var(--meem-muted); display: block; font-size: 9px; }
            .meem-receipt .info-grid .value { font-weight: 700; }
            .meem-receipt table.items { width: 100%; border-collapse: collapse; font-size: 10px; }
            .meem-receipt table.items th { text-align: left; font-size: 9px; color: var(--meem-muted); border-bottom: 1px solid var(--meem-line); padding: 0 0 4px; }
            .meem-receipt table.items th.num, .meem-receipt table.items td.num { text-align: right; }
            .meem-receipt table.items td { padding: 6px 0; border-bottom: 1px dotted var(--meem-line); vertical-align: top; }
            .meem-receipt .item-name { font-weight: 600; }
            .meem-receipt .total-row { display: flex; justify-content: space-between; font-size: 11px; padding: 3px 0; }
            .meem-receipt .total-row.grand { margin-top: 4px; padding-top: 6px; border-top: 2px solid var(--meem-red); font-size: 13px; font-weight: 800; color: var(--meem-red); }
            .meem-receipt .pay-pill { margin-top: 8px; background: #fff5f5; border: 1px solid #f5c2c4; border-radius: 8px; padding: 6px 8px; display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: var(--meem-red); }
            .meem-receipt .thanks { margin-top: 10px; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
          `
        : `
            @page { size: auto; margin: 0mm; margin-top: 60px; }
            tr { border: 1px solid #000; border-spacing: 2px; }
            table { border-collapse: collapse; }
            th, td { padding: 5px; }
          `;

      popupWin.document.open();
      popupWin.document.write(`
        <html>
          <head>
            <title>${name}</title>
            <style>
            @media print {
              * {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
            }
            ${receiptStyles}
            </style>
            <script>
            function loadHandler(){
              var is_chrome = function () { return Boolean(window.chrome); }
              if(is_chrome) {
                window.print();
                setTimeout(function(){window.close();}, 1000);
              } else {
                window.print();
                window.close();
              }
            }
            </script>
          </head>
      <body onload="loadHandler()">${printContents}</body>
        </html>
    `
      );
      popupWin.document.close();
    }
  }

  emailInvoice() {
    let printContents = document.getElementById('salesOrderForInvoice') as HTMLElement;
    if (!printContents) {
      this.isVisible = false;
      console.error('Content not found!');
      return;
    }

    html2canvas(printContents).then((canvas) => {
      this.isVisible = false;
      const imgWidth = 210; // A4 width in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDF('p', 'mm', 'a4');
      pdf.addImage(imgData, 'PNG', 0, 20, imgWidth, imgHeight);

      // Get PDF as Blob
      // const pdfBlob = pdf.output('blob');
      const base64String = pdf.output('datauristring').split(',')[1]; // Extract Base64 portion
      this.emailBlob.emit(base64String);

    });
  }

}

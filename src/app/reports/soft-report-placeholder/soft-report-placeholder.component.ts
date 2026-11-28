import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatMenuModule } from '@angular/material/menu';
import { CommonService } from '@core/services/common.service';
import { BusinessLocation } from '@core/domain-classes/business-location';
import { SoftReportService, SoftReportResult } from '@core/services/soft-report.service';
import { ToastrService } from '@core/services/toastr.service';
import { findSoftReportByPath } from '../soft-reports.config';
import { BaseComponent } from '../../base.component';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-soft-report-placeholder',
  standalone: true,
  imports: [
    TranslateModule,
    MatCardModule,
    MatIconModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatMenuModule,
    ReactiveFormsModule,
  ],
  templateUrl: './soft-report-placeholder.component.html',
  styleUrl: './soft-report-placeholder.component.scss',
})
export class SoftReportPlaceholderComponent extends BaseComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private softReportService = inject(SoftReportService);
  private commonService = inject(CommonService);
  private toastr = inject(ToastrService);

  titleKey = 'REPORTS';
  categoryKey = 'REPORTS';
  description = '';
  category = '';
  slug = '';
  locations: BusinessLocation[] = [];
  loading = false;
  result: SoftReportResult | null = null;
  displayedColumns: string[] = [];
  errorMessage = '';

  searchForm = this.fb.group({
    locationId: ['' as string],
    fromDate: [this.FromDate],
    toDate: [this.ToDate],
  });

  ngOnInit(): void {
    this.getLangDir();
    this.resolveReportMeta();
    this.sub$.sink = this.commonService.getLocationsForReport().subscribe((res) => {
      this.locations = res?.locations || [];
      if (!this.searchForm.value.locationId && this.locations.length) {
        this.searchForm.patchValue({ locationId: this.locations[0].id });
      }
      this.loadReport();
    });
  }

  onSearch(): void {
    this.loadReport();
  }

  onClear(): void {
    this.searchForm.patchValue({
      locationId: this.locations[0]?.id || '',
      fromDate: this.FromDate,
      toDate: this.ToDate,
    });
    this.loadReport();
  }

  cellValue(row: Record<string, unknown>, column: string): unknown {
    return row?.[column] ?? '';
  }

  onDownloadReport(type: 'csv' | 'xlsx' | 'pdf'): void {
    if (!this.result?.rows?.length || !this.displayedColumns.length) {
      this.toastr.error(this.translationService.getValue('NO_DATA_FOUND'));
      return;
    }

    const title = this.translationService.getValue(this.titleKey) || this.titleKey;
    const heading = [this.displayedColumns];
    const body = this.result.rows.map((row) =>
      this.displayedColumns.map((column) => {
        const value = this.cellValue(row, column);
        return value === null || value === undefined ? '' : String(value);
      })
    );

    if (type === 'csv' || type === 'xlsx') {
      const workBook = XLSX.utils.book_new();
      XLSX.utils.sheet_add_aoa(workBook, heading);
      const workSheet = XLSX.utils.sheet_add_json(workBook, body, {
        origin: 'A2',
        skipHeader: true,
      });
      XLSX.utils.book_append_sheet(workBook, workSheet, title.substring(0, 31));
      XLSX.writeFile(workBook, `${title}.${type}`);
      return;
    }

    const doc = new jsPDF({ orientation: this.displayedColumns.length > 6 ? 'landscape' : 'portrait' });
    doc.setFontSize(14);
    const pageWidth = doc.internal.pageSize.getWidth();
    const titleWidth = doc.getTextWidth(title);
    doc.text(title, (pageWidth - titleWidth) / 2, 12);
    doc.setFontSize(9);

    let y = 18;
    const locationName = this.locations.find((x) => x.id === this.searchForm.value.locationId)?.name;
    if (locationName) {
      doc.text(`${this.translationService.getValue('BUSINESS_LOCATION')}: ${locationName}`, 14, y);
      y += 5;
    }

    autoTable(doc, {
      head: heading,
      body,
      startY: y + 2,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [55, 65, 81], textColor: 255 },
    });
    doc.save(`${title}.pdf`);
  }

  private resolveReportMeta(): void {
    const path = this.route.snapshot.routeConfig?.path || '';
    const report = findSoftReportByPath(path);
    if (report) {
      this.titleKey = report.titleKey;
      this.categoryKey = report.categoryKey;
      this.description = report.description;
    } else {
      this.titleKey = this.route.snapshot.data['titleKey'] || 'REPORTS';
      this.categoryKey = this.route.snapshot.data['categoryKey'] || 'REPORTS';
      this.description = this.route.snapshot.data['description'] || '';
    }

    const parts = path.replace(/^reports\/soft\//, '').split('/');
    this.category = parts[0] || '';
    this.slug = parts.slice(1).join('/') || '';
  }

  private loadReport(): void {
    if (!this.category || !this.slug) {
      this.errorMessage = 'Invalid report path.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    const form = this.searchForm.getRawValue();
    this.sub$.sink = this.softReportService
      .getReport({
        category: this.category,
        slug: this.slug,
        fromDate: form.fromDate || undefined,
        toDate: form.toDate || undefined,
        locationId: form.locationId || undefined,
      })
      .subscribe({
        next: (res) => {
          this.result = res;
          this.displayedColumns = res?.columns || [];
          this.loading = false;
        },
        error: () => {
          this.result = null;
          this.displayedColumns = [];
          this.loading = false;
          this.errorMessage = 'Unable to load report data.';
        },
      });
  }
}

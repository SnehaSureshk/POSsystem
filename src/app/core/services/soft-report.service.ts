import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface SoftReportResult {
  title: string;
  description: string;
  category: string;
  reportKey: string;
  columns: string[];
  rows: Record<string, unknown>[];
  totalCount: number;
}

export interface SoftReportFilter {
  category: string;
  slug: string;
  fromDate?: string | Date;
  toDate?: string | Date;
  locationId?: string;
}

@Injectable({ providedIn: 'root' })
export class SoftReportService {
  private httpClient = inject(HttpClient);

  getReport(filter: SoftReportFilter): Observable<SoftReportResult> {
    let params = new HttpParams()
      .set('category', filter.category)
      .set('slug', filter.slug);

    if (filter.fromDate) {
      params = params.set('fromDate', this.toDateParam(filter.fromDate));
    }
    if (filter.toDate) {
      params = params.set('toDate', this.toDateParam(filter.toDate));
    }
    if (filter.locationId) {
      params = params.set('locationId', filter.locationId);
    }

    return this.httpClient.get<SoftReportResult>('SoftReport', { params });
  }

  private toDateParam(value: string | Date): string {
    if (value instanceof Date) {
      const y = value.getFullYear();
      const m = String(value.getMonth() + 1).padStart(2, '0');
      const d = String(value.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return value;
  }
}

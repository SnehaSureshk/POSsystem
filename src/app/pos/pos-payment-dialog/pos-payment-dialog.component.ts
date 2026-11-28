import { Component, Inject, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslateModule } from '@ngx-translate/core';
import { CustomCurrencyPipe } from '@shared/pipes/custome-currency.pipe';

export interface PosPaymentDialogData {
  grandTotal: number;
  referenceNumber?: string;
}

export interface PosPaymentDialogResult {
  paymentMethod: number;
  referenceNumber: string;
}

@Component({
  selector: 'app-pos-payment-dialog',
  standalone: true,
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslateModule,
    CustomCurrencyPipe,
  ],
  templateUrl: './pos-payment-dialog.component.html',
  styleUrl: './pos-payment-dialog.component.scss',
})
export class PosPaymentDialogComponent {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<PosPaymentDialogComponent, PosPaymentDialogResult | null>);

  /** 1 = Cash, 2 = Card (Debit Card) */
  readonly CASH = 1;
  readonly CARD = 2;

  form = this.fb.group({
    paymentMethod: [null as number | null, Validators.required],
    referenceNumber: [''],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: PosPaymentDialogData) {
    this.form.patchValue({
      referenceNumber: data?.referenceNumber || '',
    });
  }

  selectMethod(method: number): void {
    this.form.patchValue({ paymentMethod: method });
  }

  confirm(): void {
    if (this.form.invalid || !this.form.value.paymentMethod) {
      this.form.markAllAsTouched();
      return;
    }

    this.dialogRef.close({
      paymentMethod: this.form.value.paymentMethod,
      referenceNumber: this.form.value.referenceNumber || '',
    });
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}

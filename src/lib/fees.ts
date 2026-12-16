/**
 * Exact fee policy of Kotajyar — do not change or reinterpret these amounts.
 * Single source of truth for the public pages and the future admin dashboard.
 */
export const FEES = {
  /** Stage 1 — request registration is completely free */
  registration: {
    label: 'ثبت درخواست',
    amountUsd: 0,
    description:
      'ثبت درخواست کوتاژ صادراتی یا وارداتی در سامانه کوتاژیار کاملاً رایگان است (۰ دلار).',
  },
  /** Stage 2 — review, coordination and matching */
  serviceFee: {
    label: 'بررسی، هماهنگی و تطبیق درخواست',
    amountUsd: 50,
    description:
      'کارمزد ۵۰ دلاری فقط برای بررسی، هماهنگی و تطبیق درخواست دریافت می‌شود و ربطی به ثبت درخواست ندارد.',
  },
  /** Stage 3 — charged only upon successful completion and closing, from EACH side separately */
  completionFee: {
    label: 'کارمزد تکمیل و پایان پروژه',
    percent: 0.5,
    description:
      'پس از تکمیل موفق و بستن پروژه، کارمزد ۰٫۵ درصدی بر اساس مبلغ کوتاژ، به‌صورت جداگانه از هر طرف دریافت می‌شود.',
  },
} as const;

/**
 * Payment tracking statuses for the future admin dashboard data model.
 * No refund rules or deadlines are defined; status only records what has been paid.
 */
export type PaymentStatus = 'not_applicable' | 'pending' | 'paid';

/** Fee fields to be stored alongside each request when the Supabase schema is created. */
export interface RequestFeeFields {
  /** Stage 1 — always 0 */
  registrationFeeUsd: number;
  /** Stage 2 — 50 USD, charged only when review/coordination/matching starts */
  serviceFeeUsd: number;
  serviceFeeStatus: PaymentStatus;
  /** Base amount of the declaration (کوتاژ), used to compute the 0.5% completion fee */
  declarationAmountUsd: number | null;
  /** Stage 3 — 0.5% of declarationAmountUsd, computed at project closing */
  completionFeePercent: number;
  completionFeeUsd: number | null;
  /** Charged separately from each side */
  completionFeeApplicantStatus: PaymentStatus;
  completionFeeCounterpartStatus: PaymentStatus;
}

export function computeCompletionFeeUsd(declarationAmountUsd: number): number {
  return (declarationAmountUsd * FEES.completionFee.percent) / 100;
}

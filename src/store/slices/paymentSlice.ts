/* eslint-disable @typescript-eslint/no-explicit-any */
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { apiFetch } from "../../utils/apiFetch";

// ─── Types ──────────────────────────────────────────────────────────────────
export interface Installment {
  id: number;
  sequence: number;
  dueDate: string;
  amount: string; // Prisma Decimal → string
  status: "DUE" | "PAID";
  paidAt: string | null;
  isOverdue: boolean;
  daysOverdue: number;
  eligibleForDefault: boolean;
}

export interface ScheduleSummary {
  currency: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  paidCount: number;
  totalCount: number;
  nextDueId: number | null;
}

export interface ScheduleResponse {
  order: { id: number; orderRef: string; status: string; currency: string };
  summary: ScheduleSummary;
  installments: Installment[];
}

export type OverviewRow = Omit<ScheduleResponse, "message">;

export interface StatementEntry {
  id: string;
  date: string;
  orderId: number;
  orderRef: string;
  currency: string;
  type: "CHARGE" | "PAYMENT";
  description: string;
  amount: string; // signed Decimal → string (+ charge, − payment)
  balanceAfter: string;
}

export interface StatementSummary {
  currency: string;
  totalFinanced: string;
  totalPaid: string;
  totalOutstanding: string;
  orderCount: number;
}

export interface StatementResponse {
  summary: StatementSummary;
  entries: StatementEntry[];
}

// ─── Thunks ─────────────────────────────────────────────────────────────────

// Schedule for a single order (used on the order view).
export const fetchOrderSchedule = createAsyncThunk<
  ScheduleResponse,
  { orderId: number },
  { rejectValue: string }
>("payment/fetchOrderSchedule", async ({ orderId }, { rejectWithValue }) => {
  try {
    const res = await apiFetch(`/api/payment/order/${orderId}/schedule`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load schedule");
    return data;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// Start a Stripe Checkout for one installment; resolves to the redirect URL.
export const startInstallmentCheckout = createAsyncThunk<
  { url: string },
  { installmentId: number },
  { rejectValue: string }
>("payment/startCheckout", async ({ installmentId }, { rejectWithValue }) => {
  try {
    const res = await apiFetch(`/api/payment/installment/${installmentId}/checkout`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Could not start checkout");
    if (!data.url) throw new Error("No checkout URL returned");
    return { url: data.url };
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// Cross-order dues overview (the Payments hub): active orders + their schedules.
export const fetchPaymentsOverview = createAsyncThunk<
  OverviewRow[],
  void,
  { rejectValue: string }
>("payment/fetchOverview", async (_, { rejectWithValue }) => {
  try {
    const res = await apiFetch("/api/order/my?status=ACTIVE");
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load orders");

    const orders: any[] = data.orders ?? [];
    const rows = await Promise.all(
      orders.map(async (o) => {
        const r = await apiFetch(`/api/payment/order/${o.id}/schedule`);
        const d = await r.json();
        if (!r.ok) throw new Error(d.message || "Failed to load schedule");
        return d as OverviewRow;
      }),
    );
    return rows;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// Account-level statement (ledger across all the buyer's financed orders).
export const fetchStatement = createAsyncThunk<
  StatementResponse,
  void,
  { rejectValue: string }
>("payment/fetchStatement", async (_, { rejectWithValue }) => {
  try {
    const res = await apiFetch("/api/payment/statement");
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load statement");
    return data;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// ─── State ──────────────────────────────────────────────────────────────────
interface PaymentState {
  schedule: ScheduleResponse | null;
  scheduleLoading: boolean;
  scheduleError: string | null;

  overview: OverviewRow[];
  overviewLoading: boolean;
  overviewError: string | null;

  statement: StatementResponse | null;
  statementLoading: boolean;
  statementError: string | null;

  checkoutLoading: boolean;
  checkoutError: string | null;
}

const initialState: PaymentState = {
  schedule: null,
  scheduleLoading: false,
  scheduleError: null,
  overview: [],
  overviewLoading: false,
  overviewError: null,
  statement: null,
  statementLoading: false,
  statementError: null,
  checkoutLoading: false,
  checkoutError: null,
};

const paymentSlice = createSlice({
  name: "payment",
  initialState,
  reducers: {
    clearSchedule: (state) => {
      state.schedule = null;
      state.scheduleError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchOrderSchedule.pending, (state) => {
        state.scheduleLoading = true;
        state.scheduleError = null;
      })
      .addCase(fetchOrderSchedule.fulfilled, (state, action) => {
        state.scheduleLoading = false;
        state.schedule = action.payload;
      })
      .addCase(fetchOrderSchedule.rejected, (state, action) => {
        state.scheduleLoading = false;
        state.scheduleError = action.payload ?? "Failed to load schedule";
      })

      .addCase(startInstallmentCheckout.pending, (state) => {
        state.checkoutLoading = true;
        state.checkoutError = null;
      })
      .addCase(startInstallmentCheckout.fulfilled, (state) => {
        state.checkoutLoading = false;
      })
      .addCase(startInstallmentCheckout.rejected, (state, action) => {
        state.checkoutLoading = false;
        state.checkoutError = action.payload ?? "Could not start checkout";
      })

      .addCase(fetchPaymentsOverview.pending, (state) => {
        state.overviewLoading = true;
        state.overviewError = null;
      })
      .addCase(fetchPaymentsOverview.fulfilled, (state, action) => {
        state.overviewLoading = false;
        state.overview = action.payload;
      })
      .addCase(fetchPaymentsOverview.rejected, (state, action) => {
        state.overviewLoading = false;
        state.overviewError = action.payload ?? "Failed to load payments";
      })

      .addCase(fetchStatement.pending, (state) => {
        state.statementLoading = true;
        state.statementError = null;
      })
      .addCase(fetchStatement.fulfilled, (state, action) => {
        state.statementLoading = false;
        state.statement = action.payload;
      })
      .addCase(fetchStatement.rejected, (state, action) => {
        state.statementLoading = false;
        state.statementError = action.payload ?? "Failed to load statement";
      });
  },
});

export const { clearSchedule } = paymentSlice.actions;
export default paymentSlice.reducer;

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectSchedule = (s: any) => s.payment.schedule as ScheduleResponse | null;
export const selectScheduleLoading = (s: any) => s.payment.scheduleLoading as boolean;
export const selectScheduleError = (s: any) => s.payment.scheduleError as string | null;
export const selectOverview = (s: any) => s.payment.overview as OverviewRow[];
export const selectOverviewLoading = (s: any) => s.payment.overviewLoading as boolean;
export const selectOverviewError = (s: any) => s.payment.overviewError as string | null;
export const selectCheckoutLoading = (s: any) => s.payment.checkoutLoading as boolean;
export const selectStatement = (s: any) => s.payment.statement as StatementResponse | null;
export const selectStatementLoading = (s: any) => s.payment.statementLoading as boolean;
export const selectStatementError = (s: any) => s.payment.statementError as string | null;

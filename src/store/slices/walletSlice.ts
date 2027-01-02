/* eslint-disable @typescript-eslint/no-explicit-any */
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { apiFetch } from "../../utils/apiFetch";

// ─── Types ──────────────────────────────────────────────────────────────────
export interface WalletEntry {
  id: string;
  date: string;
  orderId: number;
  currency: string;
  type: "DISBURSEMENT";
  description: string;
  amount: string; // Decimal → string (positive credit)
  balanceAfter: string;
}

export interface WalletSummary {
  currency: string;
  availableBalance: string;
  totalReceived: string;
  pendingAmount: string;
  disbursedCount: number;
}

export interface WalletResponse {
  summary: WalletSummary;
  entries: WalletEntry[];
}

// ─── Thunk ──────────────────────────────────────────────────────────────────
export const fetchWallet = createAsyncThunk<
  WalletResponse,
  void,
  { rejectValue: string }
>("wallet/fetch", async (_, { rejectWithValue }) => {
  try {
    const res = await apiFetch("/api/wallet");
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load wallet");
    return data;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// ─── State ──────────────────────────────────────────────────────────────────
interface WalletState {
  wallet: WalletResponse | null;
  loading: boolean;
  error: string | null;
}

const initialState: WalletState = {
  wallet: null,
  loading: false,
  error: null,
};

const walletSlice = createSlice({
  name: "wallet",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchWallet.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWallet.fulfilled, (state, action) => {
        state.loading = false;
        state.wallet = action.payload;
      })
      .addCase(fetchWallet.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Failed to load wallet";
      });
  },
});

export default walletSlice.reducer;

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectWallet = (s: any) => s.wallet.wallet as WalletResponse | null;
export const selectWalletLoading = (s: any) => s.wallet.loading as boolean;
export const selectWalletError = (s: any) => s.wallet.error as string | null;

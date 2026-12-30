/* eslint-disable @typescript-eslint/no-explicit-any */
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { apiFetch } from "../../utils/apiFetch";
import type { RootState } from "../store";

// ─── Types ────────────────────────────────────────────────────────────────────
// Metadata for one personal access token (never the raw value or hash).
export interface PatSummary {
  id: number;
  name: string;
  lastFour: string;
  scope: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

// ─── API Response Types ───────────────────────────────────────────────────────
interface ListTokensResponse {
  message: string;
  tokens: PatSummary[];
}

interface CreateTokenResponse {
  message: string;
  token: string; // the raw PAT — shown ONCE
  pat: PatSummary;
}

interface CreateTokenArgs {
  name?: string;
  expiresInDays?: number;
}

// ─── State ────────────────────────────────────────────────────────────────────
interface TokenState {
  tokens: PatSummary[];
  loading: boolean;
  error: string | null;

  creating: boolean;
  createError: string | null;
  // The one-time raw token value, held in memory only until the reveal modal
  // is dismissed. Never persisted (tokenSlice is not in the persist whitelist).
  newToken: string | null;

  revokingId: number | null;
}

const initialState: TokenState = {
  tokens: [],
  loading: false,
  error: null,

  creating: false,
  createError: null,
  newToken: null,

  revokingId: null,
};

// ─── Thunks ───────────────────────────────────────────────────────────────────
export const fetchTokens = createAsyncThunk<
  ListTokensResponse,
  void,
  { rejectValue: string }
>("token/fetchTokens", async (_, { rejectWithValue }) => {
  try {
    const res = await apiFetch("/api/pat");
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch tokens");
    return data;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

export const createToken = createAsyncThunk<
  CreateTokenResponse,
  CreateTokenArgs,
  { rejectValue: string }
>("token/createToken", async (args, { rejectWithValue }) => {
  try {
    const res = await apiFetch("/api/pat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args ?? {}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create token");
    return data;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

export const revokeToken = createAsyncThunk<
  number, // id that was revoked
  number,
  { rejectValue: string }
>("token/revokeToken", async (id, { rejectWithValue }) => {
  try {
    const res = await apiFetch(`/api/pat/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Failed to revoke token");
    return id;
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

// ─── Slice ────────────────────────────────────────────────────────────────────
const tokenSlice = createSlice({
  name: "token",
  initialState,
  reducers: {
    // Wipe the raw token from memory once the reveal modal is dismissed.
    clearNewToken: (state) => {
      state.newToken = null;
    },
    clearCreateError: (state) => {
      state.createError = null;
    },
  },
  extraReducers: (builder) => {
    // ── List ──
    builder
      .addCase(fetchTokens.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTokens.fulfilled, (state, action) => {
        state.loading = false;
        state.tokens = action.payload.tokens;
      })
      .addCase(fetchTokens.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Something went wrong";
      });

    // ── Create ──
    builder
      .addCase(createToken.pending, (state) => {
        state.creating = true;
        state.createError = null;
      })
      .addCase(createToken.fulfilled, (state, action) => {
        state.creating = false;
        state.newToken = action.payload.token;
        state.tokens.unshift(action.payload.pat);
      })
      .addCase(createToken.rejected, (state, action) => {
        state.creating = false;
        state.createError = action.payload ?? "Something went wrong";
      });

    // ── Revoke ──
    builder
      .addCase(revokeToken.pending, (state, action) => {
        state.revokingId = action.meta.arg;
      })
      .addCase(revokeToken.fulfilled, (state, action) => {
        state.revokingId = null;
        const t = state.tokens.find((x) => x.id === action.payload);
        if (t) t.revokedAt = new Date().toISOString();
      })
      .addCase(revokeToken.rejected, (state, action) => {
        state.revokingId = null;
        state.error = action.payload ?? "Failed to revoke token";
      });
  },
});

export const { clearNewToken, clearCreateError } = tokenSlice.actions;

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectTokens = (s: RootState) => s.token.tokens;
export const selectTokensLoading = (s: RootState) => s.token.loading;
export const selectTokensError = (s: RootState) => s.token.error;
export const selectCreating = (s: RootState) => s.token.creating;
export const selectCreateError = (s: RootState) => s.token.createError;
export const selectNewToken = (s: RootState) => s.token.newToken;
export const selectRevokingId = (s: RootState) => s.token.revokingId;

export default tokenSlice.reducer;

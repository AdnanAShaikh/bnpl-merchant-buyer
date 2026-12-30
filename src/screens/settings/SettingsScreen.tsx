import { useEffect, useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import { toast } from "react-toastify";

import SidebarBuyer from "../../components/SidebarBuyer";
import SidebarMerchant from "../../components/SidebarMerchant";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { selectAuthUser } from "../../store/slices/authSlice";
import {
  fetchTokens,
  createToken,
  revokeToken,
  clearNewToken,
  selectTokens,
  selectTokensLoading,
  selectCreating,
  selectNewToken,
  selectRevokingId,
  type PatSummary,
} from "../../store/slices/tokenSlice";

// The deployed MCP connector endpoint. Overridable via VITE_MCP_URL; update the
// fallback once bnpl-mcp is live on Render.
const MCP_CONNECTOR_URL =
  (import.meta.env.VITE_MCP_URL as string | undefined) ||
  "https://bnpl-mcp.onrender.com/mcp";

const NAVY = "#1a2a4a";

const fmtDate = (d: string | null) =>
  d
    ? new Date(d).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

const tokenStatus = (t: PatSummary): "revoked" | "expired" | "active" => {
  if (t.revokedAt) return "revoked";
  if (t.expiresAt && new Date(t.expiresAt).getTime() < Date.now()) return "expired";
  return "active";
};

// ─── Small copy-to-clipboard button ───────────────────────────────────────────
const CopyButton = ({ value, label }: { value: string; label: string }) => (
  <button
    type="button"
    onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        toast.success(`${label} copied`);
      } catch {
        toast.error("Could not copy — copy it manually");
      }
    }}
    className="flex-shrink-0 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:border-primary hover:text-primary transition-all"
  >
    Copy
  </button>
);

function SettingsScreen() {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectAuthUser);
  const Sidebar = authUser?.role === "MERCHANT" ? SidebarMerchant : SidebarBuyer;

  const tokens = useAppSelector(selectTokens);
  const loading = useAppSelector(selectTokensLoading);
  const creating = useAppSelector(selectCreating);
  const newToken = useAppSelector(selectNewToken);
  const revokingId = useAppSelector(selectRevokingId);

  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<PatSummary | null>(null);

  useEffect(() => {
    dispatch(fetchTokens());
  }, [dispatch]);

  const handleGenerate = async () => {
    const res = await dispatch(
      createToken({
        name: name.trim() || undefined,
        expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
      }),
    );
    if (createToken.rejected.match(res)) {
      toast.error(res.payload || "Failed to create token");
    } else {
      setName("");
      setExpiresInDays("");
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    const target = revokeTarget;
    setRevokeTarget(null);
    const res = await dispatch(revokeToken(target.id));
    if (revokeToken.rejected.match(res)) {
      toast.error(res.payload || "Failed to revoke token");
    } else {
      toast.success("Token revoked");
    }
  };

  return (
    <Sidebar>
      <div className="max-w-4xl mx-auto">
        <h1 className="text-xl sm:text-2xl font-bold text-primary mb-1">Settings</h1>
        <p className="text-sm text-gray-400 mb-6">
          Manage your account integrations.
        </p>

        {/* ── Connect to Claude card ── */}
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Card header */}
          <div className="px-6 py-5 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: NAVY }}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-primary">Connect to Claude</h2>
                <p className="text-xs text-gray-400">
                  Ask Claude about your account in chat — no need to open this app.
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-5 space-y-8">
            {/* Intro / reassurance */}
            <p className="text-sm text-gray-600 leading-relaxed">
              Generate a personal access token and add it to Claude as a custom
              connector. Claude can then <strong>read</strong> your orders,
              products and profile to answer your questions. Tokens are{" "}
              <strong>read-only</strong> — Claude can never change or delete
              anything, and a token identifies only you. Keep it secret; anyone
              with it can read your data until you revoke it.
            </p>

            {/* ── 1. Generate ── */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">1. Generate a token</h3>
              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Name (optional)
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. My laptop"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="w-full sm:w-44">
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Expires in days (optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                    placeholder="Never"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {creating ? "Generating…" : "Generate token"}
                </button>
              </div>
            </div>

            {/* ── 2. Setup guide ── */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">
                2. Add the connector in Claude
              </h3>
              <ol className="text-sm text-gray-600 space-y-2 mb-4 list-decimal list-inside">
                <li>In Claude, open <strong>Settings → Connectors</strong>.</li>
                <li>Click <strong>Add custom connector</strong>.</li>
                <li>Paste the URL below, and add the <strong>Authorization</strong> request header.</li>
              </ol>

              <div className="space-y-2">
                <div>
                  <span className="block text-xs font-semibold text-gray-500 mb-1">Connector URL</span>
                  <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2.5">
                    <code className="flex-1 text-xs text-gray-700 break-all">{MCP_CONNECTOR_URL}</code>
                    <CopyButton value={MCP_CONNECTOR_URL} label="URL" />
                  </div>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-gray-500 mb-1">
                    Request header (use the token from step 1)
                  </span>
                  <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2.5">
                    <code className="flex-1 text-xs text-gray-700 break-all">
                      Authorization: Bearer &lt;your token&gt;
                    </code>
                    <CopyButton value="Authorization" label="Header name" />
                  </div>
                </div>
              </div>
            </div>

            {/* ── 3. Existing tokens ── */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">Your tokens</h3>
              {loading ? (
                <p className="text-sm text-gray-400">Loading…</p>
              ) : tokens.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No tokens yet. Generate one above to get started.
                </p>
              ) : (
                <div className="space-y-2">
                  {tokens.map((t) => {
                    const status = tokenStatus(t);
                    const inactive = status !== "active";
                    return (
                      <div
                        key={t.id}
                        className="flex items-center gap-3 border border-gray-100 rounded-xl px-4 py-3"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-primary truncate">
                              {t.name}
                            </span>
                            <span className="text-xs text-gray-400 font-mono">••••{t.lastFour}</span>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                status === "active"
                                  ? "bg-green-50 text-green-600"
                                  : status === "expired"
                                    ? "bg-amber-50 text-amber-600"
                                    : "bg-gray-100 text-gray-400"
                              }`}
                            >
                              {status}
                            </span>
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">
                            Created {fmtDate(t.createdAt)} · Last used{" "}
                            {t.lastUsedAt ? fmtDate(t.lastUsedAt) : "never"} · Expires{" "}
                            {t.expiresAt ? fmtDate(t.expiresAt) : "never"}
                          </p>
                        </div>
                        {!inactive && (
                          <button
                            onClick={() => setRevokeTarget(t)}
                            disabled={revokingId === t.id}
                            className="flex-shrink-0 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-500 hover:bg-red-50 transition-all disabled:opacity-50"
                          >
                            {revokingId === t.id ? "Revoking…" : "Revoke"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ── One-time token reveal modal ── */}
      <Dialog
        open={!!newToken}
        onClose={() => dispatch(clearNewToken())}
        maxWidth="sm"
        fullWidth
        slotProps={{
          backdrop: { sx: { backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(3px)" } },
          paper: { sx: { borderRadius: "20px", boxShadow: "0 20px 60px rgba(0,0,0,0.2)", padding: "8px" } },
        }}
      >
        <DialogContent sx={{ p: "32px 32px 28px" }}>
          <h2 className="text-lg font-bold text-primary text-center mb-1">
            Copy your token now
          </h2>
          <p className="text-sm text-gray-400 text-center mb-5">
            This is the only time it will be shown. If you lose it, revoke it and
            generate a new one.
          </p>

          <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-3 mb-5">
            <code className="flex-1 text-xs text-gray-800 break-all">{newToken}</code>
            {newToken && <CopyButton value={newToken} label="Token" />}
          </div>

          <button
            onClick={() => dispatch(clearNewToken())}
            className="w-full py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:opacity-90 active:scale-[0.98] transition-all"
          >
            Done
          </button>
        </DialogContent>
      </Dialog>

      {/* ── Revoke confirm dialog ── */}
      <Dialog
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          backdrop: { sx: { backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(3px)" } },
          paper: { sx: { borderRadius: "20px", boxShadow: "0 20px 60px rgba(0,0,0,0.2)", padding: "8px" } },
        }}
      >
        <DialogContent sx={{ p: "32px 32px 28px" }}>
          <h2 className="text-lg font-bold text-primary text-center mb-1">Revoke token</h2>
          <p className="text-sm text-gray-400 text-center mb-7">
            Revoke <strong>{revokeTarget?.name}</strong> (••••{revokeTarget?.lastFour})?
            Any Claude connector using it will stop working immediately.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setRevokeTarget(null)}
              className="flex-1 py-2.5 rounded-xl border-2 border-gray-200 text-gray-600 font-semibold text-sm hover:border-primary hover:text-primary transition-all"
            >
              Cancel
            </button>
            <button
              onClick={confirmRevoke}
              className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 active:scale-[0.98] text-white font-semibold text-sm transition-all"
            >
              Revoke
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}

export default SettingsScreen;

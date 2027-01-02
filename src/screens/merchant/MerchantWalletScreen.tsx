/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import SidebarMerchant from "../../components/SidebarMerchant";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  fetchWallet,
  selectWallet,
  selectWalletLoading,
  selectWalletError,
} from "../../store/slices/walletSlice";

const money = (v: string | number | null | undefined, currency = "SAR") =>
  v == null
    ? "—"
    : `${currency} ${Number(v).toLocaleString("en-SA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const MerchantWalletScreen = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const wallet = useAppSelector(selectWallet);
  const loading = useAppSelector(selectWalletLoading);
  const error = useAppSelector(selectWalletError);

  useEffect(() => {
    dispatch(fetchWallet());
  }, [dispatch]);

  const cur = wallet?.summary.currency ?? "SAR";

  return (
    <SidebarMerchant>
      <div className="max-w-[1060px] flex flex-col gap-4">
        <div className="mb-2">
          <h1 className="text-xl font-bold text-primary">Wallet</h1>
          <p className="text-sm text-gray-400 mt-1">
            Payouts you've received from the platform for financed orders.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : error ? (
          <p className="text-sm text-red-500">{error}</p>
        ) : !wallet ? null : (
          <>
            {/* ── Balance + summary tiles ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border border-gray-100 px-7 py-6 sm:col-span-1">
                <p className="text-xs text-gray-400 mb-1">Available balance</p>
                <p className="text-3xl font-bold text-primary">
                  {money(wallet.summary.availableBalance, cur)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 px-7 py-6">
                <p className="text-xs text-gray-400 mb-1">Pending disbursement</p>
                <p className="text-xl font-bold text-[#1a2a4a]">
                  {money(wallet.summary.pendingAmount, cur)}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Approved orders awaiting activation
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 px-7 py-6">
                <p className="text-xs text-gray-400 mb-1">Orders paid out</p>
                <p className="text-xl font-bold text-[#1a2a4a]">
                  {wallet.summary.disbursedCount}
                </p>
              </div>
            </div>

            {/* ── Transactions ── */}
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <p className="text-lg font-bold text-primary px-7 pt-6 pb-4">
                Recent transactions
              </p>

              {wallet.entries.length === 0 ? (
                <p className="text-sm text-gray-500 px-7 pb-8">
                  No payouts yet. When an order you fulfil becomes active, its
                  payout will appear here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs text-gray-400 border-b border-gray-100">
                        <th className="px-7 py-3 font-semibold">Date</th>
                        <th className="px-7 py-3 font-semibold">Description</th>
                        <th className="px-7 py-3 font-semibold">Order</th>
                        <th className="px-7 py-3 font-semibold text-right">
                          Amount
                        </th>
                        <th className="px-7 py-3 font-semibold text-right">
                          Balance
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {wallet.entries.map((e) => (
                        <tr
                          key={e.id}
                          className="border-b border-gray-50 last:border-0"
                        >
                          <td className="px-7 py-4 whitespace-nowrap text-gray-500">
                            {formatDate(e.date)}
                          </td>
                          <td className="px-7 py-4 text-[#1a2a4a]">
                            <span className="flex items-center gap-2">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {e.description}
                            </span>
                          </td>
                          <td className="px-7 py-4">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/merchant/order/${e.orderId}`)
                              }
                              className="text-xs font-semibold text-blue-600 underline cursor-pointer hover:text-blue-700"
                            >
                              #{e.orderId}
                            </button>
                          </td>
                          <td className="px-7 py-4 text-right font-semibold text-emerald-600 whitespace-nowrap">
                            + {money(e.amount, e.currency)}
                          </td>
                          <td className="px-7 py-4 text-right text-gray-500 whitespace-nowrap">
                            {money(e.balanceAfter, e.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </SidebarMerchant>
  );
};

export default MerchantWalletScreen;

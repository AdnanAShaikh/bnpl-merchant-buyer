/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import SidebarBuyer from "../../../components/SidebarBuyer";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import {
  fetchPaymentsOverview,
  fetchStatement,
  startInstallmentCheckout,
  selectOverview,
  selectOverviewLoading,
  selectOverviewError,
  selectCheckoutLoading,
  selectStatement,
  selectStatementLoading,
  selectStatementError,
} from "../../../store/slices/paymentSlice";

const money = (v: string | number | null | undefined, currency = "SAR") =>
  v == null
    ? "—"
    : `${currency} ${Number(v).toLocaleString("en-SA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const signedMoney = (v: string, currency = "SAR") => {
  const n = Number(v);
  const abs = Math.abs(n).toLocaleString("en-SA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? "−" : "+"}${currency} ${abs}`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

type Tab = "due" | "statement";

const BuyerPaymentsScreen = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("due");

  const overview = useAppSelector(selectOverview);
  const loading = useAppSelector(selectOverviewLoading);
  const error = useAppSelector(selectOverviewError);
  const checkoutLoading = useAppSelector(selectCheckoutLoading);

  const statement = useAppSelector(selectStatement);
  const statementLoading = useAppSelector(selectStatementLoading);
  const statementError = useAppSelector(selectStatementError);

  useEffect(() => {
    dispatch(fetchPaymentsOverview());
  }, [dispatch]);

  useEffect(() => {
    if (tab === "statement" && !statement) dispatch(fetchStatement());
  }, [tab, statement, dispatch]);

  const handlePayNext = async (installmentId: number) => {
    const result = await dispatch(startInstallmentCheckout({ installmentId }));
    if (startInstallmentCheckout.fulfilled.match(result)) {
      window.location.href = result.payload.url;
    } else {
      toast.error((result.payload as string) || "Could not start payment");
    }
  };

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
        tab === id
          ? "bg-primary text-white"
          : "text-gray-500 hover:text-primary hover:bg-gray-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <SidebarBuyer>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-primary">Payments</h1>
        <p className="text-sm text-gray-400 mt-1">
          What's left to pay, and your full account history.
        </p>
      </div>

      <div className="flex items-center gap-2 mb-6">
        {tabBtn("due", "Due")}
        {tabBtn("statement", "Statement")}
      </div>

      {tab === "due" ? (
        loading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : error ? (
          <p className="text-sm text-red-500">{error}</p>
        ) : overview.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
            <p className="text-sm text-gray-500">
              You have no active financings to pay right now.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {overview.map((row) => {
              const cur = row.summary.currency;
              const nextId = row.summary.nextDueId;
              return (
                <div
                  key={row.order.id}
                  className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-[#1a2a4a]">
                        Order {row.order.orderRef}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {row.summary.paidCount} / {row.summary.totalCount}{" "}
                        installments paid
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400">Remaining</p>
                      <p className="text-lg font-bold text-primary">
                        {money(row.summary.remainingAmount, cur)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => navigate(`/buyer/order/${row.order.id}`)}
                      className="text-xs font-semibold text-blue-600 underline cursor-pointer hover:text-blue-700"
                    >
                      View schedule
                    </button>

                    {row.summary.totalCount === 0 ? (
                      <span className="text-xs font-semibold px-3 py-2 rounded-lg bg-gray-100 text-gray-500">
                        Schedule not ready
                      </span>
                    ) : nextId ? (
                      <button
                        type="button"
                        onClick={() => handlePayNext(nextId)}
                        disabled={checkoutLoading}
                        className="text-xs font-bold px-4 py-2 rounded-lg bg-primary text-white hover:opacity-90 transition disabled:opacity-50"
                      >
                        {checkoutLoading ? "Starting…" : "Pay next installment"}
                      </button>
                    ) : (
                      <span className="text-xs font-bold px-3 py-2 rounded-lg bg-emerald-100 text-emerald-700">
                        Fully paid
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : statementLoading ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : statementError ? (
        <p className="text-sm text-red-500">{statementError}</p>
      ) : !statement || statement.entries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
          <p className="text-sm text-gray-500">
            No account activity yet. Your financings and payments will appear here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Summary tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: "Total financed", value: statement.summary.totalFinanced },
              { label: "Total paid", value: statement.summary.totalPaid },
              {
                label: "Outstanding",
                value: statement.summary.totalOutstanding,
                strong: true,
              },
            ].map((t) => (
              <div
                key={t.label}
                className="bg-white rounded-2xl border border-gray-100 p-5"
              >
                <p className="text-xs text-gray-400">{t.label}</p>
                <p
                  className={`mt-1 font-bold ${
                    t.strong ? "text-lg text-primary" : "text-base text-[#1a2a4a]"
                  }`}
                >
                  {money(t.value, statement.summary.currency)}
                </p>
              </div>
            ))}
          </div>

          {/* Ledger */}
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Description</th>
                    <th className="px-5 py-3 font-semibold">Order</th>
                    <th className="px-5 py-3 font-semibold text-right">Amount</th>
                    <th className="px-5 py-3 font-semibold text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.entries.map((e) => (
                    <tr
                      key={e.id}
                      className="border-b border-gray-50 last:border-0"
                    >
                      <td className="px-5 py-3 whitespace-nowrap text-gray-500">
                        {formatDate(e.date)}
                      </td>
                      <td className="px-5 py-3 text-[#1a2a4a]">
                        <span className="flex items-center gap-2">
                          <span
                            className={`inline-block w-1.5 h-1.5 rounded-full ${
                              e.type === "PAYMENT"
                                ? "bg-emerald-500"
                                : "bg-amber-500"
                            }`}
                          />
                          {e.description}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/buyer/order/${e.orderId}`)}
                          className="text-xs font-semibold text-blue-600 underline cursor-pointer hover:text-blue-700"
                        >
                          {e.orderRef}
                        </button>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-semibold whitespace-nowrap ${
                          e.type === "PAYMENT"
                            ? "text-emerald-600"
                            : "text-[#1a2a4a]"
                        }`}
                      >
                        {signedMoney(e.amount, e.currency)}
                      </td>
                      <td className="px-5 py-3 text-right text-gray-500 whitespace-nowrap">
                        {money(e.balanceAfter, e.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </SidebarBuyer>
  );
};

export default BuyerPaymentsScreen;

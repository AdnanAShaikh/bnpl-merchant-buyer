/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { toast } from "react-toastify";
import {
  fetchOrderSchedule,
  startInstallmentCheckout,
  clearSchedule,
  selectSchedule,
  selectScheduleLoading,
  selectScheduleError,
  selectCheckoutLoading,
} from "../store/slices/paymentSlice";

const money = (v: string | number | null | undefined, currency = "SAR") =>
  v == null
    ? "—"
    : `${currency} ${Number(v).toLocaleString("en-SA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const dateFmt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-SA", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

export const RepaymentSchedule = ({ orderId }: { orderId: number }) => {
  const dispatch = useAppDispatch();
  const schedule = useAppSelector(selectSchedule);
  const loading = useAppSelector(selectScheduleLoading);
  const error = useAppSelector(selectScheduleError);
  const checkoutLoading = useAppSelector(selectCheckoutLoading);

  useEffect(() => {
    dispatch(fetchOrderSchedule({ orderId }));
    return () => {
      dispatch(clearSchedule());
    };
  }, [dispatch, orderId]);

  const handlePay = async (installmentId: number) => {
    const result = await dispatch(startInstallmentCheckout({ installmentId }));
    if (startInstallmentCheckout.fulfilled.match(result)) {
      // Hand off to Stripe Checkout (test mode).
      window.location.href = result.payload.url;
    } else {
      toast.error((result.payload as string) || "Could not start payment");
    }
  };

  if (loading) {
    return <p className="text-sm text-gray-400">Loading repayment schedule…</p>;
  }
  if (error) {
    return <p className="text-sm text-red-500">{error}</p>;
  }
  if (!schedule || schedule.installments.length === 0) {
    return (
      <p className="text-sm text-gray-400">
        The repayment schedule will appear once this order is active.
      </p>
    );
  }

  const { summary, installments } = schedule;
  const cur = summary.currency;

  return (
    <div className="flex flex-col gap-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="border border-gray-100 rounded-xl px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium">Remaining</p>
          <p className="text-sm font-bold text-[#1a2a4a] mt-0.5">
            {money(summary.remainingAmount, cur)}
          </p>
        </div>
        <div className="border border-gray-100 rounded-xl px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium">Paid</p>
          <p className="text-sm font-bold text-emerald-700 mt-0.5">
            {money(summary.paidAmount, cur)}
          </p>
        </div>
        <div className="border border-gray-100 rounded-xl px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium">Installments</p>
          <p className="text-sm font-bold text-[#1a2a4a] mt-0.5">
            {summary.paidCount} / {summary.totalCount} paid
          </p>
        </div>
      </div>

      {/* Schedule rows */}
      <div className="flex flex-col divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
        {installments.map((it) => {
          const isNext = it.id === summary.nextDueId;
          return (
            <div
              key={it.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-gray-800">
                  Installment {it.sequence}
                </span>
                <span className="text-xs text-gray-400">
                  Due {dateFmt(it.dueDate)}
                  {it.status === "DUE" && it.isOverdue && (
                    <span className="ml-2 text-red-500 font-semibold">
                      Overdue {it.daysOverdue}d
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-gray-800">
                  {money(it.amount, cur)}
                </span>

                {it.status === "PAID" ? (
                  <span className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                    Paid
                  </span>
                ) : isNext ? (
                  <button
                    type="button"
                    onClick={() => handlePay(it.id)}
                    disabled={checkoutLoading}
                    className="text-xs font-bold px-4 py-1.5 rounded-lg bg-primary text-white hover:opacity-90 transition disabled:opacity-50"
                  >
                    {checkoutLoading ? "Starting…" : "Pay now"}
                  </button>
                ) : (
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-gray-100 text-gray-500">
                    Due
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-gray-400">
        Installments are paid in order; you can pay the next one early. Amounts
        are fixed — no interest or late fees are ever added.
      </p>
    </div>
  );
};

export default RepaymentSchedule;

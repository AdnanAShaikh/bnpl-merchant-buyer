/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import SidebarBuyer from "../../components/SidebarBuyer";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  fetchMyBuyerProfile,
  selectBuyerProfile,
} from "../../store/slices/authSlice";
import {
  fetchMyOrders,
  selectMyOrders,
  selectMyOrdersLoading,
  type Order,
} from "../../store/slices/orderSlice";
import {
  fetchStatement,
  fetchPaymentsOverview,
  startInstallmentCheckout,
  selectStatement,
  selectStatementLoading,
  selectOverview,
  selectCheckoutLoading,
} from "../../store/slices/paymentSlice";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  "SAR " + n.toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const lastMonths = (count: number) => {
  const out: { key: string; label: string }[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = count - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({
      key: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`,
      label: m.toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
    });
  }
  return out;
};

const monthKeyOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

type ChartTab = "Order Value" | "Order Count" | "Payments";

// ─── Credit limit card ──────────────────────────────────────────────────────
const CreditLimitCard = ({
  creditLimit,
  utilised,
}: {
  creditLimit: number;
  utilised: number;
}) => {
  const hasLimit = creditLimit > 0;
  const available = hasLimit ? Math.max(creditLimit - utilised, 0) : 0;
  const pct = hasLimit ? Math.min(Math.round((utilised / creditLimit) * 100), 100) : 0;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm text-gray-500">Available Credit Limit</p>
      </div>
      <p className="text-2xl font-bold text-primary mb-4">
        {hasLimit ? fmt(available) : "Not set"}
      </p>

      <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden mb-2">
        <div
          className="h-full rounded-full bg-[#e8a020] transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">Credit Utilised / Total Credit Limit</p>
        <p className="text-xs font-semibold text-gray-600">
          {hasLimit ? `${fmt(utilised)} / ${fmt(creditLimit)}` : "—"}
        </p>
      </div>
    </div>
  );
};

const StatTile = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-white rounded-2xl border border-gray-100 p-5 flex-1">
    <p className="text-sm text-gray-500 mb-2">{label}</p>
    <p className="text-xl font-bold text-primary">{value}</p>
  </div>
);

const ChartTabs = ({
  active,
  onChange,
}: {
  active: ChartTab;
  onChange: (v: ChartTab) => void;
}) => {
  const tabs: ChartTab[] = ["Order Value", "Order Count", "Payments"];
  return (
    <div className="flex border border-gray-200 rounded-full overflow-hidden w-fit">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`px-5 py-2 text-sm font-semibold transition-all duration-200 ${
            active === t ? "bg-[#e8a020] text-white" : "bg-white text-gray-500 hover:text-primary"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
};

const OrdersChartCard = ({
  orders,
  paymentEvents,
}: {
  orders: Order[];
  paymentEvents: { date: string; amount: string }[];
}) => {
  const [tab, setTab] = useState<ChartTab>("Order Value");

  const data = useMemo(() => {
    const months = lastMonths(12);
    const valueByMonth: Record<string, number> = {};
    const countByMonth: Record<string, number> = {};
    const payByMonth: Record<string, number> = {};

    for (const o of orders) {
      const k = monthKeyOf(o.createdAt);
      valueByMonth[k] = (valueByMonth[k] ?? 0) + Number(o.totalAmount);
      countByMonth[k] = (countByMonth[k] ?? 0) + 1;
    }
    for (const e of paymentEvents) {
      const k = monthKeyOf(e.date);
      payByMonth[k] = (payByMonth[k] ?? 0) + Math.abs(Number(e.amount));
    }

    return months.map((m) => ({
      month: m.label,
      value:
        tab === "Order Value"
          ? valueByMonth[m.key] ?? 0
          : tab === "Order Count"
            ? countByMonth[m.key] ?? 0
            : payByMonth[m.key] ?? 0,
    }));
  }, [orders, paymentEvents, tab]);

  const isCurrency = tab !== "Order Count";

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="mb-4">
        <ChartTabs active={tab} onChange={setTab} />
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1a3a6a" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#1a3a6a" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 10, fill: "#9CA3AF" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => (isCurrency && v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #E5E7EB", fontSize: 12 }}
            formatter={(value) => [
              typeof value === "number" ? (isCurrency ? fmt(value) : String(value)) : value,
              tab,
            ]}
          />
          <Area type="monotone" dataKey="value" stroke="#1a3a6a" strokeWidth={2} fill="url(#areaGrad)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

const RepaymentsSummaryCard = ({
  totalPaid,
  outstanding,
  paidPct,
  paymentsMade,
  remainingPayments,
  grid,
}: {
  totalPaid: number;
  outstanding: number;
  paidPct: number;
  paymentsMade: number;
  remainingPayments: number;
  grid: { label: string; value: string }[];
}) => {
  const donut = [
    { name: "Paid", value: paidPct || 0.01, color: "#1a3a6a" },
    { name: "Outstanding", value: 100 - (paidPct || 0.01), color: "#E5E7EB" },
  ];
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <p className="text-sm font-semibold text-gray-600 mb-4">Repayments Summary</p>

      <div className="flex items-center gap-5 mb-5">
        <div className="relative w-[120px] h-[120px] flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={donut}
                cx="50%"
                cy="50%"
                innerRadius={38}
                outerRadius={54}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                strokeWidth={0}
              >
                {donut.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[15px] font-bold text-[#1a2a4a] leading-none">{paidPct}%</span>
            <span className="text-[10px] text-gray-400 mt-0.5">Paid</span>
          </div>
        </div>

        <div className="flex flex-col gap-3 flex-1">
          <div>
            <div className="w-5 h-1 bg-[#1a3a6a] rounded mb-1" />
            <p className="text-xs text-gray-400">Total Paid Amount</p>
            <p className="text-base font-bold text-primary">{fmt(totalPaid)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Outstanding Amount</p>
            <p className="text-base font-bold text-primary">{fmt(outstanding)}</p>
          </div>
        </div>
      </div>

      <div className="flex justify-between py-3 border-t border-b border-gray-100 mb-4">
        <p className="text-sm text-gray-500">
          <span className="font-bold text-primary text-base mr-1">{paymentsMade}</span>
          Payments Made
        </p>
        <p className="text-sm text-gray-500">
          <span className="font-bold text-primary text-base mr-1">{remainingPayments}</span>
          Remaining
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {grid.map((item) => (
          <div key={item.label}>
            <p className="text-xs font-semibold text-gray-400 mb-1">{item.label}</p>
            <p className="text-base font-bold text-primary">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

type Upcoming = {
  orderId: number;
  orderRef: string;
  amount: string;
  dueDate: string;
  installmentId: number;
  overdue: boolean;
};

const UpcomingPaymentsCard = ({
  rows,
  onPay,
  paying,
}: {
  rows: Upcoming[];
  onPay: (installmentId: number) => void;
  paying: boolean;
}) => (
  <div className="bg-white rounded-2xl border border-gray-100 p-5">
    <p className="text-sm font-semibold text-gray-600 mb-4">Upcoming Payments</p>

    <div className="grid grid-cols-[1fr_2fr_auto] gap-3 bg-gray-50 rounded-xl px-4 py-2.5 mb-2">
      <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Order</p>
      <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Next Payment</p>
      <p />
    </div>

    {rows.length === 0 ? (
      <p className="text-center text-xs text-gray-300 py-6">No upcoming payments</p>
    ) : (
      <div className="flex flex-col gap-1">
        {rows.map((p) => (
          <div
            key={p.installmentId}
            className="grid grid-cols-[1fr_2fr_auto] gap-3 items-center px-4 py-3 border-b border-gray-50 last:border-0"
          >
            <p className="text-sm font-semibold text-blue-600">#{p.orderId}</p>
            <div>
              <p className="text-sm font-bold text-primary">{fmt(Number(p.amount))}</p>
              <p className={`text-xs ${p.overdue ? "text-red-500 font-semibold" : "text-gray-400"}`}>
                {p.overdue ? "Overdue — " : "Due "} {formatDate(p.dueDate)}
              </p>
            </div>
            <button
              onClick={() => onPay(p.installmentId)}
              disabled={paying}
              className="bg-primary hover:bg-[#243a64] active:scale-[0.97] text-white text-xs font-bold px-4 py-2 rounded-lg transition-all duration-200 whitespace-nowrap disabled:opacity-50"
            >
              Pay Now
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);

// ─── Skeleton (first load) ────────────────────────────────────────────────────
const Box = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
);

const DashboardSkeleton = () => (
  <div className="flex gap-5">
    <div className="flex-1 min-w-0 flex flex-col gap-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <Box className="h-4 w-40 mb-2" />
        <Box className="h-7 w-32 mb-4" />
        <Box className="h-3 w-full" />
      </div>
      <div className="flex gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 flex-1">
            <Box className="h-4 w-28 mb-2" />
            <Box className="h-6 w-24" />
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <Box className="h-9 w-64 mb-4 rounded-full" />
        <Box className="h-[250px] w-full" />
      </div>
    </div>
    <div className="w-[380px] flex-shrink-0 flex flex-col gap-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <Box className="h-4 w-40 mb-4" />
        <div className="flex gap-5 mb-5">
          <Box className="h-[120px] w-[120px] rounded-full" />
          <div className="flex-1 flex flex-col gap-3">
            <Box className="h-5 w-full" />
            <Box className="h-5 w-full" />
          </div>
        </div>
        <Box className="h-16 w-full" />
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <Box className="h-4 w-36 mb-4" />
        <Box className="h-28 w-full" />
      </div>
    </div>
  </div>
);

// ─── Main Screen ──────────────────────────────────────────────────────────────
const BuyerDashboardScreen = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const profile = useAppSelector(selectBuyerProfile);
  const orders = useAppSelector(selectMyOrders) as Order[];
  const statement = useAppSelector(selectStatement);
  const overview = useAppSelector(selectOverview);
  const paying = useAppSelector(selectCheckoutLoading);

  const ordersLoading = useAppSelector(selectMyOrdersLoading);
  const statementLoading = useAppSelector(selectStatementLoading);

  useEffect(() => {
    dispatch(fetchMyBuyerProfile());
    dispatch(fetchMyOrders());
    dispatch(fetchStatement());
    dispatch(fetchPaymentsOverview());
  }, [dispatch]);

  // Skeleton only on the first load, before any data has arrived.
  const loading =
    (ordersLoading || statementLoading) && orders.length === 0 && !statement;

  const creditLimit = Number(profile?.creditLimit ?? 0);
  const outstanding = Number(statement?.summary.totalOutstanding ?? 0);
  const totalPaid = Number(statement?.summary.totalPaid ?? 0);
  const totalFinanced = Number(statement?.summary.totalFinanced ?? 0);
  const paidPct = totalFinanced > 0 ? Math.round((totalPaid / totalFinanced) * 100) : 0;

  const totalOrders = orders.length;
  const avgOrderValue = orders.length
    ? orders.reduce((s, o) => s + Number(o.totalAmount), 0) / orders.length
    : 0;

  const paymentsMade = (statement?.entries ?? []).filter((e) => e.type === "PAYMENT").length;

  const remainingPayments = overview.reduce(
    (s, r) => s + (r.summary.totalCount - r.summary.paidCount),
    0,
  );
  const overdueCount = overview.reduce(
    (s, r) => s + r.installments.filter((it) => it.isOverdue).length,
    0,
  );
  const activeCount = orders.filter((o) => o.status === "ACTIVE").length;
  const completedCount = orders.filter((o) => o.status === "COMPLETED").length;

  const upcoming: Upcoming[] = useMemo(() => {
    const rows: Upcoming[] = [];
    for (const r of overview) {
      const id = r.summary.nextDueId;
      if (!id) continue;
      const it = r.installments.find((x) => x.id === id);
      if (!it) continue;
      rows.push({
        orderId: r.order.id,
        orderRef: r.order.orderRef,
        amount: it.amount,
        dueDate: it.dueDate,
        installmentId: it.id,
        overdue: it.isOverdue,
      });
    }
    // Soonest / most overdue first.
    return rows.sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    );
  }, [overview]);

  const handlePay = async (installmentId: number) => {
    const result = await dispatch(startInstallmentCheckout({ installmentId }));
    if (startInstallmentCheckout.fulfilled.match(result)) {
      window.location.href = result.payload.url;
    } else {
      toast.error((result.payload as string) || "Could not start payment");
    }
  };

  if (loading) {
    return (
      <SidebarBuyer>
        <DashboardSkeleton />
      </SidebarBuyer>
    );
  }

  return (
    <SidebarBuyer>
      <div className="flex gap-5">
        {/* Left column */}
        <div className="flex-1 min-w-0 flex flex-col gap-4">
          <CreditLimitCard creditLimit={creditLimit} utilised={outstanding} />

          <div className="flex gap-4">
            <StatTile label="Total Orders" value={String(totalOrders)} />
            <StatTile label="Avg Order Value" value={fmt(avgOrderValue)} />
          </div>

          <OrdersChartCard orders={orders} paymentEvents={statement?.entries ?? []} />
        </div>

        {/* Right column */}
        <div className="w-[380px] flex-shrink-0 flex flex-col gap-4">
          <RepaymentsSummaryCard
            totalPaid={totalPaid}
            outstanding={outstanding}
            paidPct={paidPct}
            paymentsMade={paymentsMade}
            remainingPayments={remainingPayments}
            grid={[
              { label: "Total Financed", value: fmt(totalFinanced) },
              { label: "Active Financings", value: String(activeCount) },
              { label: "Completed Orders", value: String(completedCount) },
              { label: "Overdue Installments", value: String(overdueCount) },
            ]}
          />
          <UpcomingPaymentsCard rows={upcoming} onPay={handlePay} paying={paying} />
          <button
            onClick={() => navigate("/buyer/payments")}
            className="text-sm font-semibold text-blue-600 underline cursor-pointer hover:text-blue-700 self-start"
          >
            View all payments
          </button>
        </div>
      </div>
    </SidebarBuyer>
  );
};

export default BuyerDashboardScreen;

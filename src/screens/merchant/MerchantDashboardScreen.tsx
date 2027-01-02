/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import SidebarMerchant from "../../components/SidebarMerchant";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  fetchMyOrders,
  selectMyOrders,
  selectMyOrdersLoading,
  type Order,
} from "../../store/slices/orderSlice";
import {
  fetchWallet,
  selectWallet,
  selectWalletLoading,
} from "../../store/slices/walletSlice";
import {
  fetchMyBuyers,
  selectMyBuyers,
  selectMyBuyersLoading,
} from "../../store/slices/merchantSlice";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  "SAR " + n.toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtK = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

// Orders that represent live financing (merchant has been/will be paid).
const FINANCED = ["ACTIVE", "COMPLETED", "DEFAULTED"];

// Build the last `count` months as { key: "YYYY-MM", label: "MMM YYYY" }.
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

type ChartTab = "Order Value" | "Order Count" | "Payouts";

// ─── Sub-components ───────────────────────────────────────────────────────────
const StatTiles = ({
  totalSales,
  totalReceived,
  pending,
  avgOrderValue,
}: {
  totalSales: number;
  totalReceived: number;
  pending: number;
  avgOrderValue: number;
}) => (
  <div className="bg-white rounded-2xl border border-gray-100 px-6 py-5 flex gap-8 flex-wrap">
    {[
      { label: "Total sales", value: fmt(totalSales) },
      { label: "Payouts received", value: fmt(totalReceived) },
      { label: "Pending disbursement", value: fmt(pending) },
      { label: "Avg order value", value: fmt(avgOrderValue) },
    ].map((s, i) => (
      <React.Fragment key={s.label}>
        {i > 0 && <div className="w-px bg-gray-100 self-stretch" />}
        <div className="flex flex-col gap-1 min-w-[140px]">
          <p className="text-sm text-gray-500">{s.label}</p>
          <p className="text-xl font-bold text-primary">{s.value}</p>
        </div>
      </React.Fragment>
    ))}
  </div>
);

const ChartTabToggle = ({
  active,
  onChange,
}: {
  active: ChartTab;
  onChange: (v: ChartTab) => void;
}) => {
  const tabs: ChartTab[] = ["Order Value", "Order Count", "Payouts"];
  return (
    <div className="flex border border-gray-200 rounded-full overflow-hidden w-fit">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`px-5 py-2 text-sm font-semibold transition-all duration-200 ${
            active === t ? "bg-[#e8a020] text-white" : "bg-white text-primary hover:bg-gray-50"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
};

const CustomDot = (props: any) => {
  const { cx, cy } = props;
  return <circle cx={cx} cy={cy} r={3} fill="#1a3a6a" stroke="#fff" strokeWidth={1.5} />;
};

const OrdersChartCard = ({
  orders,
  walletEntries,
}: {
  orders: Order[];
  walletEntries: { date: string; amount: string }[];
}) => {
  const [tab, setTab] = useState<ChartTab>("Order Value");

  const data = useMemo(() => {
    const months = lastMonths(12);
    const valueByMonth: Record<string, number> = {};
    const countByMonth: Record<string, number> = {};
    const payoutByMonth: Record<string, number> = {};

    for (const o of orders) {
      const k = monthKeyOf(o.createdAt);
      valueByMonth[k] = (valueByMonth[k] ?? 0) + Number(o.totalAmount);
      countByMonth[k] = (countByMonth[k] ?? 0) + 1;
    }
    for (const e of walletEntries) {
      const k = monthKeyOf(e.date);
      payoutByMonth[k] = (payoutByMonth[k] ?? 0) + Number(e.amount);
    }

    return months.map((m) => ({
      month: m.label,
      value:
        tab === "Order Value"
          ? valueByMonth[m.key] ?? 0
          : tab === "Order Count"
            ? countByMonth[m.key] ?? 0
            : payoutByMonth[m.key] ?? 0,
    }));
  }, [orders, walletEntries, tab]);

  const isCurrency = tab !== "Order Count";

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 flex-1">
      <div className="mb-5">
        <ChartTabToggle active={tab} onChange={setTab} />
      </div>
      <ResponsiveContainer width="100%" height={360}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="merchantGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1a3a6a" stopOpacity={0.1} />
              <stop offset="95%" stopColor="#1a3a6a" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 10, fill: "#9CA3AF" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={isCurrency ? fmtK : (v) => String(v)}
            allowDecimals={!isCurrency ? false : true}
          />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #E5E7EB", fontSize: 12 }}
            formatter={(value) => [
              typeof value === "number" ? (isCurrency ? fmt(value) : String(value)) : value,
              tab,
            ]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#1a3a6a"
            strokeWidth={2}
            fill="url(#merchantGrad)"
            dot={<CustomDot />}
            activeDot={{ r: 5, fill: "#1a3a6a" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

const RightPanel = ({
  orderCount,
  fulfillmentRate,
  metrics,
  onViewOrders,
}: {
  orderCount: number;
  fulfillmentRate: number;
  metrics: { label: string; value: number }[];
  onViewOrders: () => void;
}) => (
  <div className="w-[340px] flex-shrink-0 flex flex-col gap-4">
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-sm text-gray-500 mb-1">Order count</p>
          <p className="text-3xl font-bold text-primary">{orderCount}</p>
        </div>
        <button
          onClick={onViewOrders}
          className="bg-primary hover:bg-[#243a64] active:scale-[0.97] text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all duration-200"
        >
          View Orders
        </button>
      </div>
      <p className="text-sm text-gray-500 mt-1">
        <span className="font-bold text-primary">{fulfillmentRate}%</span> fulfillment rate
      </p>
    </div>

    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <div className="grid grid-cols-2 gap-x-6 gap-y-6">
        {metrics.map((m) => (
          <div key={m.label}>
            <p className="text-sm text-gray-500 mb-1">{m.label}</p>
            <p className="text-2xl font-bold text-primary">{m.value}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ─── Skeleton (first load) ────────────────────────────────────────────────────
const Box = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
);

const DashboardSkeleton = () => (
  <div className="flex flex-col gap-4">
    <div className="bg-white rounded-2xl border border-gray-100 px-6 py-5 flex gap-8">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 min-w-[140px]">
          <Box className="h-4 w-24" />
          <Box className="h-6 w-28" />
        </div>
      ))}
    </div>
    <div className="flex gap-4 items-start">
      <div className="bg-white rounded-2xl border border-gray-100 p-5 flex-1">
        <Box className="h-9 w-64 mb-5 rounded-full" />
        <Box className="h-[360px] w-full" />
      </div>
      <div className="w-[340px] flex-shrink-0 flex flex-col gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <Box className="h-4 w-20 mb-2" />
          <Box className="h-8 w-16" />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-5 grid grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i}>
              <Box className="h-4 w-20 mb-2" />
              <Box className="h-7 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

// ─── Main Screen ──────────────────────────────────────────────────────────────
const MerchantDashboardScreen = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const orders = useAppSelector(selectMyOrders) as Order[];
  const wallet = useAppSelector(selectWallet);
  const buyers = useAppSelector(selectMyBuyers);

  const ordersLoading = useAppSelector(selectMyOrdersLoading);
  const walletLoading = useAppSelector(selectWalletLoading);
  const buyersLoading = useAppSelector(selectMyBuyersLoading);

  useEffect(() => {
    dispatch(fetchMyOrders());
    dispatch(fetchWallet());
    dispatch(fetchMyBuyers());
  }, [dispatch]);

  // Skeleton only on the first load, before any data has arrived.
  const loading =
    (ordersLoading || walletLoading || buyersLoading) &&
    orders.length === 0 &&
    !wallet;

  const stats = useMemo(() => {
    const financed = orders.filter((o) => FINANCED.includes(o.status));
    const totalSales = financed.reduce((s, o) => s + Number(o.totalAmount), 0);
    const avgOrderValue = orders.length
      ? orders.reduce((s, o) => s + Number(o.totalAmount), 0) / orders.length
      : 0;

    const responded = orders.filter((o) => o.merchantConfirmed || o.merchantDeclined);
    const confirmed = orders.filter((o) => o.merchantConfirmed);
    const fulfillmentRate = responded.length
      ? Math.round((confirmed.length / responded.length) * 100)
      : 0;

    const uniqueBuyers =
      buyers.length || new Set(orders.map((o) => o.buyerId)).size;
    const activeCount = orders.filter((o) => o.status === "ACTIVE").length;
    const completedCount = orders.filter((o) => o.status === "COMPLETED").length;
    const awaiting = orders.filter(
      (o) => o.status === "APPROVED" && !o.merchantConfirmed && !o.merchantDeclined,
    ).length;

    return {
      totalSales,
      avgOrderValue,
      fulfillmentRate,
      orderCount: orders.length,
      metrics: [
        { label: "Unique buyers", value: uniqueBuyers },
        { label: "Active orders", value: activeCount },
        { label: "Completed", value: completedCount },
        { label: "Awaiting response", value: awaiting },
      ],
    };
  }, [orders, buyers]);

  const totalReceived = Number(wallet?.summary.totalReceived ?? 0);
  const pending = Number(wallet?.summary.pendingAmount ?? 0);

  if (loading) {
    return (
      <SidebarMerchant>
        <DashboardSkeleton />
      </SidebarMerchant>
    );
  }

  return (
    <SidebarMerchant>
      <div className="flex flex-col gap-4">
        <StatTiles
          totalSales={stats.totalSales}
          totalReceived={totalReceived}
          pending={pending}
          avgOrderValue={stats.avgOrderValue}
        />

        <div className="flex gap-4 items-start">
          <OrdersChartCard orders={orders} walletEntries={wallet?.entries ?? []} />
          <RightPanel
            orderCount={stats.orderCount}
            fulfillmentRate={stats.fulfillmentRate}
            metrics={stats.metrics}
            onViewOrders={() => navigate("/merchant/orders")}
          />
        </div>
      </div>
    </SidebarMerchant>
  );
};

export default MerchantDashboardScreen;

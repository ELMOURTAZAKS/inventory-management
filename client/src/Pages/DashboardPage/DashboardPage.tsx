import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  DollarSign,
  Download,
  Package,
  Search,
  Tags,
  Truck,
} from "lucide-react";
import AreaCharts from "../../Components/AreaCharts/AreaCharts";
import PieCharts from "../../Components/PieCharts/PieCharts";
import RadialBar from "../../Components/RadialBar/RadialBar";
import { LowStockAlert, Stats } from "../../helpers/declarations";
import ItemSkeleton from "../../Components/ItemSkeleton/ItemSkeleton";
import { GetDashboardStats, GetLowStockAlerts } from "../../Services/ChartService";
import NavBar from "../../Components/NavBar/NavBar";

const DashboardPage = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [alerts, setAlerts] = useState<LowStockAlert[]>([]);
  const [alertSearch, setAlertSearch] = useState("");
  const [isLoading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      const [statsRes, alertsRes] = await Promise.all([
        GetDashboardStats(),
        GetLowStockAlerts(10),
      ]);
      setStats(statsRes);
      setAlerts(alertsRes);
      setLoading(false);
    };
    loadDashboard();
  }, []);

  const filteredAlerts = alerts.filter(
    (a) =>
      a.articleName.toLowerCase().includes(alertSearch.toLowerCase()) ||
      a.categoryName.toLowerCase().includes(alertSearch.toLowerCase()) ||
      a.supplierName.toLowerCase().includes(alertSearch.toLowerCase())
  );

  const exportAlertsCsv = () => {
    const headers = [
      "Article",
      "Category",
      "Supplier",
      "Current Qty",
      "Severity",
      "Recommended Reorder Qty",
      "Est. Cost ($)",
    ];
    const rows = filteredAlerts.map((a) => [
      `"${a.articleName}"`,
      `"${a.categoryName}"`,
      `"${a.supplierName}"`,
      a.currentQuantity,
      a.severity,
      a.recommendedReorderQty,
      a.estimatedReorderCost.toFixed(2),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "low-stock-reorder-plan.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      <NavBar />

      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i}>
                <ItemSkeleton isLoading={true} />
              </div>
            ))
          ) : (
            <>
              <KpiCard
                title="Total Articles"
                value={stats?.numberOfArticles ?? 0}
                subtitle={`${stats?.totalUnits ?? 0} total units`}
                icon={<Package className="w-5 h-5 text-cyan-500" />}
                accent="bg-cyan-500/10 border-cyan-500/20"
              />
              <KpiCard
                title="Inventory Value"
                value={`$${(stats?.totalStockValue ?? 0).toLocaleString()}`}
                subtitle="Current valuation"
                icon={<DollarSign className="w-5 h-5 text-emerald-500" />}
                accent="bg-emerald-500/10 border-emerald-500/20"
              />
              <KpiCard
                title="Low / Out of Stock"
                value={stats?.outOfStock ?? 0}
                subtitle="Items ≤ 10 units"
                icon={<AlertTriangle className="w-5 h-5 text-rose-500" />}
                accent="bg-rose-500/10 border-rose-500/20"
              />
              <KpiCard
                title="Suppliers"
                value={stats?.numberOfSuppliers ?? 0}
                subtitle="Active vendors"
                icon={<Truck className="w-5 h-5 text-blue-500" />}
                accent="bg-blue-500/10 border-blue-500/20"
              />
              <KpiCard
                title="Categories"
                value={stats?.numberOfCategorys ?? 0}
                subtitle="Product groups"
                icon={<Tags className="w-5 h-5 text-amber-500" />}
                accent="bg-amber-500/10 border-amber-500/20"
              />
            </>
          )}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">
              Stock Movement Trends
            </h2>
            <AreaCharts />
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <PieCharts />
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <RadialBar />
            </div>
          </div>
        </div>

        {/* Smart Low-Stock Alerts & Reorder Recommendations */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                Smart Reorder Recommendations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Articles at or below 10 units with calculated restock quantities
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={alertSearch}
                  onChange={(e) => setAlertSearch(e.target.value)}
                  placeholder="Filter alerts..."
                  className="pl-9 pr-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <button
                onClick={exportAlertsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-cyan-500 hover:bg-cyan-600 text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All inventory items are above the low-stock threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Article</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Supplier</th>
                    <th className="py-2.5 px-3">Stock</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Suggested Reorder</th>
                    <th className="py-2.5 px-3 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAlerts.map((alert) => (
                    <tr
                      key={alert.articleId}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                        {alert.articleName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {alert.categoryName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {alert.supplierName}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {alert.currentQuantity}
                      </td>
                      <td className="py-2.5 px-3">
                        <SeverityBadge severity={alert.severity} />
                      </td>
                      <td className="py-2.5 px-3 text-cyan-600 dark:text-cyan-400 font-medium">
                        +{alert.recommendedReorderQty} units
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-700 dark:text-slate-200">
                        ${alert.estimatedReorderCost.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-start justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <p className="text-2xl font-bold mt-1 text-slate-900 dark:text-white">
          {value}
        </p>
        <p className="text-[11px] text-slate-400 mt-1">{subtitle}</p>
      </div>
      <div className={`p-2.5 rounded-xl border ${accent}`}>{icon}</div>
    </div>
  );
}

function SeverityBadge({
  severity,
}: {
  severity: "OUT_OF_STOCK" | "CRITICAL" | "LOW";
}) {
  const styles =
    severity === "OUT_OF_STOCK"
      ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
      : severity === "CRITICAL"
      ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
      : "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30";
  const label =
    severity === "OUT_OF_STOCK"
      ? "Out of Stock"
      : severity === "CRITICAL"
      ? "Critical"
      : "Low";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles}`}
    >
      {label}
    </span>
  );
}

export default DashboardPage;

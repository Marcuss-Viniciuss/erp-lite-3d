import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDownToLine, Loader2, PackageSearch, Search } from "lucide-react";
import { api, brl } from "../lib/api.js";

const statusLabels = { pending: "Pendente", shipped: "Enviado", cancelled: "Cancelado" };
const statusStyles = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  shipped: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  cancelled: "bg-rose-50 text-rose-800 ring-rose-200",
};
const dateLabel = (value) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function Metric({ label, value, tone }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className={"mt-2 text-2xl font-semibold tabular-nums " + (tone || "text-slate-900")}>{value}</p></div>;
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/orders?limit=1000").then(setOrders).catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => (orders ?? []).filter((order) => {
    const statusMatches = status === "all" || order.fulfillment_status === status;
    const searchable = [order.order_sn, order.buyer_name, order.tracking_no, ...(order.items ?? []).map((item) => item.sku + " " + item.name)].join(" ").toLocaleLowerCase("pt-BR");
    return statusMatches && searchable.includes(query.toLocaleLowerCase("pt-BR"));
  }), [orders, status, query]);

  const active = (orders ?? []).filter((order) => order.fulfillment_status !== "cancelled");
  const gross = active.reduce((sum, order) => sum + Number(order.gross_revenue || 0), 0);
  const profit = active.reduce((sum, order) => sum + Number(order.net_profit || 0), 0);
  const pending = (orders ?? []).filter((order) => order.fulfillment_status === "pending").length;
  const missingBom = (orders ?? []).filter((order) => !order.cost_complete && order.fulfillment_status !== "cancelled").length;

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Vendas</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Pedidos</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">Acompanhe faturamento, margem e andamento dos pedidos importados.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <ArrowDownToLine className="h-3.5 w-3.5" /> Origem: arquivo CSV
        </div>
      </header>

      <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Pedidos importados" value={orders?.length ?? "—"} />
        <Metric label="Faturamento válido" value={orders ? brl(gross) : "—"} />
        <Metric label="Lucro líquido calculado" value={orders ? brl(profit) : "—"} tone="text-emerald-700" />
        <Metric label="Aguardando expedição" value={orders ? pending : "—"} tone="text-amber-800" />
      </section>

      {missingBom > 0 && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>{missingBom} pedido(s) têm itens sem ficha técnica completa. Ajuste a BOM em <a href="/produtos" className="underline underline-offset-2">Produtos</a> e importe o arquivo novamente para atualizar o custo.</p>
        </div>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <div><h2 className="text-sm font-semibold">Histórico de pedidos</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} resultados</p></div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label className="relative block sm:w-64"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><input aria-label="Buscar pedidos" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pedido, SKU ou cliente" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-600 focus:border-indigo-500" /></label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por status" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500">
              <option value="all">Todos os status</option><option value="pending">Pendentes</option><option value="shipped">Enviados</option><option value="cancelled">Cancelados</option>
            </select>
          </div>
        </div>

        {error && <p className="m-4 rounded-xl bg-rose-400/10 px-3 py-2.5 text-sm text-rose-700">Não foi possível carregar os pedidos: {error}</p>}
        {!orders && !error && <div className="grid min-h-48 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-slate-500" /></div>}
        {orders?.length === 0 && !error && <div className="p-10 text-center"><PackageSearch className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm text-slate-600">Nenhum pedido importado ainda.</p><p className="mt-1 text-xs text-slate-500">Importe um CSV no painel inicial para começar.</p></div>}
        {filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <tr><th className="px-5 py-3">Pedido</th><th className="px-4 py-3">Data</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Bruto</th><th className="px-4 py-3 text-right">Taxas</th><th className="px-4 py-3 text-right">Lucro real</th><th className="px-5 py-3 text-right">Detalhes</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((order) => (
                  <tr key={order.id} className="group transition hover:bg-slate-50">
                    <td className="px-5 py-4"><p className="font-mono text-xs font-medium text-slate-800">#{order.order_sn}</p><p className="mt-1 text-xs text-slate-500">{order.items.length} {order.items.length === 1 ? "item" : "itens"} · {order.buyer_name || "Cliente não identificado"}</p></td>
                    <td className="px-4 py-4 text-xs text-slate-600">{dateLabel(order.created_at)}</td>
                    <td className="px-4 py-4"><span className={"rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset " + (statusStyles[order.fulfillment_status] || statusStyles.pending)}>{statusLabels[order.fulfillment_status] || order.fulfillment_status}</span></td>
                    <td className="px-4 py-4 text-right tabular-nums text-slate-700">{brl(order.gross_revenue)}</td>
                    <td className="px-4 py-4 text-right tabular-nums text-slate-600">{brl(order.marketplace_fees)}</td>
                    <td className="px-4 py-4 text-right font-semibold tabular-nums text-emerald-700">{brl(order.net_profit)}</td>
                    <td className="px-5 py-4 text-right"><details className="relative inline-block text-left"><summary className="cursor-pointer list-none rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 transition hover:bg-slate-100">Ver pedido</summary><div className="absolute right-0 z-10 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xl">
                      <div className="flex justify-between border-b border-slate-200 pb-3"><span className="text-xs text-slate-500">Recebido</span><span className="text-xs font-medium text-slate-800">{brl(order.net_received)}</span></div>
                      <div className="mt-3 flex justify-between"><span className="text-xs text-slate-500">Custo de produção</span><span className="text-xs text-slate-800">{brl(order.cogs)}</span></div>
                      <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Itens</p>
                      <ul className="space-y-2">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-3 text-xs"><span className="text-slate-700">{item.qty}× {item.name}<span className="block font-mono text-[10px] text-slate-500">{item.sku}</span></span><span className="shrink-0 text-slate-600">{brl(item.unit_price * item.qty)}</span></li>)}</ul>
                      {order.tracking_no && <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">Rastreio: <span className="font-mono text-slate-800">{order.tracking_no}</span></p>}
                    </div></details></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

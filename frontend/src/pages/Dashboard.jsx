import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle, ArrowUpRight, Loader2, PackageCheck, Percent, TrendingUp, UploadCloud, Wallet,
} from "lucide-react";
import { api, brl } from "../lib/api.js";

function Kpi({ icon: Icon, label, value, hint, accent = "text-slate-600" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-600">{label}</span>
        <Icon className={`h-4 w-4 ${accent}`} />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 text-slate-600">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-slate-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <b className="tabular-nums">{brl(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [days, setDays] = useState(30);
  const [error, setError] = useState("");
  const [upload, setUpload] = useState({ state: "idle", msg: "" });
  const inputRef = useRef(null);

  const load = () => {
    setError("");
    Promise.all([api.get("/api/dashboard/summary"), api.get(`/api/dashboard/revenue?days=${days}`)])
      .then(([s, r]) => {
        setSummary(s);
        setSeries(r);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, [days]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpload({ state: "loading", msg: "" });
    try {
      const r = await api.upload(file);
      const warn = r.unmapped_skus.length ? ` · ${r.unmapped_skus.length} SKU(s) sem ficha técnica` : "";
      setUpload({ state: "ok", msg: `${r.orders_created} novos, ${r.orders_updated} atualizados${warn}` });
      load();
    } catch (err) {
      setUpload({ state: "error", msg: err.message });
    } finally {
      e.target.value = "";
    }
  }

  if (error && !summary) {
    return (
      <p className="p-10 text-center text-sm text-rose-700">
        Não foi possível carregar o painel: {error}. Confira se o backend está rodando.
      </p>
    );
  }
  if (!summary) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10">
      <header className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
          <p className="text-sm text-slate-500">Operação de impressão 3D</p>
        </div>
        <div className="flex items-center gap-3">
          {upload.msg && (
            <span className={`text-xs ${upload.state === "error" ? "text-rose-700" : "text-emerald-700"}`}>
              {upload.msg}
            </span>
          )}
          <input ref={inputRef} type="file" accept=".csv" hidden onChange={onFile} />
          <button
            onClick={() => inputRef.current.click()}
            disabled={upload.state === "loading"}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-200 disabled:opacity-60"
          >
            {upload.state === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            Importar CSV de pedidos
          </button>
        </div>
      </header>

      <section className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Wallet} label="Faturamento bruto" value={brl(summary.gross)} />
        <Kpi
          icon={TrendingUp}
          accent="text-emerald-700"
          label="Lucro líquido real"
          value={brl(summary.profit)}
          hint={`Taxas retidas: ${brl(summary.fees)}`}
        />
        <Kpi icon={Percent} label="Margem líquida" value={`${summary.margin_pct}%`} />
        <Kpi icon={PackageCheck} accent="text-amber-700" label="Pendentes de envio" value={summary.pending_orders} />
      </section>

      <section className="relative mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-700">Bruto vs. líquido</h2>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    days === d ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 h-72">
            {series.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-slate-500">
                Nenhum pedido no período. Importe um CSV de pedidos para começar.
              </p>
            ) : (
              <ResponsiveContainer>
                <AreaChart data={series} margin={{ left: -10, right: 4 }}>
                  <defs>
                    <linearGradient id="g-gross" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3156a3" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#3156a3" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="g-profit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#15803d" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#15803d" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.25)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => `${d.slice(8)}/${d.slice(5, 7)}`}
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$${v}`}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(148,163,184,0.35)" }} />
                  <Area type="monotone" dataKey="gross" name="Bruto" stroke="#3156a3" strokeWidth={2} fill="url(#g-gross)" />
                  <Area type="monotone" dataKey="profit" name="Líquido" stroke="#15803d" strokeWidth={2} fill="url(#g-profit)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <AlertTriangle className="h-4 w-4 text-amber-700" /> Estoque baixo
          </h2>
          <ul className="mt-4 space-y-4">
            {summary.low_stock.length === 0 && <li className="text-sm text-slate-500">Todos os filamentos acima do mínimo.</li>}
            {summary.low_stock.map((f) => {
              const pct = Math.max(0, Math.min(100, (f.stock_g / f.min_g) * 100));
              return (
                <li key={f.id}>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700">{f.label}</span>
                    <span className="tabular-nums text-slate-600">{Math.round(f.stock_g)} g</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${pct < 40 ? "bg-rose-500" : "bg-amber-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 flex gap-4 text-xs text-slate-600">
            <Link to="/estoque" className="inline-flex items-center gap-1 hover:text-slate-900">
              Repor estoque <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/logistica" className="inline-flex items-center gap-1 hover:text-slate-900">
              Ir para expedição <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

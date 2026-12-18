import { useEffect, useState } from "react";
import { Loader2, Save, Settings2 } from "lucide-react";
import { api, brl } from "../lib/api.js";

const fields = [
  ["energy_cost_kwh", "Energia elétrica", "R$/kWh", 0.01],
  ["labor_cost_hour", "Custo de trabalho", "R$/h", 0.01],
  ["failure_rate_pct", "Taxa de falha", "%", 0.1],
  ["printer_power_watts", "Potência da impressora", "W", 1],
  ["printer_cost_hour", "Custo da impressora", "R$/h", 0.01],
  ["marketplace_rate_pct", "Taxa do marketplace", "%", 0.1],
  ["tax_rate_pct", "Impostos sobre a venda", "%", 0.1],
  ["marketplace_fixed_fee", "Taxa fixa por venda", "R$", 0.01],
  ["markup_pct", "Markup desejado", "%", 1],
];
const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-500/10";

export default function CostSettings() {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => { api.get("/api/settings").then(setForm).catch((e) => setError(e.message)); }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await api.put("/api/settings", { ...form, currency_symbol: "R$" });
      setForm(saved); setNotice("Parâmetros salvos. Os custos e preços sugeridos foram atualizados.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
      <header><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Configuração</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Custos e taxas</h1><p className="mt-2 text-sm text-slate-600">Defina os parâmetros usados na estimativa de custo e preço de venda.</p></header>
      {!form && !error && <Loader2 className="mt-8 h-5 w-5 animate-spin text-slate-500" />}
      {error && <p role="alert" className="mt-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      {form && <form onSubmit={save} className="mt-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4"><span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-700"><Settings2 className="h-4 w-4" /></span><div><h2 className="text-sm font-semibold">Parâmetros da operação</h2><p className="mt-0.5 text-xs text-slate-500">A moeda do ERP está definida como real brasileiro (R$).</p></div></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([key, label, unit, step]) => <label key={key}><span className="mb-1.5 block text-xs font-medium text-slate-600">{label}</span><span className="relative block"><input required type="number" min="0" step={step} value={form[key]} onChange={(e) => setForm((current) => ({ ...current, [key]: Number(e.target.value) }))} className={inputClass + " pr-16"} /><span className="absolute right-3 top-2.5 text-xs text-slate-500">{unit}</span></span></label>)}
        </div>
        <div className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">Preço sugerido: custo total com taxa de falha + markup. Preço para marketplace: preço sugerido ajustado para cobrir taxas percentuais e taxa fixa.</div>
        {notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{error}</p>}
        <div className="mt-5 flex justify-end border-t border-slate-200 pt-4"><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar parâmetros</button></div>
      </form>}
      {form && <p className="mt-4 text-xs text-slate-500">Exemplo: uma peça com custo total de {brl(10)} e markup de 200% terá preço-base de {brl(30)} antes das taxas do marketplace.</p>}
    </main>
  );
}

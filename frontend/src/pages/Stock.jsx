import { useEffect, useState } from "react";
import { Loader2, PackagePlus, Plus, X } from "lucide-react";
import { api, brl } from "../lib/api.js";

const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-500/10";
const labelClass = "mb-1.5 block text-xs font-medium text-slate-600";

function FilamentForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ material: "PLA", color: "", brand: "", spool_price: "", spool_size_kg: "1", diameter_mm: "1.75", density_g_cm3: "1.24", nozzle_temp_c: "", bed_temp_c: "", length_per_roll_m: "", stock_g: "", min_stock_g: "250" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/filaments", {
        ...form,
        brand: form.brand.trim() || null,
        cost_per_kg: Number(form.spool_price) / Number(form.spool_size_kg),
        spool_price: Number(form.spool_price),
        spool_size_kg: Number(form.spool_size_kg),
        diameter_mm: Number(form.diameter_mm) || null,
        density_g_cm3: Number(form.density_g_cm3) || null,
        nozzle_temp_c: Number(form.nozzle_temp_c) || null,
        bed_temp_c: Number(form.bed_temp_c) || null,
        length_per_roll_m: Number(form.length_per_roll_m) || null,
        stock_g: Number(form.stock_g || 0),
        min_stock_g: Number(form.min_stock_g || 0),
      });
      await onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4">
      <form onSubmit={submit} className="my-6 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Estoque</p><h2 className="mt-1 text-xl font-semibold">Novo filamento</h2><p className="mt-1 text-sm text-slate-500">Cadastre o material para usar nas fichas técnicas dos produtos.</p></div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label><span className={labelClass}>Material</span><select value={form.material} onChange={(e) => update("material", e.target.value)} className={inputClass}><option>PLA</option><option>PETG</option><option>ABS</option><option>TPU</option><option>Outro</option></select></label>
          <label><span className={labelClass}>Cor</span><input required minLength="2" value={form.color} onChange={(e) => update("color", e.target.value)} className={inputClass} placeholder="Preto" /></label>
          <label><span className={labelClass}>Fabricante</span><input value={form.brand} onChange={(e) => update("brand", e.target.value)} className={inputClass} placeholder="Ex.: Voolt3D, 3nmax" /></label>
          <label><span className={labelClass}>Preço do rolo (R$)</span><input required type="number" min="0.01" step="0.01" value={form.spool_price} onChange={(e) => update("spool_price", e.target.value)} className={inputClass} placeholder="99,00" /></label>
          <label><span className={labelClass}>Peso do rolo (kg)</span><input required type="number" min="0.01" step="0.01" value={form.spool_size_kg} onChange={(e) => update("spool_size_kg", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Diâmetro (mm)</span><input type="number" min="0.1" step="0.01" value={form.diameter_mm} onChange={(e) => update("diameter_mm", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Densidade (g/cm³)</span><input type="number" min="0.1" step="0.01" value={form.density_g_cm3} onChange={(e) => update("density_g_cm3", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Temperatura do bico (°C)</span><input type="number" min="0" step="1" value={form.nozzle_temp_c} onChange={(e) => update("nozzle_temp_c", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Temperatura da mesa (°C)</span><input type="number" min="0" step="1" value={form.bed_temp_c} onChange={(e) => update("bed_temp_c", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Comprimento estimado (m)</span><input type="number" min="0.1" step="0.1" value={form.length_per_roll_m} onChange={(e) => update("length_per_roll_m", e.target.value)} className={inputClass} /></label>
          <label><span className={labelClass}>Estoque inicial (g)</span><input type="number" min="0" step="1" value={form.stock_g} onChange={(e) => update("stock_g", e.target.value)} className={inputClass} placeholder="1000" /></label>
          <label><span className={labelClass}>Alerta de estoque mínimo (g)</span><input type="number" min="0" step="1" value={form.min_stock_g} onChange={(e) => update("min_stock_g", e.target.value)} className={inputClass} /></label>
        </div>
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Salvar filamento</button>
        </div>
      </form>
    </div>
  );
}

function Row({ filament, onChanged }) {
  const [grams, setGrams] = useState(1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pct = Math.min(100, (filament.stock_g / Math.max(filament.min_stock_g * 4, 1)) * 100);
  const low = filament.stock_g <= filament.min_stock_g;

  async function restock() {
    setBusy(true);
    setError("");
    try {
      await api.post(`/api/filaments/${filament.id}/movements`, { delta_g: Number(grams), reason: "RESTOCK" });
      onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-medium text-slate-900">{filament.material} {filament.color}</p><p className="mt-1 text-xs text-slate-500">{filament.brand || "Sem fabricante"} · {brl(filament.cost_per_kg)}/kg · mínimo {filament.min_stock_g} g</p><p className="mt-1 text-xs text-slate-500">Ø {filament.diameter_mm ?? "—"} mm · bico {filament.nozzle_temp_c ?? "—"}° · mesa {filament.bed_temp_c ?? "—"}° · {filament.length_per_roll_m ?? "—"} m/rolo</p></div>
        <p className={`text-2xl font-semibold tabular-nums ${low ? "text-amber-700" : "text-slate-900"}`}>{Math.round(filament.stock_g)} g</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${low ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${Math.max(pct, 2)}%` }} /></div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input type="number" min="1" value={grams} onChange={(e) => setGrams(e.target.value)} className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm tabular-nums outline-none focus:border-slate-500" aria-label={`Gramas a repor de ${filament.material} ${filament.color}`} />
        <span className="text-xs text-slate-500">g</span>
        <button onClick={restock} disabled={busy || Number(grams) <= 0} className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700 transition hover:bg-slate-200 disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}Repor estoque</button>
        {error && <span className="text-xs text-rose-700">{error}</span>}
      </div>
    </li>
  );
}

export default function Stock() {
  const [filaments, setFilaments] = useState(null);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [notice, setNotice] = useState("");
  const load = () => api.get("/api/filaments").then(setFilaments).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  return (
    <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Produção</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Estoque de filamento</h1><p className="mt-2 text-sm text-slate-600">Saldo em gramas. Os pedidos importados dão baixa automaticamente.</p></div><button onClick={() => setModal(true)} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700"><Plus className="h-4 w-4" />Novo filamento</button></header>
      {notice && <p role="status" className="mt-5 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{notice}</p>}
      {error && <p className="mt-6 text-sm text-rose-700">{error}</p>}
      {!filaments && !error && <Loader2 className="mt-8 h-5 w-5 animate-spin text-slate-500" />}
      {filaments?.length === 0 && <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center"><PackagePlus className="mx-auto h-8 w-8 text-slate-400" /><h2 className="mt-3 text-sm font-semibold text-slate-900">Seu estoque ainda está vazio</h2><p className="mt-1 text-sm text-slate-600">Cadastre um filamento antes de montar a ficha técnica de um produto.</p><button onClick={() => setModal(true)} className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Cadastrar primeiro filamento</button></section>}
      <ul className="mt-6 space-y-3">{filaments?.map((f) => <Row key={f.id} filament={f} onChanged={load} />)}</ul>
      {modal && <FilamentForm onClose={() => setModal(false)} onSaved={async () => { await load(); setNotice("Filamento cadastrado."); }} />}
    </main>
  );
}

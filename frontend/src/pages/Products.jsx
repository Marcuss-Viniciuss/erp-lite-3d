import { useEffect, useMemo, useState } from "react";
import { Boxes, Clock3, Loader2, PackagePlus, Plus, Search, X } from "lucide-react";
import { api, brl } from "../lib/api.js";

const emptyProduct = { sku: "", name: "", print_time_min: 0, supplies_cost: 0, packaging_cost: 0, materials: [] };
const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10";
const labelClass = "mb-1.5 block text-xs font-medium text-slate-600";

function materialCost(product) {
  return product.materials.reduce((sum, material) => sum + (material.cost_per_kg * material.grams) / 1000, 0);
}

function ProductForm({ product, filaments, onClose, onSaved }) {
  const [form, setForm] = useState(product ? {
    sku: product.sku,
    name: product.name,
    print_time_min: product.print_time_min,
    supplies_cost: product.supplies_cost ?? product.extra_cost ?? 0,
    packaging_cost: product.packaging_cost ?? 0,
    materials: product.materials.map((m) => ({ filament_id: String(m.filament_id), grams: String(m.grams) })),
  } : { ...emptyProduct, materials: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const addMaterial = () =>
    setForm((current) => ({
      ...current,
      materials: [...current.materials, { filament_id: filaments[0] ? String(filaments[0].id) : "", grams: "" }],
    }));
  const updateMaterial = (index, key, value) =>
    setForm((current) => ({
      ...current,
      materials: current.materials.map((material, i) => i === index ? { ...material, [key]: value } : material),
    }));
  const removeMaterial = (index) =>
    setForm((current) => ({ ...current, materials: current.materials.filter((_, i) => i !== index) }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        print_time_min: Number(form.print_time_min),
        extra_cost: 0,
        supplies_cost: Number(form.supplies_cost),
        packaging_cost: Number(form.packaging_cost),
        materials: form.materials.map((m) => ({ filament_id: Number(m.filament_id), grams: Number(m.grams) })),
      };
      if (product) await api.put("/api/products/" + product.id, payload);
      else await api.post("/api/products", payload);
      await onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="my-6 w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">{product ? "Editar ficha" : "Novo cadastro"}</p>
            <h2 className="mt-1 text-xl font-semibold">{product ? product.name : "Cadastrar produto"}</h2>
            <p className="mt-1 text-sm text-slate-500">Defina o SKU, tempo de impressão e materiais por unidade.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label><span className={labelClass}>SKU</span><input required maxLength="60" value={form.sku} onChange={(e) => update("sku", e.target.value)} className={inputClass} placeholder="VASO-ESP" /></label>
          <label><span className={labelClass}>Nome do produto</span><input required maxLength="200" value={form.name} onChange={(e) => update("name", e.target.value)} className={inputClass} placeholder="Vaso espiral decorativo" /></label>
          <label><span className={labelClass}>Tempo de impressão</span><span className="relative block"><input type="number" min="0" value={form.print_time_min} onChange={(e) => update("print_time_min", e.target.value)} className={inputClass + " pr-14"} /><span className="absolute right-3 top-2.5 text-xs text-slate-500">min</span></span></label>
          <label><span className={labelClass}>Insumos por unidade</span><input type="number" min="0" step="0.01" value={form.supplies_cost} onChange={(e) => update("supplies_cost", e.target.value)} className={inputClass} placeholder="0,00" /></label>
          <label><span className={labelClass}>Embalagem por unidade</span><input type="number" min="0" step="0.01" value={form.packaging_cost} onChange={(e) => update("packaging_cost", e.target.value)} className={inputClass} placeholder="0,00" /></label>
        </div>

        <div className="mt-7 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Ficha técnica · BOM</h3>
            <p className="mt-1 text-xs text-slate-500">Gramas consumidas de cada filamento por peça.</p>
          </div>
          <button type="button" onClick={addMaterial} disabled={!filaments.length} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" /> Adicionar material
          </button>
        </div>

        {form.materials.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            Nenhum material vinculado. Cadastre filamentos em Estoque para montar a ficha técnica.
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {form.materials.map((material, index) => (
              <div key={index} className="grid grid-cols-[minmax(0,1fr)_105px_38px] items-end gap-2">
                <label><span className={labelClass}>Filamento</span><select required value={material.filament_id} onChange={(e) => updateMaterial(index, "filament_id", e.target.value)} className={inputClass}>
                  <option value="" disabled>Escolha um material</option>
                  {filaments.map((filament) => <option key={filament.id} value={filament.id}>{filament.material} {filament.color} · {brl(filament.cost_per_kg)}/kg</option>)}
                </select></label>
                <label><span className={labelClass}>Gramas</span><input required type="number" min="0.1" step="0.1" value={material.grams} onChange={(e) => updateMaterial(index, "grams", e.target.value)} className={inputClass} /></label>
                <button type="button" onClick={() => removeMaterial(index)} aria-label="Remover material" className="mb-0.5 grid h-10 w-10 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}

        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        <div className="mt-7 flex justify-end gap-2 border-t border-slate-200 pt-5">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900">Cancelar</button>
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}{product ? "Salvar alterações" : "Cadastrar produto"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Products() {
  const [products, setProducts] = useState(null);
  const [filaments, setFilaments] = useState([]);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const [productData, filamentData] = await Promise.all([api.get("/api/products"), api.get("/api/filaments")]);
      setProducts(productData);
      setFilaments(filamentData);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => (products ?? []).filter((product) =>
    (product.name + " " + product.sku).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))
  ), [products, query]);
  const total = products?.length ?? 0;
  const complete = products?.filter((product) => product.materials.length > 0).length ?? 0;

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Produção</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Produtos e ficha técnica</h1>
          <p className="mt-2 text-sm text-slate-600">Gerencie SKUs, custo dos materiais e tempo estimado de impressão.</p>
        </div>
        <button onClick={() => setModal({ product: null })} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">
          <PackagePlus className="h-4 w-4" /> Novo produto
        </button>
      </header>

      {filaments.length === 0 && <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Cadastre um filamento em <a href="/estoque" className="font-semibold underline underline-offset-2">Estoque</a> para vincular materiais e calcular o custo de produção.</div>}

      <section className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs text-slate-500">Produtos cadastrados</p><p className="mt-2 text-2xl font-semibold tabular-nums">{total}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs text-slate-500">Com BOM configurada</p><p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">{complete}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs text-slate-500">Filamentos disponíveis</p><p className="mt-2 text-2xl font-semibold tabular-nums">{filaments.length}</p></div>
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <div><h2 className="text-sm font-semibold">Catálogo de produção</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} produtos nesta lista</p></div>
          <label className="relative block w-full sm:w-72"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><input aria-label="Buscar produtos" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nome ou SKU" className={inputClass + " pl-9"} /></label>
        </div>

        {error && <p className="m-4 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        {notice && <p className="m-4 rounded-xl bg-emerald-600/10 px-3 py-2.5 text-sm text-emerald-700">{notice}</p>}
        {!products && !error && <div className="grid min-h-48 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-slate-500" /></div>}
        {products?.length === 0 && !error && <div className="p-10 text-center"><Boxes className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm text-slate-600">Nenhum produto cadastrado.</p><p className="mt-1 text-xs text-slate-500">Use “Novo produto” para cadastrar um SKU e, se já houver filamentos, montar a ficha técnica.</p></div>}
        {filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <tr><th className="px-5 py-3">Produto</th><th className="px-4 py-3">Materiais da BOM</th><th className="px-4 py-3 text-right">Uso / peça</th><th className="px-4 py-3 text-right">Custo total</th><th className="px-4 py-3 text-right">Preço sugerido</th><th className="px-4 py-3 text-right">Marketplace</th><th className="px-4 py-3">Impressão</th><th className="px-5 py-3 text-right">Ação</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((product) => {
                  const grams = product.materials.reduce((sum, m) => sum + m.grams, 0);
                  const costs = product.costs ?? { total: materialCost(product) + product.extra_cost, suggested_price: 0, marketplace_price: 0 };
                  return (
                    <tr key={product.id} className="transition hover:bg-slate-50">
                      <td className="px-5 py-4"><p className="font-medium text-slate-900">{product.name}</p><p className="mt-1 font-mono text-xs text-slate-500">{product.sku}</p></td>
                      <td className="max-w-[310px] px-4 py-4">
                        {product.materials.length ? <div className="flex flex-wrap gap-1.5">{product.materials.map((m) => <span key={m.id} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600">{m.material} {m.color} · {m.grams} g</span>)}</div> : <span className="rounded-lg bg-amber-500/10 px-2 py-1 text-xs text-amber-700">BOM pendente</span>}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-slate-700">{grams ? grams.toFixed(1) + " g" : "—"}</td>
                      <td className="px-4 py-4 text-right font-medium tabular-nums text-slate-800"><details className="group relative"><summary className="cursor-pointer list-none underline decoration-dotted underline-offset-4">{brl(costs.total)}</summary><div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs shadow-xl"><div className="space-y-1.5">{[["Filamento", costs.materials], ["Energia", costs.energy], ["Impressora", costs.printer], ["Trabalho", costs.labor], ["Insumos", costs.supplies], ["Embalagem", costs.packaging], ["Reserva de falha", costs.failure]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span className="text-slate-600">{label}</span><span className="font-medium tabular-nums">{brl(value || 0)}</span></div>)}</div></div></details></td>
                      <td className="px-4 py-4 text-right font-medium tabular-nums text-slate-800">{brl(costs.suggested_price)}</td>
                      <td className="px-4 py-4 text-right font-medium tabular-nums text-slate-800">{brl(costs.marketplace_price)}</td>
                      <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-slate-600"><Clock3 className="h-3.5 w-3.5" /> {product.print_time_min} min</span></td>
                      <td className="px-5 py-4 text-right"><button onClick={() => setModal({ product })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700">Editar ficha</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal && <ProductForm product={modal.product} filaments={filaments} onClose={() => setModal(null)} onSaved={async () => { await load(); setNotice("Ficha do produto salva."); }} />}
    </main>
  );
}

import { useEffect, useState } from "react";
import { CheckCheck, Loader2, Printer } from "lucide-react";
import { api } from "../lib/api.js";
import LabelSheet from "../components/LabelSheet.jsx";

export default function Logistics() {
  const [orders, setOrders] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState("");

  const load = () =>
    api.get("/api/orders?status=pending").then(setOrders).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const chosen = (orders ?? []).filter((o) => selected.has(o.id));
  const allSelected = orders?.length > 0 && chosen.length === orders.length;

  async function markShipped() {
    await Promise.all(chosen.map((o) => api.patch(`/api/orders/${o.id}/ship`)));
    setSelected(new Set());
    load();
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-8 sm:py-10 print:m-0 print:max-w-none print:p-0">
      <div className="no-print">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Expedição</h1>
            <p className="text-sm text-slate-500">
              Etiquetas 100×150 mm. No diálogo de impressão: margens “Nenhuma” e escala 100%.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              onClick={markShipped}
              disabled={!chosen.length}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm transition hover:bg-slate-100 disabled:opacity-40"
            >
              <CheckCheck className="h-4 w-4" /> Marcar como enviado
            </button>
            <button
              onClick={() => window.print()}
              disabled={!chosen.length}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-200 disabled:opacity-40"
            >
              <Printer className="h-4 w-4" /> Imprimir {chosen.length || ""} etiqueta(s)
            </button>
          </div>
        </div>

        {error && <p className="mt-6 text-sm text-rose-700">{error}</p>}
        {!orders && !error && <Loader2 className="mt-8 h-5 w-5 animate-spin text-slate-500" />}
        {orders?.length === 0 && <p className="mt-8 text-sm text-slate-500">Nenhum pedido pendente de envio.</p>}

        {orders?.length > 0 && (
          <>
            <label className="mt-6 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.id)))}
                className="accent-indigo-500"
              />
              Selecionar todos ({orders.length})
            </label>
            <ul className="mb-8 mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {orders.map((o) => (
                <li key={o.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm transition hover:border-slate-400">
                    <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(o.id)} className="accent-indigo-500" />
                    <span className="font-mono text-xs">{o.order_sn}</span>
                    <span className="truncate text-slate-600">{o.buyer_name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <LabelSheet orders={chosen} />
    </main>
  );
}

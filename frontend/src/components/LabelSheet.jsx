import Barcode from "react-barcode";

/*
 * Etiqueta térmica 100×150 mm.
 *  - @page define o papel; cada .label tem tamanho fixo em mm e quebra de página própria.
 *  - Preto e branco puro (térmica não imprime tons de cinza).
 *  - Tudo que tem .no-print (menu, botões) some na impressão.
 */
const PRINT_CSS = `
.label-preview { width: 100mm; height: 150mm; }
@media screen and (max-width: 639px) {
  .label-preview { width: min(100%, 100mm); height: auto; aspect-ratio: 2 / 3; }
  .label-preview svg { max-width: 100%; height: auto; }
}
@media print {
  @page { size: 100mm 150mm; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  .no-print { display: none !important; }
  .label-sheet { display: block !important; padding: 0 !important; gap: 0 !important; }
  .label {
    width: 100mm; height: 150mm; box-sizing: border-box; overflow: hidden;
    break-after: page; page-break-after: always;
    border: none !important; box-shadow: none !important; margin: 0 !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .label:last-child { break-after: auto; page-break-after: auto; }
}
`;

function Label({ order }) {
  const date = new Date(order.created_at).toLocaleDateString("pt-BR");
  const units = order.items.reduce((n, i) => n + i.qty, 0);

  return (
    <article className="label label-preview flex flex-col bg-white p-[4mm] font-sans text-black shadow-2xl">
      <header className="flex items-start justify-between border-b-2 border-black pb-[2mm]">
        <div>
          <p className="text-[9pt] font-bold">{order.carrier ?? "Transportadora"}</p>
          <p className="text-[7pt]">Pedido de {date}</p>
        </div>
        <p className="text-[8pt] font-black">#{order.order_sn}</p>
      </header>

      <div className="flex flex-col items-center border-b-2 border-black py-[3mm]">
        {order.tracking_no ? (
          <Barcode value={order.tracking_no} format="CODE128" width={1.5} height={50} fontSize={11}
                   margin={0} background="#fff" lineColor="#000" />
        ) : (
          <p className="text-[9pt] font-bold">SEM CÓDIGO DE RASTREIO</p>
        )}
      </div>

      <section className="border-b-2 border-black py-[3mm]">
        <p className="text-[7pt] font-bold">Destinatário</p>
        <p className="mt-[1mm] text-[13pt] font-black leading-tight">{order.buyer_name ?? "—"}</p>
        <p className="mt-[1mm] text-[9.5pt] leading-snug">{order.ship_address ?? "Endereço não informado"}</p>
      </section>

      <section className="flex-1 overflow-hidden py-[3mm]">
        <p className="text-[7pt] font-bold">Itens para separação</p>
        <ul className="mt-[1.5mm] space-y-[1.5mm]">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-start gap-[2mm] text-[9pt] leading-tight">
              <span className="min-w-[8mm] border-2 border-black px-[1mm] text-center text-[11pt] font-black">
                {it.qty}×
              </span>
              <span>
                <b>{it.sku}</b>
                <br />
                {it.name}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="flex items-center justify-between border-t-2 border-black pt-[2mm] text-[7pt]">
        <span>☐ Conferido&nbsp;&nbsp;☐ Embalado</span>
        <span>{units} un.</span>
      </footer>
    </article>
  );
}

export default function LabelSheet({ orders }) {
  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="label-sheet flex flex-wrap gap-6">
        {orders.map((o) => (
          <Label key={o.id} order={o} />
        ))}
      </div>
    </>
  );
}

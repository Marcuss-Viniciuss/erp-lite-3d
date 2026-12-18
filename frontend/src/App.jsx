import { useEffect, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import {
  Activity, Boxes, ChartNoAxesCombined, CircleHelp, Factory, Moon, PackageSearch, Settings2, Sun, Truck,
} from "lucide-react";
import Dashboard from "./pages/Dashboard.jsx";
import Logistics from "./pages/Logistics.jsx";
import Orders from "./pages/Orders.jsx";
import Products from "./pages/Products.jsx";
import Stock from "./pages/Stock.jsx";
import CostSettings from "./pages/CostSettings.jsx";

const links = [
  { to: "/", label: "Visão geral", icon: ChartNoAxesCombined },
  { to: "/pedidos", label: "Pedidos", icon: PackageSearch },
  { to: "/produtos", label: "Produtos e BOM", icon: Boxes },
  { to: "/estoque", label: "Estoque", icon: Activity },
  { to: "/logistica", label: "Expedição", icon: Truck },
  { to: "/configuracoes", label: "Custos e taxas", icon: Settings2 },
];

function NavItems({ onNavigate }) {
  return links.map(({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      end={to === "/"}
      onClick={onNavigate}
      className={({ isActive }) =>
        "group flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition " +
        (isActive
          ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={"h-[18px] w-[18px] " + (isActive ? "text-indigo-700" : "text-slate-500 group-hover:text-slate-700")} />
          {label}
        </>
      )}
    </NavLink>
  ));
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("erp-theme") === "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem("erp-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900 print:min-h-0">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <div className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-700">
            <Factory className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">Oficina 3D</p>
            <p className="mt-0.5 text-[11px] text-slate-500">gestão de operação</p>
          </div>
        </div>

        <div className="mt-9 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Áreas do sistema</div>
        <nav className="mt-3 flex flex-col gap-1">
          <NavItems />
        </nav>

      </aside>

      <div className="min-w-0 lg:pl-[248px]">
        <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-[#f4f5f7]/90 backdrop-blur-xl">
          <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8">
            <div>
              <p className="text-xs font-medium text-slate-500">ERP · IMPRESSÃO 3D</p>
              <p className="mt-0.5 text-sm text-slate-700">Operação e vendas</p>
            </div>
            <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode((current) => !current)}
              title={darkMode ? "Ativar modo claro" : "Ativar modo escuro"}
              aria-label={darkMode ? "Ativar modo claro" : "Ativar modo escuro"}
              className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
            >{darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 sm:flex">
              <CircleHelp className="h-3.5 w-3.5 text-slate-500" />
              Moeda · BRL
            </div>
            </div>
          </div>
          <nav aria-label="Navegação principal" className="mobile-nav flex gap-1 overflow-x-auto px-3 pb-3 lg:hidden">
            <NavItems />
          </nav>
        </header>

        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pedidos" element={<Orders />} />
          <Route path="/produtos" element={<Products />} />
          <Route path="/estoque" element={<Stock />} />
          <Route path="/logistica" element={<Logistics />} />
          <Route path="/configuracoes" element={<CostSettings />} />
        </Routes>
      </div>
    </div>
  );
}

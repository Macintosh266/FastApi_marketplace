import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, isAdmin, isStaff, isSuper } from "./auth";
import { useCart } from "./cart";
import { ROLE, money } from "./util";
import Login from "./pages/Login";
import Catalog from "./pages/Catalog";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import Manage from "./pages/Manage";
import Statistics from "./pages/Statistics";
import Product from "./pages/Product";
import Feedback from "./pages/Feedback";
import AdminLayout from "./pages/admin/AdminLayout";
import OrderDesk from "./pages/admin/OrderDesk";
import Categories from "./pages/admin/Categories";
import Brands from "./pages/admin/Brands";
import Markets from "./pages/admin/Markets";
import Users from "./pages/admin/Users";
import FeedbackAdmin from "./pages/admin/FeedbackAdmin";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import SiteSettings from "./pages/admin/SiteSettings";
import { BrandMark } from "./Brand";
import { useSite } from "./site";
import { LangSwitch } from "./i18n";
import { t } from "./lang";

function Guard({ allow, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">{t("Yuklanmoqda…")}</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow(user)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  const { site } = useSite();
  const { count, total } = useCart();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [sp] = useSearchParams();
  const onCatalog = pathname === "/";
  const search = onCatalog ? sp.get("q") || "" : "";
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width:861px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(min-width:861px)");
    const f = () => setWide(m.matches);
    f(); m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("sidebar") === "min"; } catch { return false; } });
  const toggleSide = () => setCollapsed((v) => { const n = !v; try { localStorage.setItem("sidebar", n ? "min" : "full"); } catch { } return n; });
  useEffect(() => { setOpen(false); }, [pathname]);
  const sideHidden = !wide || collapsed;
  const showTopRow = sideHidden || pathname === "/cart";
  const go = (v) => nav(v ? `/?q=${encodeURIComponent(v)}` : "/", { replace: onCatalog });

  return (
    <div className={`shell${open ? " open" : ""}${collapsed ? " min" : ""}`}>
      <aside className="sidebar" id="sidebar" aria-label={t("Asosiy menyu")}>
        <div className="side-head">
          <Link to="/" className="brand" title={site.brand_name}><BrandMark /><span className="lbl brandname">{site.brand_name}</span></Link>
          <button type="button" className="ghost sidetoggle" onClick={toggleSide} aria-label={collapsed ? t("Panelni yoyish") : t("Panelni yig'ish")} aria-expanded={!collapsed} title={collapsed ? t("Panelni yoyish") : t("Panelni yig'ish")}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>
          </button>
        </div>
        <nav className="side-nav">
          <NavLink to="/" end title={t("Katalog")}><span aria-hidden="true">🛍️</span><span className="lbl">{t("Katalog")}</span></NavLink>
          {user && <NavLink to="/orders" title={t("Buyurtmalarim")}><span aria-hidden="true">📦</span><span className="lbl">{t("Buyurtmalarim")}</span></NavLink>}
          {user && <NavLink to="/profile" title={t("Profil")}><span aria-hidden="true">👤</span><span className="lbl">{t("Profil")}</span></NavLink>}
          {user && <NavLink to="/feedback" title={t("Fikr bildirish")}><span aria-hidden="true">💬</span><span className="lbl">{t("Fikr bildirish")}</span></NavLink>}
          {user && <NavLink to="/cart" title={t("Savat")}><span aria-hidden="true">🛒</span><span className="lbl">{t("Savat")}</span></NavLink>}
          {isStaff(user) && <NavLink to="/admin" title={t("Boshqaruv")}><span aria-hidden="true">🛠️</span><span className="lbl">{t("Boshqaruv")}</span></NavLink>}
        </nav>
        <div className="side-foot">
          {user ? (
            <>
              <NavLink to="/settings" className="side-link" title={t("Sozlamalar")}><span aria-hidden="true">⚙️</span><span className="lbl">{t("Sozlamalar")}</span></NavLink>
              <Link to="/profile" className="meinfo" title={t("Profil")}>
                <span className="avatar" aria-hidden="true">{user.full_name[0]}</span>
                <span className="who lbl"><b>{user.full_name}</b></span>
              </Link>
            </>
          ) : <Link to="/login" className="btn sm">{t("Kirish")}</Link>}
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="content">
        <header className="site">
          <div className="topbar">
            {showTopRow && (
              <div className="toprow">
                {collapsed && (
                  <button type="button" className="ghost deskmenu" aria-label={t("Menyuni ochish")} title={t("Menyuni ochish")} onClick={toggleSide}>☰</button>
                )}
                <button type="button" className="ghost menubtn" aria-label={t("Menyuni ochish")} aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen((v) => !v)}>☰</button>
                {sideHidden && <Link to="/" className="brand topbrand" title={site.brand_name}><BrandMark /><span className="brandname">{site.brand_name}</span></Link>}
                {pathname === "/cart" && <Link to="/" className="catbtn">{t("Katalog")}</Link>}
              </div>
            )}
            <div className="searchrow">
              <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
                <input type="search" aria-label={t("Mahsulot qidirish")} placeholder={t("Mahsulot qidirish")} value={search} onChange={(e) => go(e.target.value)} />
              </form>
              <LangSwitch />
              <Link to="/cart" className="cartbtn" aria-label={t("Savat")}>
                <span aria-hidden="true">🛒</span>
                <span>{count > 0 ? money(total) : t("Savat")}</span>
                {count > 0 && <b className="count">{count}</b>}
              </Link>
            </div>
          </div>
        </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/profile" element={<Guard><Profile /></Guard>} />
          <Route path="/settings" element={<Guard><Settings /></Guard>} />
          <Route path="/orders" element={<Guard><Orders /></Guard>} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/feedback" element={<Guard><Feedback /></Guard>} />
          <Route path="/admin" element={<Guard allow={isStaff}><AdminLayout /></Guard>}>
            <Route index element={<Navigate to="products" replace />} />
            <Route path="products" element={<Manage />} />
            <Route path="orders" element={<OrderDesk />} />
            <Route path="categories" element={<Guard allow={isSuper}><Categories /></Guard>} />
            <Route path="brands" element={<Guard allow={isSuper}><Brands /></Guard>} />
            <Route path="markets" element={<Guard allow={isAdmin}><Markets /></Guard>} />
            <Route path="users" element={<Guard allow={isAdmin}><Users /></Guard>} />
            <Route path="feedback" element={<Guard allow={isAdmin}><FeedbackAdmin /></Guard>} />
            <Route path="statistics" element={<Guard allow={isAdmin}><Statistics /></Guard>} />
            <Route path="site" element={<Guard allow={isSuper}><SiteSettings /></Guard>} />
          </Route>
          <Route path="/manage" element={<Navigate to="/admin/products" replace />} />
          <Route path="/statistics" element={<Navigate to="/admin/statistics" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      </div>
    </div>
  );
}

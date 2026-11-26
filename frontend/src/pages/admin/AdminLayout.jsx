import { NavLink, Outlet } from "react-router-dom";
import { useAuth, isAdmin, isSuper } from "../../auth";
import { t } from "../../lang";

export default function AdminLayout() {
  const { user } = useAuth();
  const tabs = [
    ["products", t("Mahsulotlar"), true],
    ["orders", t("Buyurtmalar"), true],
    ["categories", t("Kategoriyalar"), isSuper(user)],
    ["brands", t("Brendlar"), isSuper(user)],
    ["markets", isSuper(user) ? t("Do'konlar") : t("Mening do'konim"), isAdmin(user)],
    ["users", t("Foydalanuvchilar"), isAdmin(user)],
    ["feedback", t("Fikrlar"), isAdmin(user)],
    ["statistics", t("Statistika"), isAdmin(user)],
    ["site", t("Sayt"), isSuper(user)],
  ];
  return (
    <>
      <nav className="admintabs" aria-label={t("Boshqaruv bo'limlari")}>
        {tabs.filter((t) => t[2]).map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
      </nav>
      <Outlet />
    </>
  );
}

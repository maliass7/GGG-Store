import { Link, useLocation } from "react-router-dom";
import { Home, LayoutGrid, ShoppingCart, Heart, User } from "lucide-react";
import { useCart } from "../hooks/useCart";
import { useTranslation } from "react-i18next";

export default function MobileTabBar() {
  const location = useLocation();
  const { items } = useCart();
  const { t } = useTranslation();
  const cartTotal = items.reduce((acc, item) => acc + item.quantity, 0);

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="fixed bottom-0 left-0 w-full bg-white dark:bg-zinc-950 border-t border-[#E8E8E8] dark:border-zinc-800 z-[100] flex justify-around items-center h-16 pb-safe md:hidden shadow-[0_-4px_20px_rgba(0,0,0,0.05)] transition-colors">
      <Link to="/" className="flex flex-col items-center gap-1 w-16">
        <Home size={22} className={`${isActive("/") ? "text-[#091D9E] dark:text-ggg-purple" : "text-[#ABABAB] dark:text-gray-500"} transition-colors`} />
        <span className={`text-[10px] transition-colors ${isActive("/") ? "text-[#0C0C0C] dark:text-white font-medium" : "text-[#ABABAB] dark:text-gray-500"}`}>
          {t("header.home")}
        </span>
      </Link>

      <Link to="/catalog" className="flex flex-col items-center gap-1 w-16">
        <LayoutGrid size={22} className={`${isActive("/catalog") || location.pathname.startsWith("/catalog") ? "text-[#091D9E] dark:text-ggg-purple" : "text-[#ABABAB] dark:text-gray-500"} transition-colors`} />
        <span className={`text-[10px] transition-colors ${isActive("/catalog") || location.pathname.startsWith("/catalog") ? "text-[#0C0C0C] dark:text-white font-medium" : "text-[#ABABAB] dark:text-gray-500"}`}>
          {t("header.catalog")}
        </span>
      </Link>

      <Link to="/cart" className="flex flex-col items-center gap-1 w-16 relative">
        <div className="relative">
          <ShoppingCart size={22} className={`${isActive("/cart") ? "text-[#091D9E] dark:text-ggg-purple" : "text-[#ABABAB] dark:text-gray-500"} transition-colors`} />
          {cartTotal > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-[#750DC5] text-white text-[9px] font-bold w-[15px] h-[15px] flex items-center justify-center rounded-full">
              {cartTotal}
            </span>
          )}
        </div>
        <span className={`text-[10px] transition-colors ${isActive("/cart") ? "text-[#0C0C0C] dark:text-white font-medium" : "text-[#ABABAB] dark:text-gray-500"}`}>
          {t("header.cart")}
        </span>
      </Link>

      <Link to="/favorites" className="flex flex-col items-center gap-1 w-16">
        <Heart size={22} className={`${isActive("/favorites") ? "text-[#091D9E] dark:text-ggg-purple" : "text-[#ABABAB] dark:text-gray-500"} transition-colors`} />
        <span className={`text-[10px] transition-colors ${isActive("/favorites") ? "text-[#0C0C0C] dark:text-white font-medium" : "text-[#ABABAB] dark:text-gray-500"}`}>
          {t("header.favorites")}
        </span>
      </Link>

      <Link to="/profile" className="flex flex-col items-center gap-1 w-16">
        <User size={22} className={`${isActive("/profile") ? "text-[#091D9E] dark:text-ggg-purple" : "text-[#ABABAB] dark:text-gray-500"} transition-colors`} />
        <span className={`text-[10px] transition-colors ${isActive("/profile") ? "text-[#0C0C0C] dark:text-white font-medium" : "text-[#ABABAB] dark:text-gray-500"}`}>
          {t("header.profile")}
        </span>
      </Link>
    </nav>
  );
}

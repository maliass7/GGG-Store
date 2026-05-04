import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, Heart, ShoppingCart, User, Menu } from "lucide-react";
import GGGLogo from "@/components/GGGLogo";
import { useTranslation } from "react-i18next";

export default function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("search");
  const [searchQuery, setSearchQuery] = useState(query || "");

  useEffect(() => {
    setSearchQuery(query || "");
  }, [query]);

  const handleSearch = () => {
    if (searchQuery.trim()) {
      navigate(`/catalog?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <header className="bg-ggg-gray-50 border-b border-ggg-gray-200 dark:bg-zinc-950 dark:border-zinc-800 transition-colors">
      <div className="max-w-[1440px] mx-auto px-4 md:px-20 py-4">
        <div className="flex flex-col md:flex-row items-center gap-4 md:gap-[88px]">
          {/* Logo */}
          <Link to="/" className="flex-shrink-0 self-center md:self-auto">
            <GGGLogo />
          </Link>

          {/* Search Bar */}
          <div className="flex-1 w-full md:max-w-[754px]">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("header.search")}
                className="w-full bg-ggg-gray-100 dark:bg-zinc-800 dark:text-white dark:placeholder-gray-400 rounded-lg px-4 py-3 pr-10 text-base text-ggg-gray-500 placeholder-ggg-gray-500 focus:outline-none focus:ring-2 focus:ring-ggg-purple transition-colors"
              />
              <button 
                onClick={handleSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ggg-gray-500 hover:text-ggg-purple transition-colors"
              >
                <Search className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Icons */}
          <nav className="hidden md:flex items-center gap-8">
            <Link
              to="/catalog"
              className="flex flex-col items-center gap-2 text-ggg-gray-500 hover:text-ggg-purple dark:text-gray-300 dark:hover:text-ggg-purple transition-colors"
            >
              <Menu className="w-6 h-6" />
              <span className="text-sm font-light">{t("header.catalog")}</span>
            </Link>

            <Link
              to="/cart"
              className="flex flex-col items-center gap-2 text-ggg-gray-500 hover:text-ggg-purple dark:text-gray-300 dark:hover:text-ggg-purple transition-colors"
            >
              <ShoppingCart className="w-6 h-6" />
              <span className="text-sm font-light">{t("header.cart")}</span>
            </Link>

            <Link
              to="/favorites"
              className="flex flex-col items-center gap-2 text-ggg-gray-500 hover:text-ggg-purple dark:text-gray-300 dark:hover:text-ggg-purple transition-colors"
            >
              <Heart className="w-6 h-6" />
              <span className="text-sm font-light">{t("header.favorites")}</span>
            </Link>

            <Link
              to="/profile"
              className="flex flex-col items-center gap-2 text-ggg-gray-500 hover:text-ggg-purple dark:text-gray-300 dark:hover:text-ggg-purple transition-colors"
            >
              <User className="w-6 h-6" />
              <span className="text-sm font-light">{t("header.profile")}</span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

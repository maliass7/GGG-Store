import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import Layout from "@/components/Layout";
import { HelpCircle, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";

const NotFound = () => {
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-20 py-20">
        <div className="flex flex-col items-center justify-center min-h-[500px] text-center space-y-8">
          <h1 className="text-4xl font-normal text-ggg-gray-600">{t("not_found.title")}</h1>

          {/* Illustration */}
          <div className="relative w-80 h-64">
            <div className="absolute inset-0 flex items-center justify-center">
              {/* Laptop illustration */}
              <div className="relative">
                <div className="w-64 h-40 border-4 border-ggg-purple rounded-t-lg relative">
                  {/* Screen */}
                  <div className="absolute inset-4 bg-ggg-gray-100 rounded flex items-center justify-center">
                    <div className="text-center">
                      <div className="text-6xl mb-2">😞</div>
                    </div>
                  </div>
                </div>
                <div className="w-72 h-3 bg-ggg-purple rounded-b-2xl -mt-1"></div>

                {/* Phone illustration */}
                <div className="absolute -left-20 top-8 w-16 h-28 border-4 border-ggg-purple rounded-lg">
                  <div className="absolute inset-2 bg-ggg-gray-100 rounded flex items-center justify-center">
                    <div className="text-2xl">😕</div>
                  </div>
                </div>
              </div>

              {/* Question mark */}
              <div className="absolute -top-4 -right-8">
                <HelpCircle className="w-16 h-16 text-ggg-purple" strokeWidth={1.5} />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-xl text-ggg-gray-500">{t("not_found.hint1")}</p>
            <p className="text-xl text-ggg-gray-500">{t("not_found.hint2")}</p>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-ggg-blue hover:bg-ggg-blue/90 text-white py-3 px-8 rounded-lg font-medium transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
            {t("not_found.reload")}
          </Link>
        </div>
      </div>
    </Layout>
  );
};

export default NotFound;

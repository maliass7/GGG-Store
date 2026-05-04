// ─── ProtectedRoute ───────────────────────────────────────────────────────────
// Web-специфичный guard для приватных страниц.
// Если в auth-сторе нет accessToken — редиректим на /login и запоминаем,
// куда пользователь хотел попасть, чтобы после входа вернуть его обратно.

import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/shared/store/auth.store";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();

  if (!accessToken) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <>{children}</>;
}

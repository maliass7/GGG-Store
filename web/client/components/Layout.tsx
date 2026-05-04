import Header from "./Header";
import Footer from "./Footer";
import MobileTabBar from "./MobileTabBar";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-ggg-gray-50 dark:bg-zinc-950 dark:text-gray-100 transition-colors">
      <Header />
      <main className="flex-1 pb-16 lg:pb-0">{children}</main>
      <Footer />
      <MobileTabBar />
    </div>
  );
}

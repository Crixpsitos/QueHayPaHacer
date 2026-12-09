import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { BottomNav } from "./BottomNav";
import { WeekDock } from "./WeekDock";
import { PageContent } from "../shared/PageContent";

interface HomeLayoutProps {
  children: ReactNode;
}

export const HomeLayout = ({ children }: HomeLayoutProps) => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-zinc-900"
      >
        Saltar al contenido
      </a>
      <Navbar />
      <PageContent id="main-content" >
        {children}
      </PageContent>
      <Footer />
      <WeekDock />
      <BottomNav />
    </div>
  );
};

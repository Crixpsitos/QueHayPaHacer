"use client";

import Link from "@/app/components/ui/navigation/IntentLink"
import Image from "next/image";
import { Plus, X } from "lucide-react";
import { NavLink } from "../../ui/navigation/NavLink";
import { Button } from "../../ui/button/button";
import { NavbarAccountMenu } from "./NavbarAccountMenu";
import { NotificationBell } from "./NotificationBell";
import { CreateSheet, useCreateOptions } from "./CreateSheet";
import { Container } from "../shared/Container";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { useAuth } from "@/app/store/auth/AuthContext";
import { useModalStore } from "@/app/store/modal/modal.store";
import { LoginForm } from "../../feature/auth/LoginForm";
import { startTransition, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { loginModalAction } from "@/app/actions/auth/login-modal.action";
import { Skeleton } from "../../ui/skeleton";

interface ToastState {
  message: string;
  type: "error" | "info";
}

export const Navbar = () => {
  const { user, refreshUser, isHydrating } = useAuth();
  const { closeModal, openModal } = useModalStore();
  const router = useRouter();

  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const showToast = (message: string, type: ToastState["type"] = "info") => {
    setToast({ message, type });
  };

  const routes = [
    { name: "Inicio", href: "/" },
    { name: "Eventos", href: "/eventos" },
    { name: "Actividades", href: "/actividades" },
    { name: "¿Dónde ir?", href: "/donde-ir" },
  ];
  const createOptions = useCreateOptions();


  const handleLoginSuccess = async () => {
    try {
      await refreshUser();
      closeModal();
      startTransition(() => {
        router.push("/eventos/create");
      });
    } catch {
      showToast("No se pudo completar el inicio de sesion.", "error");
    }
  };

  const handleLoginError = (message: string) => {
    showToast(message, "error");
  };

  const openLoginModal = () => {
    openModal(
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
        <div className="relative w-full max-w-md rounded-xl bg-background p-6 shadow-xl">
          <button
            type="button"
            onClick={closeModal}
            className="absolute right-3 top-3 inline-flex items-center justify-center rounded-md p-1 text-muted-foreground hover:bg-muted"
            aria-label="Cerrar modal"
          >
            <X className="size-4" />
          </button>

          <h3 className="mb-1 text-xl font-semibold">Inicia sesión para aportar</h3>
          <p className="mb-5 text-sm text-muted-foreground">
            Accede a tu cuenta para publicar un evento o proponer un sitio.
          </p>

          <LoginForm
            loginAction={loginModalAction}
            onSuccess={handleLoginSuccess}
            onError={handleLoginError}
          />
        </div>
      </div>
    );
  };

  return (
    <header className="border-b border-border bg-background/95 text-foreground backdrop-blur">
      <Container as="nav" aria-label="Principal" className="text-sm font-medium">
        <div className="flex h-16 items-center justify-between lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <div className="justify-self-start">
            <Link prefetch={false}
              href="/"
              className="flex items-center gap-2 whitespace-nowrap font-bold tracking-tight text-primary transition-colors hover:text-primary/80"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              <Image src="/logo.png" alt="" width={28} height={28} className="size-7" priority />
              Que Hay Pa Hacer?
            </Link>
          </div>

          <ul className="hidden items-center justify-self-center gap-1 lg:flex" role="list">
            {routes.map((route) => (
              <li key={route.name}>
                <NavLink
                  href={route.href}
                  className="whitespace-nowrap rounded-full px-2 py-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:px-3"
                  activeClassName="bg-[#FDF2F4] text-primary font-semibold"
                >
                  {route.name}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-self-end gap-2">
            <CreateSheet />

            {isHydrating ? (
              <Skeleton className="hidden h-10 w-36 lg:inline-flex rounded-xl" />
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    className="hidden! lg:inline-flex! bg-primary-dark text-white hover:bg-wine"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Crear
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-64">
                  {createOptions.map(({ href, title, text, icon: Icon }) => (
                    <DropdownMenuItem asChild key={href}>
                      {user ? (
                        <Link prefetch={false} href={href} className="flex items-center gap-3 py-2">
                          <Icon className="size-4 text-primary-dark" aria-hidden />
                          <span><span className="block font-medium">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span>
                        </Link>
                      ) : (
                        <button type="button" onClick={openLoginModal} className="flex w-full items-center gap-3 py-2 text-left">
                          <Icon className="size-4 text-primary-dark" aria-hidden />
                          <span><span className="block font-medium">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span>
                        </button>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <NotificationBell />
            {/* En celular la cuenta vive en la pestaña «Tú» de la barra inferior. */}
            <div className="hidden lg:block">
              <NavbarAccountMenu />
            </div>
          </div>
        </div>
      </Container>
    </header>
  );
};
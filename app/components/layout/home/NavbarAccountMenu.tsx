"use client";

import Link from "@/app/components/ui/navigation/IntentLink"
import { useEffect, useState } from "react";
import { BadgeCheck, Bookmark, CalendarDays, ChevronDown, Home, LogOut, Settings, User as UserIcon } from "lucide-react";

import { getPendingInvitationsCountAction } from "@/app/actions/studio/get-pending-invitations-count.action";
import { getPendingSiteSuggestionsCountAction } from "@/app/actions/site-suggestions/get-pending-site-suggestions-count.action";
import { useLogout } from "./useLogout";
import { useAuth } from "@/app/store/auth/AuthContext";
import { cn } from "@/app/lib/utils/cn";
import { Button } from "../../ui/button/button";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";

function AccountTriggerSkeleton({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div
        aria-hidden="true"
        className="size-11 animate-pulse rounded-full border border-border bg-background/95 shadow-md"
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className="h-9 w-32 animate-pulse rounded-4xl border border-border bg-background"
    />
  );
}

function InviteDot() {
  return <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-background bg-[#D42F3C]" />;
}

export function NavbarAccountMenu({
  compact = false,
  showHome = false,
}: {
  compact?: boolean;
  showHome?: boolean;
} = {}) {
  const { user, isHydrating } = useAuth();
  const handleLogout = useLogout();
  const [rawPending, setPendingInvites] = useState(0);
  const [rawSuggestions, setPendingSuggestions] = useState(0);
  const uid = user?.uid;
  const pendingInvites = uid ? rawPending : 0; // logout oculta el punto sin setState en efecto
  const pendingSuggestions = uid ? rawSuggestions : 0;
  const pendingAlerts = pendingInvites + pendingSuggestions; // el punto del botón avisa de ambos

  // Conteo cacheado en servidor por usuario (ver la action); se refresca al abrir el menú.
  const refreshInvites = () => {
    void getPendingInvitationsCountAction().then(setPendingInvites).catch(() => {});
    void getPendingSiteSuggestionsCountAction().then(setPendingSuggestions).catch(() => {});
  };
  useEffect(() => {
    if (uid) refreshInvites();
  }, [uid]);

  if (isHydrating) {
    return <AccountTriggerSkeleton compact={compact} />;
  }

  const isPremium = user?.profile?.plan === "premium";
  const isCreatorVerified = user?.profile?.creatorVerified === true;
  const participationLabel = user?.profile?.participation === "creator"
    ? "Creador"
    : "Consumidor";
  const planLabel = isPremium ? "Premium" : "Básico";
  const fullName = `${user?.profile?.firstName ?? ""} ${user?.profile?.lastName ?? ""}`.trim();
  const username = user?.profile?.username ?? user?.displayName;
  const displayName = fullName || user?.displayName || username || "Tu cuenta";
  const avatarUrl = user?.profile?.photoURL ?? user?.photoURL;
  const avatarFallback = displayName[0]?.toUpperCase();


  return (
    <DropdownMenu onOpenChange={(open) => open && uid && refreshInvites()}>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <Button
            variant="outline"
            aria-label="Abrir menu de cuenta"
            className="relative size-11 justify-center rounded-full border-border bg-background/95 p-0 shadow-md backdrop-blur"
          >
            {pendingAlerts > 0 && <InviteDot />}
            <Avatar className="size-9">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt={`Foto de perfil de ${displayName}`} /> : null}
              <AvatarFallback>
                {avatarFallback ?? (
                  <UserIcon className="size-5" aria-hidden="true" />
                )}
              </AvatarFallback>
            </Avatar>
          </Button>
        ) : !user ? (
          <Button
            variant="outline"
            aria-label="Abrir menu de cuenta"
            className="h-9 gap-2 px-3"
          >
            <UserIcon className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cuenta</span>
            <ChevronDown className="hidden size-3.5 text-muted-foreground sm:inline" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            variant="outline"
            aria-label="Abrir menu de cuenta"
            className="relative h-9 gap-1.5 pl-1.5 pr-2"
          >
            <Avatar size="sm">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt={`Foto de perfil de ${displayName}`} /> : null}
              <AvatarFallback>
                {avatarFallback ?? (
                  <UserIcon className="size-3.5" aria-hidden="true" />
                )}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-28 truncate text-sm sm:inline md:hidden lg:inline">
              {username ? `@${username}` : displayName}
            </span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            {pendingAlerts > 0 && <InviteDot />}
          </Button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56" sideOffset={8}>
        <DropdownMenuLabel className="pb-2 font-normal">
          <div className="flex flex-col gap-0.5">
            <span className="truncate font-semibold text-foreground">
              {displayName}
            </span>
            {username && (
              <span className="truncate text-xs text-muted-foreground">
                @{username}
              </span>
            )}
            <span className="mt-1 truncate text-xs text-muted-foreground">
              {participationLabel} · {planLabel}
            </span>
            {isCreatorVerified && (
              <span className="mt-1 flex items-center gap-1 text-xs font-medium text-primary">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                Creador verificado por QHPA
              </span>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {showHome && (
          <>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/" className={cn("flex items-center gap-2")}>
                <Home className="size-4" aria-hidden="true" />
                Volver al inicio
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}

        {!user && (
          <>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/login">Iniciar sesión</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/register">Crear cuenta</Link>
            </DropdownMenuItem>
          </>
        )}

        {user && (
          <>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/profile" className={cn("flex items-center gap-2 font-semibold")}>
                <UserIcon className="size-4" aria-hidden="true" />
                Mi perfil
                {pendingAlerts > 0 && (
                  <span className="ml-auto rounded-full bg-[#D42F3C] px-1.5 text-xs font-semibold text-white">
                    <span className="sr-only">{pendingAlerts} pendientes: </span>
                    {pendingAlerts}
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/mis-planes" className={cn("flex items-center gap-2")}>
                <Bookmark className="size-4" aria-hidden="true" />
                Mis planes
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/mis-eventos" className={cn("flex items-center gap-2")}>
                <CalendarDays className="size-4" aria-hidden="true" />
                Mis eventos
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link prefetch={false} href="/profile?ajustes=1" className={cn("flex items-center gap-2")}>
                <Settings className="size-4" aria-hidden="true" />
                Ajustes
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <form action={handleLogout}>
              <DropdownMenuItem asChild variant="destructive">
                <button type="submit" className={cn("flex w-full items-center gap-2 text-left")}>
                  <LogOut className="size-4" aria-hidden="true" />
                  Cerrar sesión
                </button>
              </DropdownMenuItem>
            </form>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

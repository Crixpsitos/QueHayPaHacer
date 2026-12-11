"use client"

import Link from "@/app/components/ui/navigation/IntentLink"
import { Home, LogOut, UserRound } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/app/components/ui/dropdown-menu"
import { useStudioLogout } from "./useStudioLogout"

/** Tarjeta de la persona al pie del menú: nombre, «Ver mi perfil público» y un menú con inicio, perfil y cerrar sesión. */
export function StudioUserCard({ displayName, email, photoURL }: { displayName: string; email?: string; photoURL?: string }) {
  const logout = useStudioLogout()
  const first = displayName.trim().split(/\s+/)[0] || displayName
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-brand-cream px-3 py-3">
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Menú de tu cuenta" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <Avatar className="size-9">
            <AvatarImage src={photoURL} alt="" />
            <AvatarFallback className="bg-primary text-sm font-bold text-white">{first.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-56">
          <DropdownMenuLabel className="flex flex-col">
            <span className="truncate text-sm font-semibold">{displayName}</span>
            {email && <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href="/" className="cursor-pointer"><Home className="mr-2 size-4" />Volver al inicio</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link href="/profile" className="cursor-pointer"><UserRound className="mr-2 size-4" />Volver al perfil</Link></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void logout()} className="cursor-pointer text-primary focus:bg-primary-light focus:text-primary"><LogOut className="mr-2 size-4" />Cerrar sesión</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="min-w-0">
        <p className="truncate font-heading text-[15px] font-bold leading-tight text-zinc-900">{first}</p>
        <Link href="/profile" className="text-[12px] text-zinc-600 hover:text-primary hover:underline">Ver mi perfil público</Link>
      </div>
    </div>
  )
}

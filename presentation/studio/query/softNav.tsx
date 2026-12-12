"use client"

import type { ReactNode } from "react"

/** Cambia solo la URL (sin pedir nada al servidor). Next sincroniza `useSearchParams` con `history.pushState/replaceState`. */
export const softNavigate = (href: string, replace = false) => (replace ? window.history.replaceState(null, "", href) : window.history.pushState(null, "", href))

/**
 * Enlace «suave» del modo cliente de Studio: es un <a> normal (compartible, abre en pestaña nueva) pero el clic simple solo cambia
 * la URL; la pantalla se recalcula desde la caché. Sin prefetch (no es un Link de Next), así que no genera peticiones.
 */
export function SoftLink({ href, children, ...rest }: { href: string; children: ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        rest.onClick?.(e)
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        softNavigate(href)
      }}
    >
      {children}
    </a>
  )
}

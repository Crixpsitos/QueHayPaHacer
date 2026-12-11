import { cva, type VariantProps } from "class-variance-authority"
import { Badge } from "@/app/components/ui/badge"
import { cn } from "@/app/lib/utils/cn"

/** Etiqueta del Studio (estado, salud, tipo). Un solo lugar para los tonos del diseño: bien (verde), atención (ámbar), marca (vinotinto) y neutro. */
const chip = cva("h-auto gap-1 px-2.5 py-0.5 text-xs font-semibold", {
  variants: {
    tone: {
      good: "bg-[#ECFDF3] text-[#15803D]",
      warn: "bg-[#FFF4E0] text-[#B45309]",
      brand: "bg-[#FDF2F4] text-[#9B0A26]",
      neutral: "bg-[#F4F4F5] text-[#3F3F46]",
      cream: "bg-brand-cream text-[#B45309]",
    },
  },
  defaultVariants: { tone: "neutral" },
})

export function Chip({ tone, className, ...props }: React.ComponentProps<typeof Badge> & VariantProps<typeof chip>) {
  return <Badge variant="secondary" className={cn(chip({ tone }), className)} {...props} />
}

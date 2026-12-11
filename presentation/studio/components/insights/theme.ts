/** Paleta de marca del Estudio profesional: vinotinto, rojo, amarillo y blanco. Nunca negro (el texto usa zinc, no es superficie). */
export const BRAND = {
  wine: "#9B0A26",
  red: "#D42F3C",
  gold: "#FFB703",
  light: "#FDF2F4",
  cream: "#FFF8E7",
  line: "#E4E4E7",
  ink: "#18181B",
  muted: "#52525B",
  good: "#15803D",
  goodBg: "#ECFDF3",
  warn: "#B45309",
  warnBg: "#FFF4E0",
  track: "#F4F4F5",
  grid: "#EDEDF0",
} as const

/** Una sola tonalidad, de claro a oscuro: cada paso del embudo es más intenso que el anterior solo por orden, no por color nuevo. */
export const SEQ = ["#9B0A26", "#C21F3A", "#E0606F", "#F2AEB9"] as const

const nf = new Intl.NumberFormat("es-CO")
export const num = (n: number) => nf.format(Math.round(n))
export const dec1 = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 1 })
export const cop = (n: number) => `$${nf.format(Math.round(n))}`
export const copShort = (n: number) => (n >= 1_000_000 ? `$${dec1(n / 1_000_000)} M` : cop(n))

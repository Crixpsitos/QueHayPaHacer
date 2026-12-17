import { createHash } from "node:crypto"
import { DEFAULT_COMMISSION, type CommissionRules } from "./commission"

export interface Clause { title: string; body: string }
export type TemplateStatus = "draft" | "published" | "archived"
export interface ContractTemplate {
  id: string; version: number; name: string; clauses: Clause[]; commission: CommissionRules; termDays: number
  status?: TemplateStatus
}
export interface PartyData { fullName: string; document: string; email: string; city: string }

/** Datos de QHPA (persona natural). Los edita el admin en «Datos de cobro»; el texto del contrato los toma de aquí. */
export interface QhpaBilling {
  fullName: string; document: string; address: string; email: string
  ivaResponsible: boolean; einvoice: boolean; ivaRate: number
}
/** Sin datos configurados: salen entre corchetes y el contrato NO se puede publicar hasta completarlos. */
export const PENDING_QHPA: QhpaBilling = { fullName: "[Nombre de QHPA]", document: "[Cédula de QHPA]", address: "[Domicilio de QHPA]", email: "", ivaResponsible: false, einvoice: false, ivaRate: 19 }

const cop = (n: number) => `$${n.toLocaleString("es-CO")}`
export const maskDocument = (d: string) => (d.length > 4 ? `···${d.slice(-4)}` : d)

/** Plantilla por defecto (persona natural). Lo que va entre [corchetes] lo completa el abogado/contador ANTES de producción: nunca se inventa texto legal definitivo. */
export function defaultTemplate(): ContractTemplate {
  return {
    id: "default", version: 1, name: "[Nombre del contrato]", commission: DEFAULT_COMMISSION, termDays: 365,
    clauses: [
      { title: "Partes", body: "De una parte, {qhpa_nombre}, persona natural, identificada con cédula {qhpa_cedula}, con domicilio en {qhpa_domicilio}, quien actúa en nombre propio y en adelante será QHPA. De otra parte, {nombre}, persona natural, documento {documento}, domiciliado en {ciudad}, correo {correo}, en adelante EL ORGANIZADOR." },
      { title: "Objeto", body: "[Texto del abogado: servicio de plataforma tecnológica que QHPA presta al organizador para publicar eventos y gestionar inscripciones.]" },
      { title: "Comisión", body: "EL ORGANIZADOR reconoce a QHPA, por el servicio de plataforma, una comisión del {pct_bajo} % del valor de cada entrada de menos de {corte}, y del {pct_alto} % desde ese valor. Las entradas gratuitas no generan comisión. Estos valores {iva_texto}. [Texto del abogado: causación y forma de pago]" },
      { title: "Recaudo y pago de la comisión", body: "El organizador recibe directamente el pago de quienes se inscriben y le paga a QHPA la comisión causada. [Texto del abogado: plazo para pagar, mora y consecuencias de no pagar, por ejemplo suspender el cobro]" },
      { title: "Facturación e IVA", body: "QHPA entregará {soporte} por la comisión de cada periodo. [Texto del contador: confirmar el tratamiento de IVA y el documento soporte]" },
      { title: "Vigencia y terminación", body: "Un año desde la firma, renovable. Cualquiera de las partes puede terminarlo avisando con [Y] días de anticipación." },
      { title: "Firma electrónica", body: "Las partes acuerdan que este contrato se firma con un código de un solo uso enviado al correo verificado de cada firmante, que cada firma queda registrada con fecha, hora, dirección IP y la huella SHA-256 del texto, y que este mecanismo es confiable y apropiado para este contrato, conforme a la Ley 527 de 1999 y el Decreto 2364 de 2012. [Texto del abogado: revisar el acuerdo]" },
      { title: "Datos personales", body: "QHPA trata los datos personales conforme a la Ley 1581 de 2012 y su política de tratamiento. [Texto del abogado: enlace y alcance]" },
      { title: "Solución de conflictos", body: "Las partes buscan primero un acuerdo directo. Si no lo logran, acuden a conciliación en [centro de conciliación] o a la jurisdicción civil. [Texto final: revisión del abogado]" },
    ],
  }
}

export function templateVars(t: ContractTemplate, party: PartyData, q: QhpaBilling): Record<string, string> {
  const c = t.commission
  return {
    nombre: party.fullName, documento: party.document, ciudad: party.city, correo: party.email,
    qhpa_nombre: q.fullName, qhpa_cedula: q.document, qhpa_domicilio: q.address,
    pct_bajo: String(c.cheapPct), pct_alto: String(c.pct), corte: cop(c.cheapBelow),
    iva_texto: q.ivaResponsible ? `se incrementan con el IVA del ${q.ivaRate} %` : "no causan IVA, porque QHPA no es responsable de este impuesto",
    soporte: q.einvoice ? "factura electrónica" : "una cuenta de cobro",
  }
}
const fill = (s: string, v: Record<string, string>) => s.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in v ? v[k] : m))

/** Texto canónico (el que se firma y se hashea): título + cláusulas numeradas con los datos ya puestos. */
export function renderContractText(t: ContractTemplate, number: string, party: PartyData, q: QhpaBilling = PENDING_QHPA): string {
  const v = templateVars(t, party, q)
  const body = t.clauses.map((c, i) => `CLÁUSULA ${i + 1}. ${c.title.toUpperCase()}. ${fill(c.body, v)}`).join("\n\n")
  return `CONTRATO DE ${t.name.toUpperCase()}\n${number} · Versión ${t.version}\n\n${body}`
}

export const sha256Hex = (s: string) => createHash("sha256").update(s, "utf8").digest("hex")
/** Código corto para verificar un documento en /v/[código]. */
export const verifyCodeOf = (hash: string) => hash.slice(0, 12)
/** Textos que siguen sin completar (entre corchetes): se avisan al admin, nunca se ocultan. */
export const pendingMarkers = (text: string): string[] => (text.match(/\[[^\]]+\]/g) ?? []) as string[]

/** Qué falta para poder publicar una plantilla con los datos de QHPA actuales. Vacío = se puede publicar. */
export function publishBlockers(t: ContractTemplate, q: QhpaBilling | null): string[] {
  const dummy: PartyData = { fullName: "Nombre", document: "1234567890", email: "a@b.co", city: "Ciudad" }
  const text = renderContractText(t, "QHPA-C-0000-0000", dummy, q ?? PENDING_QHPA)
  const out = [...new Set(pendingMarkers(text))]
  if (!q || !q.email.trim()) out.push("[Correo de QHPA para contratos]")
  return out
}
export const canPublish = (t: ContractTemplate, q: QhpaBilling | null) => publishBlockers(t, q).length === 0

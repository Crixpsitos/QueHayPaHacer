import { createHash } from "node:crypto"
import { DEFAULT_COMMISSION, type CommissionRules } from "./commission"

export interface Clause { title: string; body: string }
export interface ContractTemplate { id: string; version: number; name: string; clauses: Clause[]; commission: CommissionRules; termDays: number }
export interface PartyData { fullName: string; document: string; email: string; city: string }

const cop = (n: number) => `$${n.toLocaleString("es-CO")}`
export const maskDocument = (d: string) => (d.length > 4 ? `···${d.slice(-4)}` : d)

/** Plantilla por defecto. Lo que va entre [corchetes] lo completa QHPA/abogado ANTES de producción: nunca se inventa texto legal definitivo. */
export function defaultTemplate(): ContractTemplate {
  const c = DEFAULT_COMMISSION
  return {
    id: "default", version: 1, name: "[Nombre del contrato]", commission: c, termDays: 365,
    clauses: [
      { title: "Partes", body: "De una parte, QHPA [razón social], NIT [X], domiciliada en [ciudad], representada por [representante]. De otra parte, <<nombre>>, persona natural, documento <<documento>>, domiciliado en <<ciudad>>, correo <<correo>>, en adelante EL ORGANIZADOR." },
      { title: "Objeto", body: "[Texto del abogado: el organizador encarga a QHPA la venta de entradas por la plataforma para sus eventos con cobro.]" },
      { title: "Comisión", body: `QHPA recibe el ${c.cheapPct} % del valor de cada entrada vendida cuando su precio es menor a ${cop(c.cheapBelow)}, y el ${c.pct} % cuando es igual o mayor. Las entradas gratuitas no generan comisión. [Texto del abogado]` },
      { title: "Recaudo y pago", body: "[Texto del abogado: quién recibe el dinero, plazos y soporte de cada pago.] El organizador recibe el pago directamente de quien se inscribe." },
      { title: "Vigencia y terminación", body: "Un año desde la firma, renovable. Cualquiera de las partes puede terminarlo avisando con [Y] días." },
      { title: "Firma electrónica", body: "Las partes acuerdan que la firma con código enviado al correo verificado es válida y las vincula, conforme a la Ley 527 de 1999 y el Decreto 2364 de 2012." },
      { title: "Datos personales", body: "QHPA trata los datos conforme a la Ley 1581 de 2012 y su política de privacidad." },
      { title: "Solución de conflictos", body: "Las partes buscan primero un acuerdo directo. Si no lo logran, acuden a conciliación en un centro de conciliación de la Cámara de Comercio o a la jurisdicción civil. [Texto final: revisión del abogado]" },
    ],
  }
}

/** Texto canónico (el que se firma y se hashea): título + cláusulas numeradas con los datos de la parte ya puestos. */
export function renderContractText(t: ContractTemplate, number: string, party: PartyData): string {
  const fill = (s: string) => s.replace("<<nombre>>", party.fullName).replace("<<documento>>", party.document).replace("<<ciudad>>", party.city).replace("<<correo>>", party.email)
  const body = t.clauses.map((c, i) => `CLÁUSULA ${i + 1}. ${c.title.toUpperCase()}. ${fill(c.body)}`).join("\n\n")
  return `CONTRATO DE ${t.name.toUpperCase()}\n${number} · Versión ${t.version}\n\n${body}`
}

export const sha256Hex = (s: string) => createHash("sha256").update(s, "utf8").digest("hex")
/** Código corto para verificar un documento en /v/[código]. */
export const verifyCodeOf = (hash: string) => hash.slice(0, 12)
/** Textos que siguen sin completar (entre corchetes): se avisan al admin, nunca se ocultan. */
export const pendingMarkers = (text: string) => (text.match(/\[[^\]]+\]/g) ?? []) as string[]

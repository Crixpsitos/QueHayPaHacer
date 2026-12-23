import { randomBytes } from "node:crypto"
import { allConsents, contractNumber, hasActiveContract, isActive, type ContractDoc, type Consents } from "@/domain/entities/contracts/contract"
import { canResendOtp, checkOtp, generateOtp, newOtpState } from "@/domain/entities/contracts/otp"
import { PENDING_QHPA, defaultTemplate, renderContractText, sha256Hex, verifyCodeOf, type ContractTemplate, type PartyData, type QhpaBilling } from "@/domain/entities/contracts/template"
import type { IEmailService } from "@/domain/services/IEmailService"

export interface ContractsRepo {
  /** Número consecutivo por año (transacción). */
  nextSeq(year: number): Promise<number>
  create(doc: ContractDoc): Promise<void>
  get(id: string): Promise<ContractDoc | null>
  listByOwner(ownerUid: string): Promise<ContractDoc[]>
  findByVerifyCode(code: string): Promise<ContractDoc | null>
  update(id: string, patch: Partial<ContractDoc>): Promise<void>
}

/** Plantilla publicada por el admin y datos de QHPA. Sin plantilla publicada se usa la del código (solo develop: en producción la función está apagada). */
export interface ContractSources { getPublishedTemplate(): Promise<ContractTemplate | null>; getBilling(): Promise<QhpaBilling | null> }

export type SendCodeResult = { ok: true } | { ok: false; error: string }
export type SignResult = { ok: true; contract: ContractDoc } | { ok: false; error: string }
export interface PublicVerification { number: string; status: ContractDoc["status"]; signedAt: number | null; textHash: string; party: string }

const YEAR_MS = 365 * 24 * 3600_000
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max)
const maskName = (n: string) => n.split(" ").map((w, i) => (i === 0 ? w : `${w[0] ?? ""}.`)).join(" ")

export class ContractsService {
  constructor(
    private readonly repo: ContractsRepo,
    private readonly email: IEmailService,
    private readonly now: () => number = Date.now,
    private readonly newId: () => string = () => randomBytes(12).toString("hex"),
    private readonly newCode: () => string = () => generateOtp(),
    private readonly newSalt: () => string = () => randomBytes(8).toString("hex"),
    private readonly sources?: ContractSources,
    /** Dibuja el correo del código; sin esto se usa un HTML mínimo (pruebas). */
    private readonly renderCodeHtml?: (a: { title: string; intro: string; code: string; minutes: number; reference: string; referenceLabel: string }) => Promise<string>,
  ) {}

  private async templateAndQhpa(): Promise<{ tpl: ContractTemplate; q: QhpaBilling }> {
    const [tpl, q] = this.sources ? await Promise.all([this.sources.getPublishedTemplate(), this.sources.getBilling()]) : [null, null]
    return { tpl: tpl ?? defaultTemplate(), q: q ?? PENDING_QHPA }
  }

  /** ¿Puede cobrar? Tiene un contrato vigente (consulta, sin tareas programadas). */
  async canCharge(uid: string): Promise<boolean> {
    return hasActiveContract(await this.repo.listByOwner(uid), this.now())
  }

  /** Contratos del usuario sin texto largo ni datos de seguridad (OTP). */
  async list(uid: string): Promise<ContractDoc[]> {
    return (await this.repo.listByOwner(uid)).map(({ otp: _otp, ...c }) => c as ContractDoc)
  }

  async get(uid: string, id: string): Promise<ContractDoc | null> {
    const c = await this.repo.get(id)
    if (!c || c.ownerUid !== uid) return null
    const { otp: _otp, ...rest } = c
    return rest as ContractDoc
  }

  /** Texto para leer antes de dar datos: no crea nada ni consume número. */
  async preview(): Promise<string> {
    const { tpl, q } = await this.templateAndQhpa()
    return renderContractText(tpl, "(se asigna al generarlo)", { fullName: "[tu nombre completo]", document: "[tu cédula o NIT]", email: "[tu correo]", city: "[tu ciudad]" }, q)
  }

  /** Contrato por defecto: reutiliza uno vigente o pendiente; si no, crea uno nuevo con los datos de la parte. */
  async ensureDefault(uid: string, partyIn: PartyData): Promise<ContractDoc> {
    const party: PartyData = { fullName: clean(partyIn.fullName, 80), document: clean(partyIn.document, 20), email: clean(partyIn.email, 120).toLowerCase(), city: clean(partyIn.city, 60) }
    if (!party.fullName || !/^[0-9A-Za-z.\-]{5,20}$/.test(party.document) || !/^\S+@\S+\.\S+$/.test(party.email) || !party.city) throw new Error("Revisa nombre, documento, correo y ciudad.")
    const now = this.now()
    const mine = await this.repo.listByOwner(uid)
    const active = mine.find((c) => isActive(c, now))
    if (active) return active
    const pending = mine.find((c) => c.status === "awaiting_signature" && c.kind === "default")
    if (pending) {
      // Datos corregidos antes de firmar → se vuelve a armar el texto (nueva huella).
      const { tpl, q } = await this.templateAndQhpa()
      const text = renderContractText(tpl, pending.number, party, q)
      const next = { party, text, textHash: sha256Hex(text), verifyCode: verifyCodeOf(sha256Hex(text)), templateId: tpl.id, templateVersion: tpl.version }
      await this.repo.update(pending.id, { ...next, otp: undefined, audit: [...pending.audit, { at: now, event: "datos_actualizados" }] })
      return { ...pending, ...next, otp: undefined }
    }
    const { tpl, q } = await this.templateAndQhpa()
    const number = contractNumber(new Date(now).getUTCFullYear(), await this.repo.nextSeq(new Date(now).getUTCFullYear()))
    const text = renderContractText(tpl, number, party, q)
    const textHash = sha256Hex(text)
    const doc: ContractDoc = { id: this.newId(), number, ownerUid: uid, templateId: tpl.id, templateVersion: tpl.version, kind: "default", status: "awaiting_signature", party, text, textHash, verifyCode: verifyCodeOf(textHash), createdAt: now, audit: [{ at: now, event: "creado" }] }
    await this.repo.create(doc)
    return doc
  }

  async sendCode(uid: string, id: string): Promise<SendCodeResult> {
    const c = await this.repo.get(id)
    if (!c || c.ownerUid !== uid) return { ok: false, error: "Contrato no encontrado." }
    if (c.status !== "awaiting_signature") return { ok: false, error: "Este contrato ya no espera firma." }
    const now = this.now()
    if (!canResendOtp(c.otp ?? null, now)) return { ok: false, error: "Espera un minuto para pedir otro código." }
    const code = this.newCode()
    const res = await this.email.send({
      to: c.party.email, subject: `Tu código para firmar ${c.number}`, fromName: "Qué Hay Pa Hacer",
      text: `Tu código para firmar el contrato ${c.number} es ${code}. Vale 10 minutos. Si no lo pediste, ignora este correo.`,
      html: this.renderCodeHtml
        ? await this.renderCodeHtml({ title: "Tu código para firmar el contrato", intro: "Pediste firmar un contrato en Qué Hay Pa Hacer. Usa este código para confirmar que eres tú.", code, minutes: 10, reference: c.number, referenceLabel: "Contrato" })
        : `<p>Tu código para firmar el contrato <b>${c.number}</b> es:</p><p style="font-size:28px;letter-spacing:6px;font-weight:700">${code}</p><p>Vale 10 minutos. Si no lo pediste, ignora este correo.</p>`,
      tags: [{ name: "kind", value: "contract_otp" }],
    })
    if (!res.ok) return { ok: false, error: "No pudimos enviar el código. Intenta de nuevo." }
    await this.repo.update(id, { otp: newOtpState(code, this.newSalt(), now), audit: [...c.audit, { at: now, event: "codigo_enviado" }] })
    return { ok: true }
  }

  /** Firma: código + 3 consentimientos. La contrafirma del contrato por defecto es automática (decisión 2026-12-17). */
  async sign(uid: string, id: string, input: { code: string; consents: Partial<Consents>; ip: string; ua: string }): Promise<SignResult> {
    const c = await this.repo.get(id)
    if (!c || c.ownerUid !== uid) return { ok: false, error: "Contrato no encontrado." }
    if (c.status !== "awaiting_signature") return { ok: false, error: "Este contrato ya no espera firma." }
    if (!allConsents(input.consents)) return { ok: false, error: "Debes aceptar los tres consentimientos." }
    if (!c.otp) return { ok: false, error: "Primero pide el código." }
    const now = this.now()
    const chk = checkOtp(c.otp, input.code, now)
    if (!chk.ok) {
      await this.repo.update(id, { otp: { ...c.otp, attempts: c.otp.attempts + 1 }, audit: [...c.audit, { at: now, event: `codigo_${chk.reason}`, ip: input.ip }] })
      return { ok: false, error: chk.reason === "expired" ? "El código venció. Pide otro." : chk.reason === "locked" ? "Demasiados intentos. Pide otro código." : `Código incorrecto. Te quedan ${chk.attemptsLeft} intentos.` }
    }
    const rest: Partial<ContractDoc> = {
      status: "active", signedAt: now, countersignedAt: now, validUntil: now + YEAR_MS,
      signature: { at: now, ip: clean(input.ip, 64), ua: clean(input.ua, 200), consents: input.consents as Consents, emailVerified: c.party.email },
      countersign: { mode: "auto", by: "plantilla", at: now },
      audit: [...c.audit, { at: now, event: "firmado", ip: input.ip, detail: c.textHash }, { at: now, event: "contrafirmado_auto" }],
    }
    await this.repo.update(id, { ...rest, otp: undefined })
    const { otp: _o, ...done } = { ...c, ...rest }
    return { ok: true, contract: done as ContractDoc }
  }

  /** Verificación pública: solo lo mínimo (sin documento, sin correo, sin texto). */
  async verify(code: string): Promise<PublicVerification | null> {
    if (!/^[0-9a-f]{12}$/.test(code)) return null
    const c = await this.repo.findByVerifyCode(code)
    if (!c || c.status === "awaiting_signature") return null
    return { number: c.number, status: isActive(c, this.now()) ? "active" : c.status === "active" ? "ended" : c.status, signedAt: c.signedAt ?? null, textHash: c.textHash, party: maskName(c.party.fullName) }
  }
}

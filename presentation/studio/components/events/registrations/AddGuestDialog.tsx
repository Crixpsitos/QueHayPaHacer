"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, TriangleAlert } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Checkbox } from "@/app/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/app/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/app/components/ui/field";
import { Input } from "@/app/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/app/components/ui/select";
import { Textarea } from "@/app/components/ui/textarea";
import { addGuestAction, type AddGuestResult } from "@/app/actions/events/add-guest.action";
import { notifyIncomeChanged } from "@/presentation/events/components/EventIncomeCard";
import { CopyButton } from "@/presentation/shared/components/CopyButton";
import { GUEST_MAX_QUANTITY, guestRoom } from "@/domain/entities/EventRegistration/guest";
import type { PayTier } from "@/domain/entities/EventRegistration/payment";

const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface GuestContext {
  /** Cupo total del evento y cuántos hay inscritos (para topar las entradas). */
  capacity?: number | null;
  registered: number;
  /** ¿Está configurado el envío de correos? Si no, «Enviarle su entrada» queda deshabilitada. */
  emailEnabled: boolean;
}

/**
 * «Agregar persona»: alta manual de quien se inscribió por WhatsApp o llega a la puerta. Nombre y correo obligatorios, categoría y
 * cantidad de entradas, check-in inmediato y envío de la entrada por correo. Cada entrada tiene su QR. El servidor revalida todo.
 */
export function AddGuestDialog({ eventId, tiers, trigger, ctx }: { eventId: string; tiers: PayTier[]; trigger: ReactNode; ctx: GuestContext }) {
  const router = useRouter();
  const sortedTiers = [...tiers].sort((a, b) => a.amount - b.amount);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [document, setDocument] = useState("");
  const [tier, setTier] = useState(sortedTiers[0]?.name ?? "");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [checkedIn, setCheckedIn] = useState(false);
  const [sendEmail, setSendEmail] = useState(ctx.emailEnabled);
  const [touched, setTouched] = useState(false);
  const [res, setRes] = useState<AddGuestResult | null>(null);

  const room = guestRoom(ctx.capacity, ctx.registered, quantity);
  const maxQty = ctx.capacity && ctx.capacity > 0 ? Math.max(1, Math.min(GUEST_MAX_QUANTITY, ctx.capacity - ctx.registered)) : GUEST_MAX_QUANTITY;
  const nameErr = name.trim().length < 2 ? "Escribe el nombre completo." : null;
  const emailErr = !email.trim() ? "El correo es obligatorio." : !EMAIL_RE.test(email.trim()) ? "El correo no parece válido." : null;
  const invalid = Boolean(nameErr || emailErr);

  const reset = () => { setName(""); setEmail(""); setPhone(""); setDocument(""); setNote(""); setQuantity(1); setCheckedIn(false); setTouched(false); };

  const submit = async (waitlist = false) => {
    setTouched(true);
    if (invalid) return;
    setBusy(true);
    const r = await addGuestAction(eventId, { name, email, phone, document, note, quantity, checkedIn, sendEmail: sendEmail && ctx.emailEnabled, waitlist, tier: tiers.length ? tier : undefined }).catch(() => ({ success: false as const, error: "No se pudo agregar. Intenta de nuevo." }));
    setBusy(false);
    setRes(r);
    if (r.success) { reset(); notifyIncomeChanged(); router.refresh(); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setRes(null); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-7">
        <DialogHeader>
          <DialogTitle className="font-heading text-[22px] font-extrabold">Agregar persona</DialogTitle>
          <DialogDescription>Para quien se inscribió por WhatsApp o llega a la puerta. Le creamos su entrada con QR. Los datos personales son solo para enviarle su entrada.</DialogDescription>
        </DialogHeader>

        {res?.success ? (
          <div role="status" className="grid gap-3 rounded-2xl bg-[#ECFDF3] p-4">
            <p className="text-[15px] font-bold text-[#15803D]">
              {res.waitlist ? `${res.name} quedó en la lista de espera.` : `Listo: ${res.name} quedó inscrita${res.urls.length > 1 ? ` con ${res.urls.length} entradas` : ""}.`}
            </p>
            {res.emailed && <p className="text-sm text-zinc-700">Le enviamos su entrada por correo.</p>}
            {res.emailOff && <p className="text-sm text-[#B45309]">El envío de correos no está configurado: comparte la entrada por WhatsApp o con el enlace.</p>}
            {!res.waitlist && (
              <div className="flex flex-wrap gap-2">
                <Button asChild size="lg" className="h-10 px-4"><a href={res.whatsappHref} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />Enviar por WhatsApp</a></Button>
                <CopyButton text={res.urls.join("\n")} label={res.urls.length > 1 ? "Copiar enlaces" : "Copiar enlace"} />
              </div>
            )}
            <Button type="button" variant="outline" size="lg" onClick={() => setRes(null)} className="h-10 w-fit px-4">Agregar otra persona</Button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
            <FieldGroup className="gap-4">
              <Field data-invalid={touched && Boolean(nameErr)}>
                <FieldLabel htmlFor="guest-name">Nombre completo *</FieldLabel>
                <Input id="guest-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ana María Ruiz" autoComplete="off" aria-invalid={touched && Boolean(nameErr)} className="h-11 rounded-xl" />
                {touched && nameErr && <FieldError>{nameErr}</FieldError>}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={touched && Boolean(emailErr)}>
                  <FieldLabel htmlFor="guest-email">Correo *</FieldLabel>
                  <Input id="guest-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ana@correo.com" autoComplete="off" aria-invalid={touched && Boolean(emailErr)} className="h-11 rounded-xl" />
                  {touched && emailErr && <FieldError>{emailErr}</FieldError>}
                </Field>
                <Field>
                  <FieldLabel htmlFor="guest-phone">WhatsApp (opcional)</FieldLabel>
                  <Input id="guest-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 123 4567" autoComplete="off" className="h-11 rounded-xl" />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="guest-doc">Documento (opcional)</FieldLabel>
                  <Input id="guest-doc" value={document} onChange={(e) => setDocument(e.target.value)} maxLength={20} placeholder="Cédula" autoComplete="off" className="h-11 rounded-xl" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="guest-qty">Entradas</FieldLabel>
                  <Input id="guest-qty" type="number" min={1} max={maxQty} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))} className="h-11 rounded-xl" />
                  <FieldDescription>{ctx.capacity ? `Quedan ${Math.max(0, ctx.capacity - ctx.registered)} cupos.` : "Una por persona; máximo 10."}</FieldDescription>
                </Field>
              </div>
              {tiers.length > 1 && (
                <Field>
                  <FieldLabel htmlFor="guest-tier">Categoría de la entrada</FieldLabel>
                  <Select value={tier} onValueChange={setTier}>
                    <SelectTrigger id="guest-tier" className="h-11 w-full rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>{sortedTiers.map((t) => <SelectItem key={t.name} value={t.name}>{t.name} · {cop(t.amount)}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="guest-note">Cómo se enteró o nota interna (opcional)</FieldLabel>
                <Textarea id="guest-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="Por Instagram, amiga de Laura…" className="rounded-xl" />
                <FieldDescription>Solo la ve quien organiza.</FieldDescription>
              </Field>
              <div className="grid gap-3 rounded-2xl bg-brand-cream p-4">
                <label className="flex items-center gap-3 text-[14px] font-semibold text-foreground"><Checkbox checked={checkedIn} onCheckedChange={(v) => setCheckedIn(v === true)} />Marcar como ya ingresó</label>
                <label className={`flex items-center gap-3 text-[14px] font-semibold ${ctx.emailEnabled ? "text-foreground" : "text-zinc-500"}`}><Checkbox checked={sendEmail && ctx.emailEnabled} disabled={!ctx.emailEnabled} onCheckedChange={(v) => setSendEmail(v === true)} />Enviarle su entrada por correo</label>
                {!ctx.emailEnabled && <p className="-mt-1 pl-7 text-xs text-[#B45309]">El envío de correos no está configurado en este ambiente.</p>}
              </div>
            </FieldGroup>

            {res && !res.success && (
              <div role="alert" className="mt-4 grid gap-2 rounded-2xl bg-[#FFF4E0] p-4">
                <p className="flex items-start gap-2 text-sm font-semibold text-[#B45309]"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{res.error}</p>
                {res.full && <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => void submit(true)} className="h-10 w-fit px-4">Agregar a la lista de espera</Button>}
              </div>
            )}
            {!res && !room.fits && <p className="mt-4 text-sm text-[#B45309]">No caben {quantity} entradas: quedan {room.remaining}. Podrás ponerla en lista de espera.</p>}

            <DialogFooter className="mt-5">
              <Button type="submit" size="lg" disabled={busy} className="h-11 px-6 text-[15px] font-bold">{busy && <Loader2 className="animate-spin" aria-hidden />}{quantity > 1 ? `Crear ${quantity} entradas` : "Crear entrada"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

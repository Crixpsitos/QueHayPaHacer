const TOPICS: { q: string; a: string }[] = [
  { q: "Cómo usar el check-in con QR", a: "En tu evento, pestaña Asistencia, está la «Puerta del evento»: abre su QR en el celular de quien recibe a la gente y escanea la entrada de cada persona, o escribe su código. Quien tenga el rol Check-in también puede hacerlo." },
  { q: "Cómo funciona la lista de espera", a: "Con inscripción por enlace externo y cupos, «Me interesa» reserva un hueco por 24 horas. Si no lo confirmas (ingresa o paga), se libera y pasa a quien espera, en orden. Quien espera 24 horas sin cupo se deniega y se le avisa." },
  { q: "Cómo invitar a un colaborador", a: "En Colaboradores, busca a la persona por nombre o correo, elige su rol y envía la invitación. Cuando acepte, podrás darle acceso a tus eventos. Si no tiene cuenta, crea un perfil externo para acreditarla." },
  { q: "En cuánto responden", a: "Con Premium, el equipo te contesta por correo en menos de 24 horas. No es un chat en vivo." },
];

/** «Antes de escribir»: respuestas cortas a lo que más se pregunta, sin salir de la página. */
export function HelpBefore() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-semibold text-slate-900">Antes de escribir</h2>
      <div className="mt-2 divide-y divide-zinc-100">
        {TOPICS.map((t) => (
          <details key={t.q} className="group py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm text-slate-800">
              {t.q}
              <span aria-hidden className="text-slate-500 transition-transform group-open:rotate-90">›</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

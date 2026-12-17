import { Check } from "lucide-react";
import { can, TEAM_ROLE_LABEL, type EventAccessRole, type TeamAction } from "@/domain/entities/events/teamAccess";

const COLUMNS: { role: EventAccessRole; label: string }[] = [
  { role: "editor", label: TEAM_ROLE_LABEL.editor },
  { role: "checkin", label: "Check-in" },
  { role: "viewer", label: TEAM_ROLE_LABEL.viewer },
  { role: "credit", label: "Acreditado" },
  { role: "owner", label: "Tú" },
];

const ROWS: { label: string; action?: TeamAction }[] = [
  { label: "Ver estadísticas", action: "view_stats" },
  { label: "Ver lista de inscritos", action: "view_registrations" },
  { label: "Ver correo y teléfono", action: "view_attendee_contact" },
  { label: "Escanear entradas", action: "scan_attendance" },
  { label: "Editar y publicar", action: "edit_event" },
  { label: "Aparecer como acreditado" }, // todos los roles: es solo una mención en la ficha
];

/** «Qué puede hacer cada rol»: sale de la misma matriz `can()` que usa el servidor, así nunca se contradice con lo que realmente pasa. */
export function RolesCard() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-semibold text-slate-900">Qué puede hacer cada rol</h2>
      <p className="mt-0.5 text-xs text-slate-600">Para que sepas qué das al invitar.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-xs font-semibold text-slate-600">
              <th scope="col" className="pb-2 text-left font-semibold">Puede</th>
              {COLUMNS.map((c) => <th key={c.role} scope="col" className="pb-2 text-center font-semibold">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.label} className="border-t border-zinc-100">
                <th scope="row" className="py-2 pr-2 text-left font-normal text-slate-800">{r.label}</th>
                {COLUMNS.map((c) => {
                  const yes = r.action ? can(c.role, r.action) : true;
                  return (
                    <td key={c.role} className="py-2 text-center">
                      {yes ? <Check className="mx-auto h-4 w-4 text-emerald-600" aria-label="Sí" /> : <span className="text-zinc-300" aria-label="No">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

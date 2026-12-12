import "./_loadEnv"
/**
 * Marca para revisión (`moderationStatus: "pending_audit"`, sin despublicar) los eventos publicados cuyo enlace de
 * inscripción externa lleva a una pasarela de pago. Dry-run por defecto: solo lista. `--apply` escribe.
 * Uso: NODE_OPTIONS=--dns-result-order=ipv4first pnpm exec tsx scripts/flag-external-payment-links.ts [--apply]
 */
import { getFirebaseFirestore } from "@/infraestructure/firebase/config/admin/firebase"
import { checkExternalUrl } from "@/domain/entities/events/externalLinkGuard"

async function main() {
  const apply = process.argv.includes("--apply")
  const db = getFirebaseFirestore()
  const snap = await db.collection("events").where("registrationType", "==", "external").select("title", "status", "externalUrl", "moderationStatus").get()
  const hits = snap.docs.filter((d) => {
    const url = d.get("externalUrl") as string | undefined
    return d.get("status") === "published" && url && !checkExternalUrl(url).ok && d.get("moderationStatus") !== "pending_audit"
  })
  for (const d of hits) console.log(`${apply ? "MARCA" : "marcaría"} ${d.id} · ${d.get("title")} · ${d.get("externalUrl")}`)
  if (apply) for (const d of hits) await d.ref.update({ moderationStatus: "pending_audit" })
  console.log(`${hits.length} de ${snap.size} eventos externos con enlace de pago${apply ? " (marcados)" : " (dry-run)"}`)
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1) })

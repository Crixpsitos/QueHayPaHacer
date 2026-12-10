/**
 * Escapaditas a otras ciudades y pueblos (DEVELOP): sube las fotos de ~/Documentos/QueHayPaHacer/ciudades-unsplash/ a Storage,
 * crea/actualiza las escapadas con portada, y un par de planes (eventos de demostración) en cada una para que se dibujen.
 * Marca `metadata.seedBatch="escapadas-ciudades"`. Se niega a correr fuera de quehaypahacer-develop.
 *
 *   npx tsx scripts/seed-escapadas-ciudades.ts          # crea o actualiza
 *   npx tsx scripts/seed-escapadas-ciudades.ts --clean  # borra lo creado
 */
import "./_loadEnv";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

const BATCH = "escapadas-ciudades";
const DIR = path.join(os.homedir(), "Documentos/QueHayPaHacer/ciudades-unsplash");
const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

interface Place {
  id: string; name: string; slug: string; dept: { isoCode: string; name: string }; lat: number; lng: number
  /** Minutos por carretera desde Ibagué (aproximados). */ minutesAway: number; order: number; photo: string; blurb: string
  facts?: { icon: string; label: string; value: string }[]
  plans: { title: string; day: number; hour: number; venue: string; address: string; price: number; cat: string }[]
}

const PLACES: Place[] = [
  { id: "ciudad-bogota", name: "Bogotá", slug: "bogota", facts: [{ icon: "sun", label: "Clima", value: "14 °C" }, { icon: "mountain", label: "Altura", value: "2.640 m" }, { icon: "users", label: "Habitantes", value: "≈ 8 M" }], dept: { isoCode: "DC", name: "Bogotá D.C." }, lat: 4.711, lng: -74.0721, minutesAway: 210, order: 1, photo: "bogota-1.jpg",
    blurb: "La capital: museos, teatro, conciertos y gastronomía a unas 3 h 30 de Ibagué.",
    plans: [
      { title: "Noche de jazz en La Candelaria", day: 5, hour: 20, venue: "Teatro Colón", address: "Calle 10 #5-32", price: 55000, cat: "musica" },
      { title: "Festival Gastronómico de Usaquén", day: 9, hour: 11, venue: "Plaza de Usaquén", address: "Cra 6A #119B", price: 0, cat: "gastronomia" }] },
  { id: "ciudad-medellin", name: "Medellín", slug: "medellin", facts: [{ icon: "sun", label: "Clima", value: "22 °C" }, { icon: "mountain", label: "Altura", value: "1.495 m" }, { icon: "users", label: "Habitantes", value: "≈ 2,6 M" }], dept: { isoCode: "ANT", name: "Antioquia" }, lat: 6.2442, lng: -75.5812, minutesAway: 480, order: 2, photo: "medellin-1.jpg",
    blurb: "La ciudad de la eterna primavera: ferias, rumba y paisajes de montaña.",
    plans: [
      { title: "Feria de las Flores: desfile de silleteros", day: 12, hour: 10, venue: "Avenida Oriental", address: "Centro de Medellín", price: 0, cat: "cultura" },
      { title: "Rumba en Provenza", day: 6, hour: 21, venue: "Parque Lleras", address: "El Poblado", price: 30000, cat: "rumba" }] },
  { id: "ciudad-cali", name: "Cali", slug: "cali", facts: [{ icon: "sun", label: "Clima", value: "25 °C" }, { icon: "mountain", label: "Altura", value: "1.018 m" }, { icon: "users", label: "Habitantes", value: "≈ 2,2 M" }], dept: { isoCode: "VAC", name: "Valle del Cauca" }, lat: 3.4516, lng: -76.532, minutesAway: 420, order: 3, photo: "cali-1.jpg",
    blurb: "La capital de la salsa: baile, Cristo Rey y buena comida del Pacífico.",
    plans: [
      { title: "Noche de salsa en Juanchito", day: 4, hour: 21, venue: "Zaperoco", address: "Av. 6N #17-29", price: 25000, cat: "musica" },
      { title: "Caminata al Cristo Rey", day: 8, hour: 6.5, venue: "Cerro de Cristo Rey", address: "Cali", price: 0, cat: "naturaleza" }] },
  { id: "ciudad-barranquilla", name: "Barranquilla", slug: "barranquilla", facts: [{ icon: "sun", label: "Clima", value: "28 °C" }, { icon: "mountain", label: "Altura", value: "18 m" }, { icon: "users", label: "Habitantes", value: "≈ 1,3 M" }], dept: { isoCode: "ATL", name: "Atlántico" }, lat: 10.9685, lng: -74.7813, minutesAway: 900, order: 4, photo: "barranquilla-1.jpg",
    blurb: "La Arenosa: Carnaval, Malecón del Río y mucha música.",
    plans: [
      { title: "Noche de cumbia en el Malecón", day: 7, hour: 19, venue: "Gran Malecón del Río", address: "Cra 1", price: 0, cat: "musica" },
      { title: "Paseo en lancha por el río Magdalena", day: 11, hour: 16, venue: "Muelle del Malecón", address: "Cra 1", price: 40000, cat: "naturaleza" }] },
  { id: "ciudad-guatape", name: "Guatapé", slug: "guatape", facts: [{ icon: "sun", label: "Clima", value: "18 °C" }, { icon: "mountain", label: "Altura", value: "1.925 m" }], dept: { isoCode: "ANT", name: "Antioquia" }, lat: 6.2339, lng: -75.1595, minutesAway: 510, order: 5, photo: "guatape-1.jpg",
    blurb: "El Peñol, el embalse y calles de colores: un plan de naturaleza.",
    plans: [
      { title: "Subida a la Piedra del Peñol", day: 6, hour: 8, venue: "La Piedra del Peñol", address: "El Peñol", price: 22000, cat: "naturaleza" },
      { title: "Tour en lancha por el embalse", day: 10, hour: 11, venue: "Muelle de Guatapé", address: "Guatapé", price: 45000, cat: "naturaleza" }] },
  { id: "demo-juntas", name: "Juntas y el Cañón del Combeima", slug: "juntas", dept: { isoCode: "TOL", name: "Tolima" }, lat: 4.4756, lng: -75.3169, minutesAway: 40, order: 6, photo: "combeima-1.jpg", blurb: "", plans: [] },
  { id: "demo-cajamarca", name: "Cajamarca", slug: "cajamarca", dept: { isoCode: "TOL", name: "Tolima" }, lat: 4.4388, lng: -75.4286, minutesAway: 60, order: 7, photo: "cajamarca-1.jpg", blurb: "", plans: [] },
  { id: "demo-melgar", name: "Melgar", slug: "melgar", dept: { isoCode: "TOL", name: "Tolima" }, lat: 4.2056, lng: -74.6434, minutesAway: 90, order: 8, photo: "melgar-1.jpg", blurb: "", plans: [] },
  { id: "demo-honda", name: "Honda", slug: "honda", dept: { isoCode: "TOL", name: "Tolima" }, lat: 5.2086, lng: -74.7391, minutesAway: 150, order: 9, photo: "honda-1.jpg", blurb: "", plans: [] },
]

async function main() {
  const { getFirebaseFirestore, getFirebaseStorage } = await import("../infraestructure/firebase/config/admin/firebase");
  const { Timestamp, GeoPoint } = await import("firebase-admin/firestore");
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (projectId !== "quehaypahacer-develop") throw new Error(`Solo develop (proyecto actual: ${projectId}).`);
  const db = getFirebaseFirestore();

  const oldEv = await db.collection("events").where("metadata.seedBatch", "==", BATCH).get();
  await Promise.all(oldEv.docs.map((d) => d.ref.delete()));
  console.log(`Borrados ${oldEv.size} eventos de un seed anterior.`);
  if (process.argv.includes("--clean")) {
    await Promise.all(PLACES.filter((p) => p.id.startsWith("ciudad-")).map((p) => db.collection("escapadas").doc(p.id).delete()));
    return;
  }

  const user = (await db.collection("users").limit(1).get()).docs[0];
  if (!user) throw new Error("No hay usuarios en develop.");
  const u = user.data() as { displayName?: string; photoURL?: string };
  const cats = (await db.collection("categories").where("isActive", "==", true).get()).docs.map((d) => ({ id: d.id, ...(d.data() as { title: string; slug: string }) }));
  const cat = (slug: string) => cats.find((c) => c.slug === slug) ?? cats.find((c) => c.slug.includes(slug.slice(0, 4))) ?? cats[0];
  const bucket = getFirebaseStorage().bucket();
  const todayIso = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
  const at = (day: number, hour: number) => new Date(Date.parse(`${todayIso}T00:00:00-05:00`) + day * 86_400_000 + Math.round(hour * 60) * 60_000);
  const now = new Date();

  for (const p of PLACES) {
    const token = randomUUID();
    const dest = `escapadas/${p.slug}.jpg`;
    await bucket.upload(path.join(DIR, p.photo), { destination: dest, metadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000", metadata: { firebaseStorageDownloadTokens: token } } });
    const coverUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(dest)}?alt=media&token=${token}`;

    const eventIds: string[] = [];
    let i = 0;
    for (const e of p.plans) {
      const c = cat(e.cat);
      const ref = db.collection("events").doc();
      eventIds.push(ref.id);
      const start = at(e.day, e.hour);
      await ref.set({
        id: ref.id, slug: `${slugify(e.title)}-${Date.now().toString(36)}-${i}`, title: e.title,
        shortDescription: `${e.title} en ${p.name}.`,
        description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: `Plan de demostración (seed-escapadas-ciudades): ${e.title}.` }] }], attrs: {} },
        media: [],
        categoryInfo: { id: c.id, title: c.title, slug: c.slug, tags: ["demo", c.slug] },
        author: { id: user.id, displayName: u.displayName ?? "Organizador", photoURL: u.photoURL ?? "" },
        location: {
          siteId: null, venue: e.venue, address: e.address, moreInfo: "",
          city: { name: p.name, slug: p.slug },
          department: { isoCode: p.dept.isoCode, name: p.dept.name, slug: slugify(p.dept.name) },
          country: { isoCode: "CO", name: "Colombia", slug: "colombia" },
          coordinates: new GeoPoint(p.lat, p.lng),
        },
        status: "published", registrationType: "none",
        price: e.price ? { isFree: false, amount: e.price, currency: "COP" } : { isFree: true, amount: 0, currency: "COP" },
        promotion: { isPromoted: false }, eventType: "standard", collaborators: [], collaboratorsData: {},
        analytics: { views: 10, clicks: 0, likes: 0, registrations: 0, shares: 0, score: 10 },
        startDate: Timestamp.fromDate(start), endDate: Timestamp.fromDate(new Date(start.getTime() + 3 * 3_600_000)),
        createdAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now), publishedAt: Timestamp.fromDate(now),
        metadata: { seed: true, seedBatch: BATCH },
      });
      i++;
    }

    // Los pueblos del seed anterior (demo-*) conservan sus eventos; aquí solo se les pone portada y datos de lugar.
    const keep = p.id.startsWith("demo-") ? ((await db.collection("escapadas").doc(p.id).get()).data()?.eventIds ?? []) : eventIds;
    await db.collection("escapadas").doc(p.id).set({
      name: p.name, slug: p.slug, minutesAway: p.minutesAway, coverUrl, order: p.order, isActive: true, eventIds: keep,
      department: p.dept.name, lat: p.lat, lng: p.lng, ...(p.blurb ? { blurb: p.blurb } : {}), ...(p.facts ? { facts: p.facts } : {}),
      metadata: { seed: true, seedBatch: p.id.startsWith("demo-") ? "home-demo" : BATCH },
    }, { merge: true });
    console.log(`✔ ${p.name}: portada subida, ${keep.length} planes`);
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

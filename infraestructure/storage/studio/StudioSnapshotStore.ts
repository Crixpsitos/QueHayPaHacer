import type { IStudioSnapshotStore, StoredObject } from "@/domain/services/studio/IStudioSnapshotStore"
import { getFirebaseStorage } from "@/infraestructure/firebase/config/admin/firebase"

/** JSON privados en Storage (solo admin SDK; las reglas cierran todo al cliente). La concurrencia se resuelve con `ifGenerationMatch`. */
export class StudioSnapshotStore implements IStudioSnapshotStore {
  private readonly bucket = getFirebaseStorage().bucket()

  async read<T>(path: string): Promise<StoredObject<T> | null> {
    const file = this.bucket.file(path)
    try {
      const [buf] = await file.download()
      // La generación llega en los metadatos de la propia descarga (sin una segunda operación).
      const generation = String(file.metadata?.generation ?? "")
      if (!generation) {
        const [meta] = await file.getMetadata()
        return { value: JSON.parse(buf.toString("utf8")) as T, generation: String(meta.generation) }
      }
      return { value: JSON.parse(buf.toString("utf8")) as T, generation }
    } catch (e) {
      if ((e as { code?: number }).code === 404) return null
      throw e
    }
  }

  async write(path: string, value: unknown, ifGeneration: string | null): Promise<boolean> {
    try {
      await this.bucket.file(path).save(JSON.stringify(value), {
        resumable: false,
        contentType: "application/json",
        metadata: { cacheControl: "private, no-store" },
        preconditionOpts: { ifGenerationMatch: ifGeneration === null ? 0 : Number(ifGeneration) },
      })
      return true
    } catch (e) {
      if ((e as { code?: number }).code === 412) return false
      throw e
    }
  }

  async delete(path: string): Promise<void> {
    try {
      await this.bucket.file(path).delete()
    } catch (e) {
      if ((e as { code?: number }).code !== 404) throw e
    }
  }
}

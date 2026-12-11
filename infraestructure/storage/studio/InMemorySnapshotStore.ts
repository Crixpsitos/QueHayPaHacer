import type { IStudioSnapshotStore, StoredObject } from "@/domain/services/studio/IStudioSnapshotStore"

/** Doble para pruebas: respeta las precondiciones de generación igual que Storage. Puede simular caídas. */
export class InMemorySnapshotStore implements IStudioSnapshotStore {
  readonly files = new Map<string, { json: string; generation: number }>()
  reads = 0
  writes = 0
  failWrites = false
  private counter = 0

  async read<T>(path: string): Promise<StoredObject<T> | null> {
    this.reads++
    const f = this.files.get(path)
    return f ? { value: JSON.parse(f.json) as T, generation: String(f.generation) } : null
  }

  async write(path: string, value: unknown, ifGeneration: string | null): Promise<boolean> {
    if (this.failWrites) throw new Error("storage caído (simulado)")
    this.writes++
    const cur = this.files.get(path)
    if ((ifGeneration === null ? cur !== undefined : String(cur?.generation) !== ifGeneration)) return false
    this.files.set(path, { json: JSON.stringify(value), generation: ++this.counter })
    return true
  }

  async delete(path: string): Promise<void> {
    this.files.delete(path)
  }
}

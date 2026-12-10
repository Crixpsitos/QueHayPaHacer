import type { Escapada } from "@/domain/entities/escapadas/Escapada";
import type { EscapadasFirebaseRepository } from "@/infraestructure/firebase/repositories/escapadas/EscapadasFirebaseRepository";

export class EscapadasService {
  constructor(private readonly repository: Pick<EscapadasFirebaseRepository, "findActive">) {}

  listActive(): Promise<Escapada[]> {
    return this.repository.findActive();
  }

  /** Son pocas: se busca entre las activas (una escapada apagada no tiene página). */
  async getBySlug(slug: string): Promise<Escapada | null> {
    return (await this.repository.findActive()).find((e) => e.slug === slug) ?? null;
  }
}

import type { PartnerTask } from '../domain/model.ts'

// Только согласованные публичные описания заданий. Закрытые данные педагога остаются в БД.
// Подготовка и проверка перед публикацией описаны в docs/PARTNER.md.
export const partners: readonly PartnerTask[] = []

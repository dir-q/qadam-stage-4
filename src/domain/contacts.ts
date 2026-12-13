// Отсекаем явные контакты. Имена и косвенные признаки требуют проверки взрослым.
export function contacts(value: string) {
  return /@|https?:|www\.|t\.me\/|(?:\+?\d[\s().-]*){9}|(?:^|\s)[\p{L}\d-]+\.(?:kz|com|ru|org|net|me|io)\b/iu.test(
    value,
  )
}

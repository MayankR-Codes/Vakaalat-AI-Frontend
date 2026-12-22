export function safeDestination(value: string | null) {
  return value &&
    /^\/app(?:\/(?:tutor|account|offense|law-map|quiz(?:\/history)?|irac))?$/.test(
      value,
    )
    ? value
    : "/app";
}

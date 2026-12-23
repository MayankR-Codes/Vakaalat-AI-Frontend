export function safeDestination(value: string | null) {
  return value &&
    /^\/app(?:\/(?:tutor|account|offense|law-map|history|quiz(?:\/history)?|irac))?$/.test(
      value,
    )
    ? value
    : "/app";
}

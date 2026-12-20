import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export function safeDestination(value: string | null) {
  return value &&
    /^\/app(?:\/(?:tutor|account|offense|law-map|quiz(?:\/history)?|irac))?$/.test(
      value,
    )
    ? value
    : "/app";
}

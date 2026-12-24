export const passwordRules = [
  {
    label: "At least 6 characters",
    test: (value: string) => Array.from(value).length >= 6,
  },
  {
    label: "One uppercase letter (A–Z)",
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: "One lowercase letter (a–z)",
    test: (value: string) => /[a-z]/.test(value),
  },
  { label: "One number (0–9)", test: (value: string) => /[0-9]/.test(value) },
  {
    label: "One special character (e.g. ! @ # $)",
    test: (value: string) => /[!-/:-@[-`{-~]/.test(value),
  },
];

export function passwordError(value: string) {
  if (new TextEncoder().encode(value).length > 72)
    return "Use at most 72 bytes. Some characters take more than one byte.";
  if (!passwordRules.every((rule) => rule.test(value)))
    return "Meet all the password requirements below.";
}

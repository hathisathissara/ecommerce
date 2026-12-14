// src/lib/password.ts
// Shared, presentation-agnostic password rules used by the customer auth screens.

export const PASSWORD_MIN_LENGTH = 6;

// Password resets use a slightly stronger policy than signup. This module is
// safe to import from client components.
export const RESET_PASSWORD_MIN_LENGTH = 8;

export function validateNewPassword(password: string): string | null {
  if (typeof password !== "string" || password.length < RESET_PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${RESET_PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include uppercase and lowercase letters and a number.";
  }
  return null;
}

export type PasswordRequirementId =
  | "length"
  | "uppercase"
  | "lowercase"
  | "number"
  | "special";

export interface PasswordRequirementState {
  id: PasswordRequirementId;
  label: string;
  met: boolean;
}

export type PasswordStrengthLabel =
  | "Very Weak"
  | "Weak"
  | "Medium"
  | "Strong"
  | "Very Strong";

export interface PasswordStrengthResult {
  score: number;
  label: PasswordStrengthLabel;
  metCount: number;
  requirements: PasswordRequirementState[];
}

const REQUIREMENT_RULES: Array<{
  id: PasswordRequirementId;
  label: string;
  test: (password: string) => boolean;
}> = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (password) => password.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "One number",
    test: (password) => /[0-9]/.test(password),
  },
  {
    id: "special",
    label: "One special character",
    test: (password) => /[^A-Za-z0-9\s]/.test(password),
  },
];

const STRENGTH_LABELS: PasswordStrengthLabel[] = [
  "Very Weak",
  "Very Weak",
  "Weak",
  "Medium",
  "Strong",
  "Very Strong",
];

export function evaluatePasswordStrength(password: string, minLength = PASSWORD_MIN_LENGTH): PasswordStrengthResult {
  const requirements = REQUIREMENT_RULES.map((rule) =>
    rule.id === "length"
      ? {
          ...rule,
          label: `At least ${minLength} characters`,
          met: password.length >= minLength,
        }
      : {
          ...rule,
          met: rule.test(password),
        }
  );
  const metCount = requirements.filter((requirement) => requirement.met).length;
  const score = password.length === 0 ? 0 : metCount;

  return {
    score,
    label: STRENGTH_LABELS[score],
    metCount,
    requirements,
  };
}

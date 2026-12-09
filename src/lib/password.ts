// src/lib/password.ts
// Shared, presentation-agnostic password rules used by the customer auth screens.

export const PASSWORD_MIN_LENGTH = 6;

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

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const requirements = REQUIREMENT_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(password),
  }));
  const metCount = requirements.filter((requirement) => requirement.met).length;
  const score = password.length === 0 ? 0 : metCount;

  return {
    score,
    label: STRENGTH_LABELS[score],
    metCount,
    requirements,
  };
}

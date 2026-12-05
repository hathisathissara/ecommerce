export type AppReleaseMetadata = {
  platform: "android";
  latestVersion: string;
  latestBuildNumber: number;
  minimumVersion: string;
  minimumBuildNumber: number;
  forceUpdate: boolean;
  updateNotificationsEnabled: boolean;
  updateMessage: string;
  releaseNotes: string;
};

function parseVersion(value: string): number[] | null {
  if (!/^\d+\.\d+\.\d+$/.test(value)) return null;
  return value.split(".").map(Number);
}

function compareVersions(left: string, right: string): number {
  const leftParts = parseVersion(left)!;
  const rightParts = parseVersion(right)!;
  for (let index = 0; index < 3; index += 1) {
    if (leftParts[index] !== rightParts[index]) {
      return leftParts[index] - rightParts[index];
    }
  }
  return 0;
}

export function parseAppReleaseMetadata(
  value: unknown,
): AppReleaseMetadata | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;

  if (
    input.platform !== "android" ||
    typeof input.latestVersion !== "string" ||
    typeof input.latestBuildNumber !== "number" ||
    !Number.isSafeInteger(input.latestBuildNumber) ||
    input.latestBuildNumber < 1 ||
    typeof input.minimumVersion !== "string" ||
    typeof input.minimumBuildNumber !== "number" ||
    !Number.isSafeInteger(input.minimumBuildNumber) ||
    input.minimumBuildNumber < 1 ||
    typeof input.forceUpdate !== "boolean"
  ) {
    return null;
  }

  const latestVersion = input.latestVersion.trim();
  const minimumVersion = input.minimumVersion.trim();
  const updateMessage =
    typeof input.updateMessage === "string" ? input.updateMessage.trim() : "";
  const releaseNotes =
    typeof input.releaseNotes === "string" ? input.releaseNotes.trim() : "";
  const updateNotificationsEnabled =
    input.updateNotificationsEnabled === undefined
      ? true
      : input.updateNotificationsEnabled;

  if (
    !parseVersion(latestVersion) ||
    !parseVersion(minimumVersion) ||
    input.minimumBuildNumber > input.latestBuildNumber ||
    compareVersions(minimumVersion, latestVersion) > 0 ||
    typeof updateNotificationsEnabled !== "boolean" ||
    updateMessage.length > 500 ||
    releaseNotes.length > 5000
  ) {
    return null;
  }

  return {
    platform: "android",
    latestVersion,
    latestBuildNumber: input.latestBuildNumber,
    minimumVersion,
    minimumBuildNumber: input.minimumBuildNumber,
    forceUpdate: input.forceUpdate,
    updateNotificationsEnabled,
    updateMessage,
    releaseNotes,
  };
}

export function isSha256(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
}

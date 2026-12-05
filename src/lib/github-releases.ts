export type GitHubAsset = {
  id: number;
  name: string;
  size: number;
  content_type: string;
  digest?: string | null;
  url: string;
  browser_download_url: string;
};

export type GitHubRelease = {
  id: number;
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  upload_url: string;
  assets: GitHubAsset[];
};

type GitHubConfig = {
  owner: string;
  repository: string;
  token: string;
};

const API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";

export function getGitHubConfig(): GitHubConfig {
  const [configuredOwner, configuredRepository] =
    process.env.GITHUB_REPOSITORY?.trim().split("/") ?? [];
  const owner = process.env.GITHUB_OWNER?.trim() || configuredOwner;
  const repository = process.env.GITHUB_REPO?.trim() || configuredRepository;
  const token = process.env.GITHUB_TOKEN?.trim();
  if (
    !owner ||
    !repository ||
    !token
  ) {
    throw new Error(
      "GitHub Releases are not configured. Set GITHUB_OWNER, GITHUB_REPO, and GITHUB_TOKEN.",
    );
  }

  return {
    owner,
    repository,
    token,
  };
}

export async function githubRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { token } = getGitHubConfig();
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "ecommerce-app-release-manager",
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(30_000),
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message =
      body !== null &&
      typeof body === "object" &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : `GitHub API request failed with HTTP ${response.status}.`;
    const error = new Error(message) as Error & { status: number };
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function repositoryPath(path: string) {
  const { owner, repository } = getGitHubConfig();
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}${path}`;
}

export function isGitHubError(
  error: unknown,
): error is Error & { status: number } {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number"
  );
}

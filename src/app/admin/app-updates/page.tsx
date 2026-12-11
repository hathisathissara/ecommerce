"use client";

import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileArchive,
  GitBranch,
  HardDrive,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type AppRelease = {
  _id: string;
  platform: "android";
  latestVersion: string;
  latestBuildNumber: number;
  minimumVersion: string;
  minimumBuildNumber: number;
  forceUpdate: boolean;
  updateNotificationsEnabled: boolean;
  updateMessage: string;
  apkUrl: string;
  cloudinaryPublicId: string;
  githubReleaseId?: number;
  githubAssetId?: number;
  githubTagName?: string;
  apkFileName?: string;
  fileSize: number;
  sha256: string;
  releaseNotes: string;
  isActive: boolean;
  releaseDate: string;
};

type ReleaseFields = {
  latestVersion: string;
  latestBuildNumber: string;
  minimumVersion: string;
  minimumBuildNumber: string;
  forceUpdate: boolean;
  updateNotificationsEnabled: boolean;
  updateMessage: string;
  releaseNotes: string;
};

type GitHubReleaseOption = {
  id: number;
  tagName: string;
  name: string;
  releaseNotes: string;
  publishedAt: string;
  synchronized: boolean;
  apkAssets: { id: number; name: string; size: number }[];
};

type StatusFilter = "all" | "active" | "inactive" | "mandatory";
type SortOrder = "newest" | "oldest";

const ITEMS_PER_PAGE = 8;
const MAX_APK_SIZE = 2 * 1024 * 1024 * 1024;
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;

const emptyFields: ReleaseFields = {
  latestVersion: "",
  latestBuildNumber: "",
  minimumVersion: "1.0.0",
  minimumBuildNumber: "1",
  forceUpdate: false,
  updateNotificationsEnabled: true,
  updateMessage: "",
  releaseNotes: "",
};

function nextPatchVersion(version: string) {
  const match = version.trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return version.trim() || "1.0.0";
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

function getSuggestedFields(releases: AppRelease[]): ReleaseFields {
  const latest = [...releases].sort(
    (a, b) => b.latestBuildNumber - a.latestBuildNumber,
  )[0];
  const active = releases.find((release) => release.isActive) ?? latest;

  if (!latest) {
    return {
      latestVersion: "1.0.0",
      latestBuildNumber: "1",
      minimumVersion: "1.0.0",
      minimumBuildNumber: "1",
      forceUpdate: false,
      updateNotificationsEnabled: true,
      updateMessage: "",
      releaseNotes: "",
    };
  }

  return {
    latestVersion: nextPatchVersion(latest.latestVersion),
    latestBuildNumber: String(latest.latestBuildNumber + 1),
    minimumVersion: active?.minimumVersion ?? "1.0.0",
    minimumBuildNumber: String(active?.minimumBuildNumber ?? 1),
    forceUpdate: false,
    updateNotificationsEnabled: true,
    updateMessage: "",
    releaseNotes: "",
  };
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(dateString?: string) {
  if (!dateString) return "—";
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function responseError(response: Response) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : "The request failed.";
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function uploadToGitHub(
  file: File,
  fields: ReleaseFields,
  onProgress: (progress: number) => void,
  onStatus: (status: string) => void,
) {
  const metadata = {
    platform: "android",
    latestVersion: fields.latestVersion.trim(),
    latestBuildNumber: Number(fields.latestBuildNumber),
    minimumVersion: fields.minimumVersion.trim(),
    minimumBuildNumber: Number(fields.minimumBuildNumber),
    forceUpdate: fields.forceUpdate,
    updateNotificationsEnabled: fields.updateNotificationsEnabled,
    updateMessage: fields.updateMessage.trim(),
    releaseNotes: fields.releaseNotes.trim(),
  };

  return (async () => {
    onStatus("Creating secure upload session...");
    const sessionResponse = await fetch(
      "/api/admin/app-releases/upload-session",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, fileSize: file.size }),
      },
    );
    if (!sessionResponse.ok) {
      throw new Error(await responseError(sessionResponse));
    }
    const session = (await sessionResponse.json()) as {
      uploadId: string;
      chunkSize: number;
      chunkCount: number;
    };

    let uploadedBytes = 0;
    for (let index = 0; index < session.chunkCount; index += 1) {
      const start = index * session.chunkSize;
      const end = Math.min(file.size, start + session.chunkSize);
      const chunk = file.slice(start, end);
      onStatus(
        `Uploading APK chunk (${index + 1}/${session.chunkCount})...`,
      );
      await new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open(
          "PUT",
          `/api/admin/app-releases/upload-session/${encodeURIComponent(session.uploadId)}/${index}`,
        );
        request.setRequestHeader("Content-Type", "application/octet-stream");
        request.timeout = 120_000;
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(
              Math.min(
                94,
                Math.round(((uploadedBytes + event.loaded) / file.size) * 94),
              ),
            );
          }
        };
        request.onerror = () =>
          reject(new Error("APK chunk upload was interrupted."));
        request.ontimeout = () =>
          reject(new Error("APK chunk upload timed out."));
        request.onload = () => {
          let response: { error?: string } = {};
          try {
            response = JSON.parse(request.responseText);
          } catch {
            reject(new Error("The server returned an invalid upload response."));
            return;
          }
          if (request.status < 200 || request.status >= 300) {
            reject(new Error(response.error || "APK chunk upload failed."));
            return;
          }
          uploadedBytes += chunk.size;
          resolve();
        };
        request.send(chunk);
      });
    }

    onStatus("Publishing GitHub release & verifying SHA-256...");
    onProgress(96);
    const publishResponse = await fetch("/api/admin/app-releases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId: session.uploadId, metadata }),
    });
    if (!publishResponse.ok) {
      throw new Error(await responseError(publishResponse));
    }
    onProgress(100);
  })();
}

async function fetchReleases() {
  const response = await fetch("/api/admin/app-releases", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await responseError(response));

  const data = await response.json();
  if (!Array.isArray(data.releases) || !Number.isSafeInteger(data.total)) {
    throw new Error("The app release response is invalid.");
  }
  return {
    releases: data.releases as AppRelease[],
    total: data.total as number,
  };
}

async function fetchGitHubReleases() {
  const response = await fetch("/api/admin/app-releases/github", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await responseError(response));
  const data = await response.json();
  if (!Array.isArray(data.releases)) {
    throw new Error("The GitHub release response is invalid.");
  }
  return data.releases as GitHubReleaseOption[];
}

export default function AdminAppUpdates() {
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [githubReleases, setGitHubReleases] = useState<GitHubReleaseOption[]>([]);
  const [totalReleases, setTotalReleases] = useState(0);
  const [fields, setFields] = useState<ReleaseFields>(emptyFields);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [githubLoading, setGitHubLoading] = useState(false);
  const [syncingAssetId, setSyncingAssetId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editing, setEditing] = useState<AppRelease | null>(null);
  const [editFields, setEditFields] = useState<ReleaseFields>(emptyFields);
  const [viewing, setViewing] = useState<AppRelease | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const createSectionRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshGitHubReleases = async () => {
    setGitHubLoading(true);
    setError("");
    try {
      setGitHubReleases(await fetchGitHubReleases());
    } catch (loadError) {
      setError(errorMessage(loadError, "Could not load GitHub releases."));
    } finally {
      setGitHubLoading(false);
    }
  };

  const applySuggestedFields = useCallback((items: AppRelease[]) => {
    setFields((current) => {
      if (current.latestVersion.trim() || current.latestBuildNumber.trim()) {
        return current;
      }
      return getSuggestedFields(items);
    });
  }, []);

  const loadReleases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchReleases();
      setReleases(data.releases);
      setTotalReleases(data.total);
      applySuggestedFields(data.releases);
    } catch (loadError) {
      setError(errorMessage(loadError, "Could not load app releases."));
    } finally {
      setLoading(false);
    }
  }, [applySuggestedFields]);

  useEffect(() => {
    let active = true;
    void fetchGitHubReleases()
      .then((items) => {
        if (active) setGitHubReleases(items);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(errorMessage(loadError, "Could not load GitHub releases."));
        }
      });
    void fetchReleases()
      .then((data) => {
        if (!active) return;
        setReleases(data.releases);
        setTotalReleases(data.total);
        setFields((current) => {
          if (current.latestVersion.trim() || current.latestBuildNumber.trim()) {
            return current;
          }
          return getSuggestedFields(data.releases);
        });
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(errorMessage(loadError, "Could not load app releases."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirmPublishOpen) setConfirmPublishOpen(false);
      else if (viewing) setViewing(null);
      else if (editing) setEditing(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmPublishOpen, viewing, editing]);

  const activeRelease = useMemo(
    () => releases.find((release) => release.isActive),
    [releases],
  );

  const latestRelease = useMemo(
    () =>
      [...releases].sort(
        (a, b) => b.latestBuildNumber - a.latestBuildNumber,
      )[0],
    [releases],
  );

  const filteredReleases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = releases.filter((release) => {
      if (statusFilter === "active" && !release.isActive) return false;
      if (statusFilter === "inactive" && release.isActive) return false;
      if (statusFilter === "mandatory" && !release.forceUpdate) return false;
      if (!query) return true;
      return (
        release.latestVersion.toLowerCase().includes(query) ||
        String(release.latestBuildNumber).includes(query) ||
        (release.apkFileName || "").toLowerCase().includes(query) ||
        (release.githubTagName || "").toLowerCase().includes(query)
      );
    });

    return list.sort((a, b) => {
      const timeA = new Date(a.releaseDate).getTime();
      const timeB = new Date(b.releaseDate).getTime();
      return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
    });
  }, [releases, searchQuery, statusFilter, sortOrder]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReleases.length / ITEMS_PER_PAGE),
  );

  const paginatedReleases = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredReleases.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredReleases, currentPage, totalPages]);

  const setField = (key: keyof ReleaseFields, value: string | boolean) =>
    setFields((current) => ({ ...current, [key]: value }));

  const openCreateSection = () => {
    setShowCreateForm(true);
    setTimeout(() => {
      createSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  };

  const resetCreateForm = () => {
    setApkFile(null);
    setProgress(0);
    setStatus("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFields(getSuggestedFields(releases));
    setShowCreateForm(false);
  };

  const handleSelectedFile = (file: File | null) => {
    setError("");
    if (!file) {
      setApkFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith(".apk")) {
      setError("Invalid file type. Please choose a valid .apk package.");
      return;
    }
    if (file.size < 4 || file.size > MAX_APK_SIZE) {
      setError("APK file size must be between 4 bytes and 2 GiB.");
      return;
    }
    setApkFile(file);
  };

  const validateReleaseForm = (): string | null => {
    const version = fields.latestVersion.trim();
    const minVersion = fields.minimumVersion.trim();
    const build = Number(fields.latestBuildNumber);
    const minBuild = Number(fields.minimumBuildNumber);

    if (!version || !SEMVER_REGEX.test(version)) {
      return "Version name must follow semantic format (e.g. 1.0.0).";
    }
    if (!minVersion || !SEMVER_REGEX.test(minVersion)) {
      return "Minimum supported version must follow semantic format (e.g. 1.0.0).";
    }
    if (!Number.isSafeInteger(build) || build < 1) {
      return "Build number must be a positive whole number.";
    }
    if (!Number.isSafeInteger(minBuild) || minBuild < 1) {
      return "Minimum supported build must be a positive whole number.";
    }
    if (minBuild > build) {
      return "Minimum supported build cannot exceed the release build number.";
    }
    const duplicateBuild = releases.some(
      (item) => item.latestBuildNumber === build,
    );
    if (duplicateBuild) {
      return `Build number ${build} already exists. Choose a higher build number.`;
    }
    if (!apkFile || !apkFile.name.toLowerCase().endsWith(".apk")) {
      return "Please select or drop a valid .apk file.";
    }
    if (apkFile.size < 4 || apkFile.size > MAX_APK_SIZE) {
      return "APK files must be between 4 bytes and 2 GiB.";
    }
    return null;
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const validationError = validateReleaseForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setConfirmPublishOpen(true);
  };

  const confirmAndPublish = async () => {
    setConfirmPublishOpen(false);
    if (!apkFile) return;

    setError("");
    setNotice("");
    setSaving(true);
    setProgress(0);

    try {
      setStatus("Validating APK archive signature...");
      const header = new Uint8Array(await apkFile.slice(0, 4).arrayBuffer());
      if (
        header.length !== 4 ||
        header[0] !== 0x50 ||
        header[1] !== 0x4b ||
        header[2] !== 0x03 ||
        header[3] !== 0x04
      ) {
        throw new Error(
          "The selected file is not a valid APK archive (missing ZIP/APK header).",
        );
      }

      await uploadToGitHub(apkFile, fields, setProgress, setStatus);

      setProgress(100);
      setStatus("Release published.");
      setNotice(`Version ${fields.latestVersion} is now active.`);
      setApkFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      const data = await fetchReleases();
      setReleases(data.releases);
      setTotalReleases(data.total);
      setFields(getSuggestedFields(data.releases));
      setShowCreateForm(false);
      await refreshGitHubReleases();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not publish this APK.",
      );
      setStatus("");
    } finally {
      setSaving(false);
    }
  };

  const synchronizeGitHubRelease = async (
    release: GitHubReleaseOption,
    asset: GitHubReleaseOption["apkAssets"][number],
  ) => {
    const tagVersion = release.tagName.match(/^v?(\d+\.\d+\.\d+)$/)?.[1];
    if (!tagVersion) {
      setError(
        `Release tag ${release.tagName} must use a version like v1.2.3.`,
      );
      return;
    }
    if (
      !Number.isSafeInteger(Number(fields.latestBuildNumber)) ||
      !Number.isSafeInteger(Number(fields.minimumBuildNumber))
    ) {
      setError(
        "Open Create New Release and enter valid build numbers before syncing.",
      );
      return;
    }

    setError("");
    setNotice("");
    setSyncingAssetId(asset.id);
    try {
      const response = await fetch("/api/admin/app-releases/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          releaseId: release.id,
          assetId: asset.id,
          metadata: {
            platform: "android",
            ...fields,
            latestVersion: tagVersion,
            latestBuildNumber: Number(fields.latestBuildNumber),
            minimumBuildNumber: Number(fields.minimumBuildNumber),
            releaseNotes: release.releaseNotes || fields.releaseNotes,
          },
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setNotice(
        `GitHub release ${release.tagName} is active for mobile updates.`,
      );
      const data = await fetchReleases();
      setReleases(data.releases);
      setTotalReleases(data.total);
      setFields(getSuggestedFields(data.releases));
      await refreshGitHubReleases();
    } catch (syncError) {
      setError(
        errorMessage(syncError, "Could not synchronize this GitHub release."),
      );
    } finally {
      setSyncingAssetId(null);
    }
  };

  const changeActivation = async (release: AppRelease) => {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/app-releases/${release._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: release.isActive ? "deactivate" : "activate",
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setNotice(
        release.isActive
          ? `Version ${release.latestVersion} deactivated.`
          : `Version ${release.latestVersion} activated.`,
      );
      await loadReleases();
      if (viewing?._id === release._id) {
        setViewing((prev) =>
          prev ? { ...prev, isActive: !release.isActive } : null,
        );
      }
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not change release status.",
      );
    }
  };

  const deleteRelease = async (release: AppRelease) => {
    if (
      release.isActive ||
      !window.confirm(
        `Delete version ${release.latestVersion} and its ${
          release.githubReleaseId === undefined
            ? "legacy Cloudinary APK"
            : "GitHub release and all of its assets"
        }?`,
      )
    ) {
      return;
    }
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/app-releases/${release._id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(await responseError(response));
      setNotice(`Version ${release.latestVersion} deleted.`);
      if (viewing?._id === release._id) setViewing(null);
      await loadReleases();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this release.",
      );
    }
  };

  const openEditor = (release: AppRelease) => {
    setEditing(release);
    setEditFields({
      latestVersion: release.latestVersion,
      latestBuildNumber: String(release.latestBuildNumber),
      minimumVersion: release.minimumVersion,
      minimumBuildNumber: String(release.minimumBuildNumber),
      forceUpdate: release.forceUpdate,
      updateNotificationsEnabled: release.updateNotificationsEnabled !== false,
      updateMessage: release.updateMessage,
      releaseNotes: release.releaseNotes,
    });
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setError("");
    try {
      const response = await fetch(`/api/admin/app-releases/${editing._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: "android",
          ...editFields,
          latestBuildNumber: Number(editFields.latestBuildNumber),
          minimumBuildNumber: Number(editFields.minimumBuildNumber),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setEditing(null);
      setNotice("Release details updated.");
      await loadReleases();
    } catch (editError) {
      setError(
        editError instanceof Error
          ? editError.message
          : "Could not update release details.",
      );
    }
  };

  const copyChecksum = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-4 focus:ring-neutral-950/5 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500";

  const renderReleaseFields = (
    value: ReleaseFields,
    onChange: (key: keyof ReleaseFields, value: string | boolean) => void,
    lockVersion = false,
  ) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
            Version Name *
          </span>
          <input
            required
            pattern="[0-9]+\.[0-9]+\.[0-9]+"
            title="Use semantic format: 1.0.0"
            inputMode="text"
            autoComplete="off"
            placeholder="1.0.0"
            disabled={lockVersion}
            value={value.latestVersion}
            onChange={(event) =>
              onChange("latestVersion", event.target.value.trim())
            }
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
            Build Number *
          </span>
          <input
            required
            type="number"
            min="1"
            step="1"
            disabled={lockVersion}
            value={value.latestBuildNumber}
            onChange={(event) =>
              onChange("latestBuildNumber", event.target.value)
            }
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
            Minimum Supported Version *
          </span>
          <input
            required
            pattern="[0-9]+\.[0-9]+\.[0-9]+"
            title="Use semantic format: 1.0.0"
            inputMode="text"
            autoComplete="off"
            placeholder="1.0.0"
            value={value.minimumVersion}
            onChange={(event) =>
              onChange("minimumVersion", event.target.value.trim())
            }
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
            Minimum Supported Build *
          </span>
          <input
            required
            type="number"
            min="1"
            step="1"
            value={value.minimumBuildNumber}
            onChange={(event) =>
              onChange("minimumBuildNumber", event.target.value)
            }
            className={inputClass}
          />
        </label>
      </div>

      <label className="block">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
          Update Prompt Message
        </span>
        <input
          maxLength={500}
          value={value.updateMessage}
          onChange={(event) => onChange("updateMessage", event.target.value)}
          placeholder="Short message shown inside the mobile app update prompt"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
          Release Notes
        </span>
        <textarea
          rows={3}
          maxLength={5000}
          value={value.releaseNotes}
          onChange={(event) => onChange("releaseNotes", event.target.value)}
          placeholder="Describe new features, improvements, and bug fixes..."
          className={`${inputClass} resize-y`}
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
            value.forceUpdate
              ? "border-neutral-950 bg-neutral-950/[0.03]"
              : "border-neutral-200 bg-neutral-50/70 hover:border-neutral-300"
          }`}
        >
          <input
            type="checkbox"
            checked={value.forceUpdate}
            onChange={(event) => onChange("forceUpdate", event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-neutral-950"
          />
          <span>
            <span className="block text-xs font-bold text-neutral-950">
              Force Update
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-neutral-500">
              Require users to update before continuing to use the app.
            </span>
          </span>
        </label>

        <label
          className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
            value.updateNotificationsEnabled
              ? "border-neutral-950 bg-neutral-950/[0.03]"
              : "border-neutral-200 bg-neutral-50/70 hover:border-neutral-300"
          }`}
        >
          <input
            type="checkbox"
            checked={value.updateNotificationsEnabled}
            onChange={(event) =>
              onChange("updateNotificationsEnabled", event.target.checked)
            }
            className="mt-0.5 h-4 w-4 rounded accent-neutral-950"
          />
          <span>
            <span className="block text-xs font-bold text-neutral-950">
              Update Notifications
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-neutral-500">
              Announce this release via the mobile update-check API.
            </span>
          </span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* 2. Page Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-neutral-200/80 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-700">
              <Smartphone size={12} />
              Android APK
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ${
                activeRelease
                  ? "border-neutral-900 bg-neutral-950 text-white"
                  : "border-neutral-200 bg-white text-neutral-500"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeRelease ? "bg-emerald-400" : "bg-neutral-400"
                }`}
              />
              {activeRelease
                ? `Active · v${activeRelease.latestVersion}`
                : "No Active Release"}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            App Updates
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-neutral-500 sm:text-sm">
            Manage mobile app versions, publish releases, and control application updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadReleases()}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateSection}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800"
          >
            <Plus size={15} />
            Create New Release
          </button>
        </div>
      </header>

      {/* Feedback Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-xs font-medium text-red-900 sm:text-sm"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-red-600 transition hover:bg-red-100"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-neutral-900 bg-neutral-950 p-4 text-xs font-semibold text-white shadow-sm sm:text-sm"
        >
          <CheckCircle2 size={17} className="shrink-0 text-emerald-400" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
            className="rounded-lg p-1 text-neutral-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 3. Overview Statistics */}
      <section
        aria-label="Overview statistics"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
              Latest Version
            </span>
            <Layers size={15} />
          </div>
          <p className="mt-3 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
            {loading ? "—" : latestRelease ? `v${latestRelease.latestVersion}` : "None"}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {latestRelease ? `Build #${latestRelease.latestBuildNumber}` : "No builds uploaded"}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
              Total Releases
            </span>
            <Download size={15} />
          </div>
          <p className="mt-3 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
            {loading ? "—" : totalReleases}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Android APK history
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
              Active Release
            </span>
            <ShieldCheck size={15} />
          </div>
          <p className="mt-3 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
            {loading ? "—" : activeRelease ? `v${activeRelease.latestVersion}` : "Inactive"}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {activeRelease
              ? formatBytes(activeRelease.fileSize)
              : "Activate a build to serve"}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
              Last Published
            </span>
            <Calendar size={15} />
          </div>
          <p className="mt-3 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
            {loading ? "—" : formatDate(latestRelease?.releaseDate)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {latestRelease?.githubTagName || "SHA-256 verified"}
          </p>
        </div>
      </section>

      {/* 4. Current Release Section */}
      <section aria-label="Current active release">
        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100/70" />
        ) : activeRelease ? (
          <div className="rounded-2xl border-2 border-neutral-950 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Current Active Release
                  </span>
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                    Build {activeRelease.latestBuildNumber}
                  </span>
                  {activeRelease.forceUpdate && (
                    <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900">
                      Mandatory Update
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 className="text-2xl font-black tracking-tight text-neutral-950">
                    v{activeRelease.latestVersion}
                  </h2>
                  <span className="text-xs font-medium text-neutral-500">
                    Published {formatDate(activeRelease.releaseDate)} ·{" "}
                    {formatBytes(activeRelease.fileSize)} · Min supported: v
                    {activeRelease.minimumVersion} (#
                    {activeRelease.minimumBuildNumber})
                  </span>
                </div>

                <p className="line-clamp-2 max-w-3xl text-xs leading-relaxed text-neutral-600">
                  {activeRelease.releaseNotes ||
                    activeRelease.updateMessage ||
                    "No release notes provided for this build."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewing(activeRelease)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-800 transition hover:border-neutral-300 hover:bg-neutral-50"
                >
                  <Eye size={14} />
                  View Details
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(activeRelease)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-800 transition hover:border-neutral-300 hover:bg-neutral-50"
                >
                  <Pencil size={13} />
                  Edit Release
                </button>
                <button
                  type="button"
                  onClick={() => void changeActivation(activeRelease)}
                  className="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-neutral-100 px-4 text-xs font-bold text-neutral-900 transition hover:bg-neutral-200"
                >
                  Deactivate
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/70 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-black text-neutral-950">
                No Active Release
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Mobile update checks will return no available update until a release is activated or published.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateSection}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-neutral-950 px-5 text-xs font-bold text-white transition hover:bg-neutral-800"
            >
              <Plus size={14} />
              Publish First Release
            </button>
          </div>
        )}
      </section>

      {/* 5. Create New Release – Upload Interface */}
      {showCreateForm && (
        <section
          ref={createSectionRef}
          aria-label="Create new release"
          className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                New Release
              </span>
              <h2 className="mt-1 text-lg font-black tracking-tight text-neutral-950">
                Upload APK &amp; Publish Release
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Streams the APK in chunks, creates a GitHub Release, verifies SHA-256, and activates it.
              </p>
            </div>
            <button
              type="button"
              onClick={resetCreateForm}
              disabled={saving}
              aria-label="Close create release panel"
              className="rounded-full p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-40"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
              <div>{renderReleaseFields(fields, setField)}</div>

              {/* Drag and Drop APK Area */}
              <div className="flex flex-col justify-between space-y-4">
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragActive(false);
                    const dropped = event.dataTransfer.files?.[0] ?? null;
                    handleSelectedFile(dropped);
                  }}
                  className={`flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                    dragActive
                      ? "border-neutral-950 bg-neutral-100"
                      : apkFile
                        ? "border-neutral-900 bg-neutral-50"
                        : "border-neutral-300 bg-neutral-50/60 hover:border-neutral-400"
                  }`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
                    {apkFile ? (
                      <FileArchive size={22} />
                    ) : (
                      <UploadCloud size={22} />
                    )}
                  </span>

                  <p className="mt-3 max-w-full truncate text-sm font-bold text-neutral-950">
                    {apkFile ? apkFile.name : "Drag & drop Android APK"}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {apkFile
                      ? `${formatBytes(apkFile.size)} · Ready to upload`
                      : "Signed .apk archive · Max 2 GiB"}
                  </p>

                  <input
                    ref={fileInputRef}
                    id="apk-file"
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    className="sr-only"
                    onChange={(event) =>
                      handleSelectedFile(event.target.files?.[0] ?? null)
                    }
                  />

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={saving}
                      className="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-4 text-xs font-bold text-neutral-800 transition hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50"
                    >
                      {apkFile ? "Replace File" : "Browse Files"}
                    </button>
                    {apkFile && (
                      <button
                        type="button"
                        onClick={() => handleSelectedFile(null)}
                        disabled={saving}
                        className="inline-flex h-9 items-center rounded-full border border-neutral-200 px-3.5 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {saving && (
                  <div
                    className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4"
                    aria-live="polite"
                  >
                    <div className="flex justify-between gap-3 text-xs font-semibold text-neutral-700">
                      <span className="truncate">{status}</span>
                      <span className="shrink-0 font-mono">{progress}%</span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-neutral-200"
                      role="progressbar"
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-neutral-950 transition-[width]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={resetCreateForm}
                    disabled={saving}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-neutral-200 px-5 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 text-xs font-bold uppercase tracking-[0.12em] text-white shadow-sm transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <LoaderCircle size={15} className="animate-spin" />
                    ) : (
                      <UploadCloud size={15} />
                    )}
                    {saving ? "Publishing..." : "Publish Release"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* 6. Release History (Search, Filter, Sort, Table + Mobile Cards) */}
      <section
        aria-label="Release history"
        className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-neutral-100 p-5 sm:p-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-black tracking-tight text-neutral-950">
              Release History
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Inspect published versions, switch the active build, or edit metadata.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search version or build..."
                aria-label="Search releases by version"
                className="h-9 w-full rounded-full border border-neutral-200 bg-neutral-50/70 pl-9 pr-4 text-xs font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white sm:w-52"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                setCurrentPage(1);
              }}
              aria-label="Filter by status"
              className="h-9 rounded-full border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 outline-none focus:border-neutral-950"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
              <option value="mandatory">Mandatory Only</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) =>
                  prev === "newest" ? "oldest" : "newest",
                )
              }
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
            >
              <ArrowUpDown size={13} />
              {sortOrder === "newest" ? "Newest First" : "Oldest First"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-14 text-xs font-medium text-neutral-500">
            <LoaderCircle size={16} className="animate-spin" />
            Loading release history...
          </div>
        ) : paginatedReleases.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Smartphone size={28} className="mx-auto text-neutral-300" />
            <p className="mt-3 text-sm font-bold text-neutral-800">
              {releases.length === 0
                ? "No releases published yet"
                : "No releases match your filters"}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {releases.length === 0
                ? "Click Create New Release to upload your first Android APK."
                : "Try clearing your search or changing the status filter."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/70 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
                    <th className="px-6 py-3.5">Version</th>
                    <th className="px-4 py-3.5">Build Number</th>
                    <th className="px-4 py-3.5">Release Date</th>
                    <th className="px-4 py-3.5">File Size</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-xs">
                  {paginatedReleases.map((release) => (
                    <tr
                      key={release._id}
                      className="transition hover:bg-neutral-50/60"
                    >
                      <td className="px-6 py-4">
                        <div className="font-black text-neutral-950">
                          v{release.latestVersion}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-400">
                          Min v{release.minimumVersion}
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono font-semibold text-neutral-700">
                        #{release.latestBuildNumber}
                      </td>
                      <td className="px-4 py-4 text-neutral-600">
                        {formatDate(release.releaseDate)}
                      </td>
                      <td className="px-4 py-4 text-neutral-600">
                        {formatBytes(release.fileSize)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              release.isActive
                                ? "bg-neutral-950 text-white"
                                : "bg-neutral-100 text-neutral-600"
                            }`}
                          >
                            {release.isActive ? "Active" : "Inactive"}
                          </span>
                          {release.forceUpdate && (
                            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10px] font-bold text-neutral-700">
                              Force
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewing(release)}
                            aria-label={`View details for v${release.latestVersion}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 text-[11px] font-bold text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            <Eye size={12} />
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditor(release)}
                            aria-label={`Edit v${release.latestVersion}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void changeActivation(release)}
                            className={`h-8 rounded-full px-3 text-[11px] font-bold transition ${
                              release.isActive
                                ? "border border-neutral-300 bg-neutral-100 text-neutral-800 hover:bg-neutral-200"
                                : "bg-neutral-950 text-white hover:bg-neutral-800"
                            }`}
                          >
                            {release.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteRelease(release)}
                            disabled={release.isActive}
                            aria-label={`Delete v${release.latestVersion}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-neutral-100 md:hidden">
              {paginatedReleases.map((release) => (
                <article key={release._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-neutral-950">
                          v{release.latestVersion}
                        </h3>
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
                          #{release.latestBuildNumber}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {formatDate(release.releaseDate)} ·{" "}
                        {formatBytes(release.fileSize)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        release.isActive
                          ? "bg-neutral-950 text-white"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {release.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewing(release)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-neutral-200 text-xs font-bold text-neutral-800"
                    >
                      <Eye size={13} />
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor(release)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-neutral-200 text-xs font-bold text-neutral-800"
                    >
                      <Pencil size={12} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void changeActivation(release)}
                      className={`h-9 rounded-full text-xs font-bold ${
                        release.isActive
                          ? "border border-neutral-300 bg-neutral-100 text-neutral-800"
                          : "bg-neutral-950 text-white"
                      }`}
                    >
                      {release.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRelease(release)}
                      disabled={release.isActive}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-neutral-200 text-xs font-bold text-red-600 disabled:opacity-35"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-neutral-100 px-5 py-3.5 text-xs">
                <span className="text-neutral-500">
                  Page {Math.min(currentPage, totalPages)} of {totalPages} (
                  {filteredReleases.length} releases)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-8 rounded-full border border-neutral-200 px-3.5 font-bold text-neutral-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    className="h-8 rounded-full border border-neutral-200 px-3.5 font-bold text-neutral-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Published GitHub Releases Sync */}
      <section
        aria-label="Published GitHub releases"
        className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-800">
              <GitBranch size={16} />
            </span>
            <div>
              <h2 className="text-sm font-black tracking-tight text-neutral-950">
                GitHub Releases Sync
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Import stable GitHub releases directly using your current build settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshGitHubReleases()}
            disabled={githubLoading}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              className={githubLoading ? "animate-spin" : ""}
            />
            Check GitHub
          </button>
        </div>

        {githubLoading && githubReleases.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-8 text-xs text-neutral-500">
            <LoaderCircle size={15} className="animate-spin" />
            Loading GitHub releases...
          </div>
        ) : githubReleases.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-neutral-500">
            No published stable GitHub releases with APK assets were found.
          </p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {githubReleases.map((release) => (
              <article
                key={release.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-black text-neutral-950 sm:text-sm">
                      {release.name}
                    </h3>
                    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600">
                      {release.tagName}
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {formatDate(release.publishedAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {release.apkAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="max-w-52 truncate rounded-lg bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-600">
                        {asset.name} · {formatBytes(asset.size)}
                      </span>
                      <button
                        type="button"
                        disabled={
                          syncingAssetId !== null || release.synchronized
                        }
                        onClick={() =>
                          void synchronizeGitHubRelease(release, asset)
                        }
                        className="inline-flex h-8 items-center rounded-full bg-neutral-950 px-3.5 text-[11px] font-bold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                      >
                        {syncingAssetId === asset.id
                          ? "Syncing..."
                          : release.synchronized
                            ? "Synced"
                            : "Sync & Activate"}
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Publish Confirmation Dialog */}
      {confirmPublishOpen && apkFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmPublishOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-publish-title"
            className="w-full max-w-md space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                Confirm Release
              </span>
              <h3
                id="confirm-publish-title"
                className="mt-1 text-lg font-black text-neutral-950"
              >
                Publish v{fields.latestVersion} (Build {fields.latestBuildNumber})?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                This will upload the APK to GitHub Releases, verify its SHA-256 checksum, and set it as the active Android release.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-neutral-100 bg-neutral-50 p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">APK File</span>
                <span className="truncate font-bold text-neutral-900">
                  {apkFile.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Size</span>
                <span className="font-bold text-neutral-900">
                  {formatBytes(apkFile.size)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Force Update</span>
                <span className="font-bold text-neutral-900">
                  {fields.forceUpdate ? "Yes (Mandatory)" : "No (Optional)"}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmPublishOpen(false)}
                className="h-10 rounded-full border border-neutral-200 px-5 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmAndPublish()}
                className="h-10 rounded-full bg-neutral-950 px-5 text-xs font-bold text-white transition hover:bg-neutral-800"
              >
                Yes, Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Release Details Modal */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewing(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-release-title"
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      viewing.isActive
                        ? "bg-neutral-950 text-white"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {viewing.isActive ? "Active" : "Inactive"}
                  </span>
                  <span className="text-xs font-bold text-neutral-500">
                    Build #{viewing.latestBuildNumber}
                  </span>
                </div>
                <h3
                  id="view-release-title"
                  className="mt-2 text-xl font-black text-neutral-950"
                >
                  Version {viewing.latestVersion}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Published {formatDate(viewing.releaseDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Close release details"
                className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 p-3.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Minimum Supported
                </p>
                <p className="mt-1 font-bold text-neutral-900">
                  v{viewing.minimumVersion} (Build #{viewing.minimumBuildNumber})
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 p-3.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Update Behavior
                </p>
                <p className="mt-1 font-bold text-neutral-900">
                  {viewing.forceUpdate ? "Mandatory" : "Optional"} ·{" "}
                  {viewing.updateNotificationsEnabled !== false
                    ? "Notifications On"
                    : "Notifications Off"}
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 p-3.5 text-xs">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  <HardDrive size={11} />
                  APK Binary
                </p>
                <p className="mt-1 truncate font-bold text-neutral-900">
                  {viewing.apkFileName || "app-release.apk"} ·{" "}
                  {formatBytes(viewing.fileSize)}
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 p-3.5 text-xs">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  <GitBranch size={11} />
                  GitHub Release
                </p>
                <p className="mt-1 truncate font-bold text-neutral-900">
                  {viewing.githubTagName
                    ? `${viewing.githubTagName} (ID: ${viewing.githubReleaseId ?? "—"})`
                    : "Legacy / Direct"}
                </p>
              </div>
            </div>

            {viewing.sha256 && (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    SHA-256 Checksum
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyChecksum(viewing.sha256)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-700 hover:text-neutral-950"
                  >
                    {copiedSha ? <Check size={12} /> : <Copy size={12} />}
                    {copiedSha ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-1.5 break-all font-mono text-[11px] text-neutral-700">
                  {viewing.sha256}
                </p>
              </div>
            )}

            {viewing.updateMessage && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Update Prompt Message
                </p>
                <p className="rounded-2xl border border-neutral-100 bg-neutral-50 p-3.5 text-xs leading-relaxed text-neutral-700">
                  {viewing.updateMessage}
                </p>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Release Notes
              </p>
              <p className="whitespace-pre-wrap rounded-2xl border border-neutral-100 bg-neutral-50 p-3.5 text-xs leading-relaxed text-neutral-700">
                {viewing.releaseNotes || "No release notes provided."}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-4">
              {viewing.apkUrl ? (
                <a
                  href={viewing.apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-200 px-4 text-xs font-bold text-neutral-800 transition hover:bg-neutral-50"
                >
                  <Download size={13} />
                  Download APK
                </a>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openEditor(target);
                  }}
                  className="h-9 rounded-full border border-neutral-200 px-4 text-xs font-bold text-neutral-800 transition hover:bg-neutral-50"
                >
                  Edit Release
                </button>
                <button
                  type="button"
                  onClick={() => void changeActivation(viewing)}
                  className="h-9 rounded-full bg-neutral-950 px-4 text-xs font-bold text-white transition hover:bg-neutral-800"
                >
                  {viewing.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Release Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(null);
          }}
        >
          <form
            onSubmit={saveEdit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-release-title"
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
              <div>
                <h3
                  id="edit-release-title"
                  className="text-lg font-black text-neutral-950 sm:text-xl"
                >
                  Edit v{editing.latestVersion}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  APK binary and SHA-256 checksum remain unchanged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit dialog"
                className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
              >
                <X size={18} />
              </button>
            </div>

            {renderReleaseFields(
              editFields,
              (key, value) =>
                setEditFields((current) => ({ ...current, [key]: value })),
              Boolean(editing.githubReleaseId),
            )}

            <div className="flex justify-end gap-2.5 border-t border-neutral-100 pt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-10 rounded-full border border-neutral-200 px-5 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-full bg-neutral-950 px-5 text-xs font-bold text-white transition hover:bg-neutral-800"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

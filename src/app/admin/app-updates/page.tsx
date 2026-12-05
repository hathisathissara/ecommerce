"use client";

import {
  AlertCircle,
  CheckCircle2,
  Download,
  LoaderCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type AppRelease = {
  _id: string;
  platform: "android";
  latestVersion: string;
  latestBuildNumber: number;
  minimumVersion: string;
  minimumBuildNumber: number;
  forceUpdate: boolean;
  updateMessage: string;
  apkUrl: string;
  cloudinaryPublicId: string;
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
  updateMessage: string;
  releaseNotes: string;
};

type UploadSignature = {
  cloudName: string;
  apiKey: string;
  signature: string;
  timestamp: number;
  folder: string;
  publicId: string;
  context: string;
  overwrite: boolean;
};

const emptyFields: ReleaseFields = {
  latestVersion: "",
  latestBuildNumber: "",
  minimumVersion: "1.0.0",
  minimumBuildNumber: "1",
  forceUpdate: false,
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
    updateMessage: "",
    releaseNotes: "",
  };
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function hashFile(file: File) {
  return file.arrayBuffer().then(async (buffer) => {
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  });
}

function uploadToCloudinary(
  file: File,
  upload: UploadSignature,
  onProgress: (progress: number) => void,
) {
  return new Promise<{ public_id: string }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${upload.cloudName}/raw/upload`,
    );
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    request.onerror = () => reject(new Error("APK upload was interrupted."));
    request.onload = () => {
      let response: { public_id?: string; error?: { message?: string } };
      try {
        response = JSON.parse(request.responseText);
      } catch {
        reject(new Error("Cloudinary returned an invalid upload response."));
        return;
      }
      if (request.status < 200 || request.status >= 300 || !response.public_id) {
        reject(new Error(response.error?.message || "APK upload failed."));
        return;
      }
      resolve({ public_id: response.public_id });
    };

    const body = new FormData();
    body.append("file", file);
    body.append("api_key", upload.apiKey);
    body.append("timestamp", String(upload.timestamp));
    body.append("folder", upload.folder);
    body.append("public_id", upload.publicId);
    body.append("context", upload.context);
    body.append("overwrite", String(upload.overwrite));
    body.append("signature", upload.signature);
    request.send(body);
  });
}

async function responseError(response: Response) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : "The request failed.";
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

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function AdminAppUpdates() {
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [totalReleases, setTotalReleases] = useState(0);
  const [fields, setFields] = useState<ReleaseFields>(emptyFields);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<AppRelease | null>(null);
  const [editFields, setEditFields] = useState<ReleaseFields>(emptyFields);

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

  const activeRelease = releases.find((release) => release.isActive);
  const setField = (key: keyof ReleaseFields, value: string | boolean) =>
    setFields((current) => ({ ...current, [key]: value }));

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!apkFile || !apkFile.name.toLowerCase().endsWith(".apk")) {
      setError("Choose an APK file.");
      return;
    }
    if (apkFile.size < 1 || apkFile.size > 100_000_000) {
      setError("APK files must be smaller than 100 MB.");
      return;
    }
    if (
      !fields.latestVersion.trim() ||
      !Number.isSafeInteger(Number(fields.latestBuildNumber)) ||
      !Number.isSafeInteger(Number(fields.minimumBuildNumber))
    ) {
      setError("Enter a version and valid build numbers.");
      return;
    }

    setSaving(true);
    setProgress(0);
    try {
      setStatus("Checking APK file...");
      const header = new Uint8Array(await apkFile.slice(0, 4).arrayBuffer());
      if (
        header.length !== 4 ||
        header[0] !== 0x50 ||
        header[1] !== 0x4b ||
        header[2] !== 0x03 ||
        header[3] !== 0x04
      ) {
        throw new Error("The selected file is not a valid APK archive.");
      }

      setStatus("Calculating SHA-256...");
      const sha256 = await hashFile(apkFile);
      const signatureResponse = await fetch(
        "/api/admin/app-releases/upload-signature",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: apkFile.name,
            fileSize: apkFile.size,
            sha256,
          }),
        },
      );
      if (!signatureResponse.ok) {
        throw new Error(await responseError(signatureResponse));
      }

      setStatus("Uploading APK to Cloudinary...");
      const upload = (await signatureResponse.json()) as UploadSignature;
      const uploaded = await uploadToCloudinary(apkFile, upload, setProgress);

      setStatus("Saving release...");
      const releaseResponse = await fetch("/api/admin/app-releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: "android",
          latestVersion: fields.latestVersion.trim(),
          latestBuildNumber: Number(fields.latestBuildNumber),
          minimumVersion: fields.minimumVersion.trim(),
          minimumBuildNumber: Number(fields.minimumBuildNumber),
          forceUpdate: fields.forceUpdate,
          updateMessage: fields.updateMessage.trim(),
          releaseNotes: fields.releaseNotes.trim(),
          activateImmediately: true,
          cloudinaryPublicId: uploaded.public_id,
          fileSize: apkFile.size,
          sha256,
        }),
      });
      if (!releaseResponse.ok) {
        throw new Error(await responseError(releaseResponse));
      }

      setProgress(100);
      setStatus("Release published.");
      setNotice(`Version ${fields.latestVersion} is now active.`);
      setFields(emptyFields);
      setApkFile(null);
      const input = document.getElementById(
        "apk-file",
      ) as HTMLInputElement | null;
      if (input) input.value = "";
      const data = await fetchReleases();
      setReleases(data.releases);
      setTotalReleases(data.total);
      setFields(getSuggestedFields(data.releases));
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
          ? "Release deactivated."
          : `Version ${release.latestVersion} activated.`,
      );
      await loadReleases();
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
        `Delete version ${release.latestVersion} and its APK from Cloudinary?`,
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
      updateMessage: release.updateMessage,
      releaseNotes: release.releaseNotes,
    });
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setError("");
    try {
      const response = await fetch(
        `/api/admin/app-releases/${editing._id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platform: "android",
            ...editFields,
            latestBuildNumber: Number(editFields.latestBuildNumber),
            minimumBuildNumber: Number(editFields.minimumBuildNumber),
          }),
        },
      );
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

  const releaseFields = (
    value: ReleaseFields,
    onChange: (key: keyof ReleaseFields, value: string | boolean) => void,
  ) => (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-xs font-bold text-gray-600">
          Version name
          <input
            required
            pattern="[0-9]+\.[0-9]+\.[0-9]+"
            title="Use format: 1.0.0"
            inputMode="text"
            autoComplete="off"
            placeholder="1.0.0"
            value={value.latestVersion}
            onChange={(event) => onChange("latestVersion", event.target.value.trim())}
            className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
          />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Build number
          <input
            required
            type="number"
            min="1"
            step="1"
            value={value.latestBuildNumber}
            onChange={(event) =>
              onChange("latestBuildNumber", event.target.value)
            }
            className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
          />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Minimum supported version
          <input
            required
            pattern="[0-9]+\.[0-9]+\.[0-9]+"
            title="Use format: 1.0.0"
            inputMode="text"
            autoComplete="off"
            placeholder="1.0.0"
            value={value.minimumVersion}
            onChange={(event) =>
              onChange("minimumVersion", event.target.value.trim())
            }
            className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
          />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Minimum supported build
          <input
            required
            type="number"
            min="1"
            step="1"
            value={value.minimumBuildNumber}
            onChange={(event) =>
              onChange("minimumBuildNumber", event.target.value)
            }
            className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
          />
        </label>
      </div>
      <label className="block text-xs font-bold text-gray-600">
        Update message
        <input
          maxLength={500}
          value={value.updateMessage}
          onChange={(event) => onChange("updateMessage", event.target.value)}
          placeholder="A short message shown to customers"
          className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
        />
      </label>
      <label className="block text-xs font-bold text-gray-600">
        Release notes
        <textarea
          rows={4}
          maxLength={5000}
          value={value.releaseNotes}
          onChange={(event) => onChange("releaseNotes", event.target.value)}
          placeholder="Describe improvements and fixes"
          className="mt-2 w-full resize-y rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-medium text-gray-900 outline-none focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
        />
      </label>
      <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
        <input
          type="checkbox"
          checked={value.forceUpdate}
          onChange={(event) => onChange("forceUpdate", event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-gray-900"
        />
        <span>
          <span className="block text-sm font-bold text-gray-900">
            Require this update
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-gray-500">
            Users will not be able to continue until they install this release.
          </span>
        </span>
      </label>
    </>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400">
            Direct APK distribution
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-gray-950">
            App updates
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-500">
            Publish signed Android releases and control which version is offered
            to customers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReleases()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800"
        >
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Active release
            </span>
            <Smartphone size={18} className="text-gray-400" />
          </div>
          <p className="mt-4 text-2xl font-black text-gray-950">
            {activeRelease
              ? `v${activeRelease.latestVersion}`
              : "No active release"}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {activeRelease
              ? `Build ${activeRelease.latestBuildNumber} · ${formatBytes(activeRelease.fileSize)}`
              : "Publish a release to enable update checks"}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Release history
            </span>
            <Download size={18} className="text-gray-400" />
          </div>
          <p className="mt-4 text-2xl font-black text-gray-950">
            {loading ? "—" : totalReleases}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Stored APK releases for Android
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-gray-950 p-5 text-white shadow-sm">
          <div className="flex items-center gap-2 text-gray-300">
            <ShieldCheck size={18} />
            <span className="text-xs font-bold uppercase tracking-wider">
              Integrity checks
            </span>
          </div>
          <p className="mt-4 text-sm font-bold">SHA-256 verified</p>
          <p className="mt-1 text-xs leading-relaxed text-gray-400">
            APKs are stored as unique raw assets. Update clients verify their
            checksum before opening Android&apos;s installer.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <form
          onSubmit={handleUpload}
          className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div>
            <h3 className="text-lg font-black text-gray-950">
              Publish a release
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              Upload a new APK. Its build number must be higher than every
              previous release.
            </p>
          </div>

          {releaseFields(fields, setField)}

          <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-5">
            <label
              htmlFor="apk-file"
              className="flex cursor-pointer flex-col items-center text-center"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-gray-700 shadow-sm">
                <UploadCloud size={22} />
              </span>
              <span className="mt-3 text-sm font-bold text-gray-900">
                {apkFile ? apkFile.name : "Choose APK file"}
              </span>
              <span className="mt-1 text-xs text-gray-500">
                {apkFile
                  ? `${formatBytes(apkFile.size)} · APK`
                  : "Android package · maximum 100 MB"}
              </span>
              <input
                id="apk-file"
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                className="sr-only"
                onChange={(event) =>
                  setApkFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>

          {saving && (
            <div className="space-y-2" aria-live="polite">
              <div className="flex justify-between gap-3 text-xs font-semibold text-gray-600">
                <span>{status}</span>
                <span>{progress}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-gray-100"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-gray-900 transition-[width]"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-950 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <UploadCloud size={17} />
            )}
            {saving ? "Publishing release..." : "Upload and publish"}
          </button>
          <p className="text-center text-[11px] leading-relaxed text-gray-400">
            Uploads go directly to Cloudinary using a short-lived server
            signature. The API secret never reaches this page.
          </p>
        </form>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5 sm:px-6">
            <div>
              <h3 className="text-lg font-black text-gray-950">
                Release history
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Activate, edit, or remove stored builds.
              </p>
            </div>
            {loading && (
              <LoaderCircle size={17} className="animate-spin text-gray-400" />
            )}
          </div>

          {!loading && releases.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Smartphone size={30} className="mx-auto text-gray-300" />
              <p className="mt-3 text-sm font-bold text-gray-700">
                No releases yet
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Your published APKs will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {releases.map((release) => (
                <article key={release._id} className="p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-black text-gray-950">
                          v{release.latestVersion}
                        </h4>
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold text-gray-600">
                          Build {release.latestBuildNumber}
                        </span>
                        {release.isActive ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold text-gray-500">
                            Inactive
                          </span>
                        )}
                        {release.forceUpdate && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                            Mandatory
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-gray-500">
                        Minimum supported: {release.minimumVersion} · build{" "}
                        {release.minimumBuildNumber}
                      </p>
                      <p className="mt-1 text-xs text-gray-400">
                        {formatBytes(release.fileSize)} ·{" "}
                        {new Date(release.releaseDate).toLocaleDateString()}
                      </p>
                      {release.updateMessage && (
                        <p className="mt-3 text-xs leading-relaxed text-gray-600">
                          {release.updateMessage}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditor(release)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-[11px] font-bold text-gray-700 hover:bg-gray-50"
                      >
                        <Pencil size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void changeActivation(release)}
                        className={`rounded-lg px-3 py-2 text-[11px] font-bold ${
                          release.isActive
                            ? "border border-amber-200 text-amber-700 hover:bg-amber-50"
                            : "bg-gray-950 text-white hover:bg-gray-800"
                        }`}
                      >
                        {release.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteRelease(release)}
                        disabled={release.isActive}
                        aria-label={`Delete version ${release.latestVersion}`}
                        className="inline-flex items-center justify-center rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {release.releaseNotes && (
                    <details className="mt-4 text-xs text-gray-500">
                      <summary className="cursor-pointer font-bold text-gray-600">
                        View release notes
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap leading-relaxed">
                        {release.releaseNotes}
                      </p>
                    </details>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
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
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="edit-release-title"
                  className="text-xl font-black text-gray-950"
                >
                  Edit v{editing.latestVersion}
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  APK file and checksum remain unchanged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit dialog"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>
            {releaseFields(editFields, (key, value) =>
              setEditFields((current) => ({ ...current, [key]: value })),
            )}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gray-950 px-5 py-2.5 text-xs font-bold text-white"
              >
                Save release
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

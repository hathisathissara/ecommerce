"use client";

import {
  AlertCircle,
  CheckCircle2,
  Download,
  LoaderCircle,
  Smartphone,
} from "lucide-react";
import { useEffect, useState } from "react";

type AppRelease = {
  appName: string;
  latestVersion: string;
  latestBuildNumber: number;
  apkUrl: string;
  fileSize: number;
  releaseNotes: string;
  releaseDate: string;
};

type DownloadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "unavailable" }
  | { status: "ready"; release: AppRelease };

function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Size unavailable";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatReleaseDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function DownloadInstructions() {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-800">
          <Smartphone size={20} strokeWidth={1.7} />
        </span>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
            Android only
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-neutral-950">
            Installing the app
          </h2>
        </div>
      </div>

      <ol className="mt-6 grid gap-5 sm:grid-cols-3">
        {[
          {
            title: "Download the APK",
            text: "Tap the download button and open the downloaded file.",
          },
          {
            title: "Allow this browser",
            text: "If prompted, open Settings and allow your browser to install unknown apps.",
          },
          {
            title: "Install and shop",
            text: "Return to the installer, tap Install, then open the app.",
          },
        ].map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">
              {index + 1}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-neutral-900">
                {step.title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-neutral-500">
                {step.text}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 border-t border-neutral-100 pt-4 text-xs leading-5 text-neutral-500">
        APK installation is available on Android devices only. iPhone and iPad
        cannot install Android APK files.
      </p>
    </section>
  );
}

export default function DownloadAppPage() {
  const [state, setState] = useState<DownloadState>({ status: "loading" });
  const [retry, setRetry] = useState(0);
  const [downloadStarted, setDownloadStarted] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadRelease() {
      setState({ status: "loading" });
      try {
        const response = await fetch(
          "/api/mobile/app-update?platform=android&purpose=download",
          { cache: "no-store", signal: controller.signal },
        );
        const result = (await response.json()) as {
          available?: boolean;
          appName?: string;
          latestVersion?: string;
          latestBuildNumber?: number;
          fileSize?: number;
          releaseNotes?: string;
          releaseDate?: string;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(result.error || "Could not load the latest app release.");
        }
        if (!result.available) {
          if (active) setState({ status: "unavailable" });
          return;
        }
        if (
          typeof result.latestVersion !== "string" ||
          typeof result.latestBuildNumber !== "number" ||
          typeof result.fileSize !== "number"
        ) {
          throw new Error("The latest app release information is incomplete.");
        }

        if (active) {
          setState({
            status: "ready",
            release: {
              appName: result.appName || "The Store",
              latestVersion: result.latestVersion,
              latestBuildNumber: result.latestBuildNumber,
              apkUrl: `/api/mobile/app-update/download?build=${result.latestBuildNumber}`,
              fileSize: result.fileSize,
              releaseNotes: result.releaseNotes || "",
              releaseDate: result.releaseDate || "",
            },
          });
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Could not load the latest app release.",
          });
        }
      }
    }

    void loadRelease();
    return () => {
      active = false;
      controller.abort();
    };
  }, [retry]);

  useEffect(() => {
    if (!downloadStarted) return;
    const timeout = window.setTimeout(() => setDownloadStarted(false), 8000);
    return () => window.clearTimeout(timeout);
  }, [downloadStarted]);

  return (
    <div className="bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-7 sm:py-16 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mb-7 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-neutral-500">
              The shopping experience, made simpler
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-neutral-950 sm:text-5xl">
              Get the Android app
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-neutral-600 sm:text-base sm:leading-7">
              Browse the latest collection and shop from your Android phone.
            </p>
          </div>

          {state.status === "loading" && (
            <div
              className="rounded-3xl border border-neutral-200 bg-white p-10 text-center shadow-sm"
              role="status"
              aria-live="polite"
            >
              <LoaderCircle
                className="mx-auto animate-spin text-neutral-500"
                size={28}
              />
              <p className="mt-4 text-sm font-medium text-neutral-600">
                Checking the latest Android release…
              </p>
            </div>
          )}

          {state.status === "error" && (
            <div
              className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm"
              role="alert"
            >
              <AlertCircle className="mx-auto text-red-600" size={28} />
              <h2 className="mt-4 text-lg font-bold text-neutral-950">
                We couldn&apos;t load the app release
              </h2>
              <p className="mt-2 text-sm text-neutral-600">{state.message}</p>
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-neutral-700"
              >
                Try again
              </button>
            </div>
          )}

          {state.status === "unavailable" && (
            <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <Smartphone className="mx-auto text-neutral-400" size={30} />
              <h2 className="mt-4 text-xl font-bold text-neutral-950">
                No Android release is available yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-neutral-600">
                Please check back soon. The latest app download will appear here
                once it is published.
              </p>
            </div>
          )}

          {state.status === "ready" && (
            <>
              <section className="relative overflow-hidden rounded-[2rem] bg-neutral-950 p-6 text-white shadow-xl shadow-neutral-900/10 sm:p-10 lg:p-12">
                <div
                  className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-white/[0.07] blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-200">
                      <Smartphone size={13} />
                      Official Android app
                    </span>
                    <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
                      {state.release.appName}
                    </h2>
                    <p className="mt-2 text-sm text-neutral-300">
                      Version {state.release.latestVersion}
                      <span className="mx-2 text-neutral-600" aria-hidden="true">
                        ·
                      </span>
                      Build {state.release.latestBuildNumber}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-neutral-300">
                      <span>{formatFileSize(state.release.fileSize)}</span>
                      <span>
                        Released {formatReleaseDate(state.release.releaseDate)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-3 lg:items-end">
                    <a
                      href={state.release.apkUrl}
                      onClick={() => setDownloadStarted(true)}
                      className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-white px-7 text-sm font-bold text-neutral-950 transition hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto"
                    >
                      <Download size={18} />
                      {downloadStarted ? "Download started" : "Download APK"}
                    </a>
                    <p className="text-xs text-neutral-400" aria-live="polite">
                      {downloadStarted
                        ? "Your browser should begin downloading the APK."
                        : "Secure download · Android APK"}
                    </p>
                  </div>
                </div>
              </section>

              <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                  <div className="flex items-center gap-2 text-neutral-950">
                    <CheckCircle2 size={18} className="text-emerald-700" />
                    <h2 className="text-sm font-bold">Release details</h2>
                  </div>
                  <dl className="mt-5 divide-y divide-neutral-100">
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-neutral-500">Version</dt>
                      <dd className="font-semibold text-neutral-900">
                        {state.release.latestVersion}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-neutral-500">Build number</dt>
                      <dd className="font-semibold text-neutral-900">
                        {state.release.latestBuildNumber}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-neutral-500">APK file size</dt>
                      <dd className="font-semibold text-neutral-900">
                        {formatFileSize(state.release.fileSize)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-neutral-500">Release date</dt>
                      <dd className="text-right font-semibold text-neutral-900">
                        {formatReleaseDate(state.release.releaseDate)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                  <h2 className="text-sm font-bold text-neutral-950">
                    What&apos;s new
                  </h2>
                  {state.release.releaseNotes ? (
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-neutral-600">
                      {state.release.releaseNotes}
                    </p>
                  ) : (
                    <p className="mt-4 text-sm leading-7 text-neutral-500">
                      No release notes were provided for this version.
                    </p>
                  )}
                </section>
              </div>
            </>
          )}

          <div className="mt-6">
            <DownloadInstructions />
          </div>
        </div>
      </div>
    </div>
  );
}

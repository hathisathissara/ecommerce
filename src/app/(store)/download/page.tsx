import type { Metadata } from "next";
import DownloadAppPage from "@/components/DownloadAppPage";

export const metadata: Metadata = {
  title: "Download the Android App",
  description:
    "Download the latest Android app version and get the complete shopping experience on your phone.",
};

export default function DownloadPage() {
  return <DownloadAppPage />;
}

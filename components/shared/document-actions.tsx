"use client";

import { useState } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** File name from a (Cloudinary) URL, e.g. ".../eoi/documents/abc123.pdf" -> "abc123.pdf" */
export const fileNameFromUrl = (url: string, fallback = "document"): string => {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
    return last.includes(".") ? last : fallback;
  } catch {
    return fallback;
  }
};

/**
 * Download a file to the user's device.
 *
 * `<a download>` is ignored by browsers for files on another domain (Cloudinary),
 * so the file is fetched and saved from a local blob URL instead. If the fetch
 * is refused, the file is opened in a new tab and the reason is shown.
 */
export const downloadFile = async (url: string, fileName?: string) => {
  const name = fileName || fileNameFromUrl(url);
  try {
    const response = await fetch(url);
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        toast.error("The file host refused this download.", {
          description:
            "In Cloudinary, go to Settings → Security and enable \"Allow delivery of PDF and ZIP files\".",
        });
        return;
      }
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (error) {
    console.error("Download failed, opening file instead:", error);
    window.open(url, "_blank", "noopener,noreferrer");
  }
};

/** "View" (new tab) and "Download" buttons for an uploaded document. */
export function DocumentActions({ url, fileName }: { url: string; fileName?: string }) {
  const [isDownloading, setIsDownloading] = useState(false);
  const buttonClass = "h-9 w-9 bg-[#EED8D8] border-[#C13C3D] text-[#C13C3D] hover:bg-[#F7E1E1]";

  return (
    <div className="flex items-center gap-2">
      <Button size="icon" variant="outline" className={buttonClass} asChild title="View document">
        <a href={url} target="_blank" rel="noopener noreferrer" aria-label="View document">
          <ExternalLink className="h-4 w-4" />
        </a>
      </Button>
      <Button
        size="icon"
        variant="outline"
        className={buttonClass}
        title="Download document"
        aria-label="Download document"
        disabled={isDownloading}
        onClick={async () => {
          setIsDownloading(true);
          await downloadFile(url, fileName);
          setIsDownloading(false);
        }}
      >
        {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      </Button>
    </div>
  );
}

export default DocumentActions;

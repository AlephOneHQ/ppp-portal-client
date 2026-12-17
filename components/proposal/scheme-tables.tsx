"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { proposalPackageAPI, type SchemeTable } from "@/lib/api/proposal-package"

/**
 * Download buttons for the plot schedule and plot boundary coordinates.
 * Both tables are generated from the digital map when the scheme pack is checked,
 * so developers no longer upload them separately.
 */
export function SchemeTableDownloads({
  proposalId,
  tables,
}: {
  proposalId: string
  tables?: { plot_schedule?: number; plot_coordinates?: number }
}) {
  const [busy, setBusy] = useState<SchemeTable | null>(null)
  if (!tables?.plot_schedule) return null

  const download = async (table: SchemeTable) => {
    setBusy(table)
    try {
      const { blob, fileName } = await proposalPackageAPI.downloadTable(proposalId, table)
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      console.error("Table download failed:", error)
      toast.error("Could not download the table. Check the scheme pack again and retry.")
    } finally {
      setBusy(null)
    }
  }

  const items: { table: SchemeTable; label: string; count?: number; unit: string }[] = [
    { table: "plot-schedule", label: "Plot schedule", count: tables.plot_schedule, unit: "plots" },
    { table: "plot-coordinates", label: "Plot boundary coordinates", count: tables.plot_coordinates, unit: "points" },
  ]

  return (
    <div className="rounded-md border bg-white p-3">
      <p className="text-sm font-medium">Generated from the digital map</p>
      <p className="mb-2 text-xs text-muted-foreground">
        The plot schedule (land use and area) and boundary coordinates are read from your map, so you don&apos;t
        upload them separately. Download them to review.
      </p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Button
            key={item.table}
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => download(item.table)}
          >
            {busy === item.table ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {item.label} (CSV{item.count ? `, ${item.count.toLocaleString()} ${item.unit}` : ""})
          </Button>
        ))}
      </div>
    </div>
  )
}

export default SchemeTableDownloads

"use client"

import { useState } from "react"
import { CheckCircle2, ExternalLink, Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  formatBytes,
  proposalPackageAPI,
  type DocumentKind,
  type ProposalPackage,
} from "@/lib/api/proposal-package"
import { SchemeMapPreview, SchemeReportSummary } from "@/components/proposal/scheme-preview"
import { SchemeTableDownloads } from "@/components/proposal/scheme-tables"

const PARTS: { part: "A" | "B" | "C"; title: string }[] = [
  { part: "A", title: "Part A: Proposal document" },
  { part: "B", title: "Part B: Supporting drawings and reports" },
  { part: "C", title: "Part C: Registry Scheme Pack" },
]

const formatDate = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"

/**
 * Read-only view of a four-part proposal. Admins also get the scheme pack
 * "Check again" and "Accept scheme pack" actions; approving the proposal is
 * blocked until the pack is accepted.
 */
export function ProposalPackageReview({
  pkg,
  isAdmin,
  onChange,
}: {
  pkg: ProposalPackage
  isAdmin: boolean
  onChange?: (pkg: ProposalPackage) => void
}) {
  const [busy, setBusy] = useState<"check" | "accept" | null>(null)
  const rules = pkg.requirements.documents
  const ruleFor = (kind: DocumentKind) => rules.find((r) => r.kind === kind)
  const report = pkg.scheme_pack.report
  const underReview = pkg.status === "submitted" || pkg.status === "under_review"

  const run = async (kind: "check" | "accept") => {
    setBusy(kind)
    const res =
      kind === "check"
        ? await proposalPackageAPI.checkSchemePack(pkg.proposal_id)
        : await proposalPackageAPI.acceptSchemePack(pkg.proposal_id)
    setBusy(null)
    if (res.success && res.data) {
      onChange?.(res.data)
      toast.success(kind === "check" ? "Scheme pack checked" : "Registry Scheme Pack accepted")
    } else {
      toast.error(res.message || "Something went wrong")
    }
  }

  return (
    <div className="space-y-8">
      {PARTS.map(({ part, title }) => {
        const docs = pkg.documents.filter((d) => ruleFor(d.kind)?.part === part)
        return (
          <section key={part}>
            <h2 className="mb-3 text-lg font-semibold">{title}</h2>
            {docs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No files.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">File</th>
                      {part !== "B" && <th className="py-2 pr-4 font-medium">Item</th>}
                      <th className="py-2 pr-4 font-medium">Size</th>
                      <th className="py-2 pr-4 font-medium">Uploaded</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map((d) => (
                      <tr key={d.id || d.url} className="border-b last:border-0">
                        <td className="py-2 pr-4 break-all">{d.file_name}</td>
                        {part !== "B" && <td className="py-2 pr-4">{ruleFor(d.kind)?.label}</td>}
                        <td className="py-2 pr-4 whitespace-nowrap">{formatBytes(d.size_bytes)}</td>
                        <td className="py-2 pr-4 whitespace-nowrap">{formatDate(d.uploaded_at)}</td>
                        <td className="py-2 text-right">
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#C13C3D] underline"
                          >
                            View <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {part === "B" && (
              <p className="mt-2 text-xs text-muted-foreground">
                Expected: {pkg.requirements.supporting_expected.join("; ")}. Check that each one is present.
              </p>
            )}
            {part === "C" && (
              <div className="mt-4 space-y-4 rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">Scheme pack check</h3>
                  <div className="flex flex-wrap gap-2">
                    {isAdmin && (
                      <Button variant="outline" size="sm" onClick={() => run("check")} disabled={busy !== null}>
                        {busy === "check" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                        Check again
                      </Button>
                    )}
                    {isAdmin && underReview && !pkg.scheme_pack.accepted_at && (
                      <Button
                        size="sm"
                        className="bg-[#C13C3D] text-white hover:bg-[#A02F30]"
                        onClick={() => run("accept")}
                        disabled={busy !== null || !report?.ok || !pkg.scheme_pack.is_current}
                        title={!report?.ok ? "The pack has errors" : undefined}
                      >
                        {busy === "accept" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Accept scheme pack
                      </Button>
                    )}
                  </div>
                </div>
                {pkg.scheme_pack.accepted_at && (
                  <p className="flex items-center gap-1.5 text-sm text-green-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Accepted {formatDate(pkg.scheme_pack.accepted_at)}
                    {pkg.scheme_pack.accepted_by ? ` by ${pkg.scheme_pack.accepted_by}` : ""}. OYNTCDA loads these
                    plots into the Land Registry when the PDA is signed.
                  </p>
                )}
                {isAdmin && underReview && !pkg.scheme_pack.accepted_at && (
                  <p className="text-xs text-muted-foreground">
                    Accept the scheme pack before accepting the proposal.
                  </p>
                )}
                {report ? (
                  <>
                    <SchemeReportSummary report={report} isCurrent={pkg.scheme_pack.is_current} />
                    <SchemeTableDownloads proposalId={pkg.proposal_id} tables={pkg.scheme_pack.tables} />
                    {report.preview?.features?.length ? <SchemeMapPreview report={report} /> : null}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Not checked yet.</p>
                )}
              </div>
            )}
          </section>
        )
      })}

      <section>
        <h2 className="mb-2 text-lg font-semibold">Part D: Declaration</h2>
        <p className="text-sm">
          {pkg.declaration_accepted_at ? "✓ " : "Not confirmed: "}
          {pkg.declaration_text}
        </p>
        {pkg.declaration_accepted_at && (
          <p className="mt-1 text-xs text-muted-foreground">Confirmed {formatDate(pkg.declaration_accepted_at)}</p>
        )}
      </section>
    </div>
  )
}

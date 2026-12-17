"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, Loader2, RefreshCw, Upload } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cloudinaryAPI } from "@/lib/cloudinary"
import {
  fileExtension,
  formatBytes,
  proposalPackageAPI,
  proposalStatusLabel,
  type DocumentKind,
  type DocumentRule,
  type PackageDocument,
  type ProposalPackage,
} from "@/lib/api/proposal-package"
import { SchemeMapPreview, SchemeReportSummary } from "@/components/proposal/scheme-preview"
import { ProposalPackageReview } from "@/components/proposal/package-review"
import { SchemeTableDownloads } from "@/components/proposal/scheme-tables"

const TEMPLATE_BASE = "/templates/"
// The plot schedule and boundary coordinates are generated from the digital map.
const SCHEME_KINDS: DocumentKind[] = ["digital_map"]

const formatDate = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""

const formatList = (exts: string[]) => exts.map((e) => e.toUpperCase()).join(", ")

/* ------------------------------------------------------------------------ */
/* Small building blocks                                                     */
/* ------------------------------------------------------------------------ */

function DropArea({
  accept,
  multiple,
  disabled,
  busy,
  label,
  onFiles,
}: {
  accept: string
  multiple?: boolean
  disabled?: boolean
  busy?: boolean
  label: string
  onFiles: (files: File[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      className={`flex min-h-[64px] items-center justify-center rounded-md border border-dashed px-4 py-3 text-sm transition-colors ${
        over ? "border-[#C13C3D] bg-[#FBEFEF]" : "border-gray-300 bg-gray-50"
      } ${disabled ? "opacity-60" : ""}`}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!disabled && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files))
      }}
    >
      {busy ? (
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
        </span>
      ) : (
        <span>
          <button
            type="button"
            className="font-medium underline"
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            {label}
          </button>{" "}
          or drag {multiple ? "them" : "it"} here
        </span>
      )}
      <input
        ref={input}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files || [])
          e.target.value = ""
          if (files.length) onFiles(files)
        }}
      />
    </div>
  )
}

function UploadedFile({
  doc,
  onReplace,
  onRemove,
  disabled,
}: {
  doc: PackageDocument
  onReplace: () => void
  onRemove: () => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm">
      <div className="min-w-0">
        <a href={doc.url} target="_blank" rel="noopener noreferrer" className="block truncate font-medium hover:underline">
          {doc.file_name}
        </a>
        <p className="text-xs text-muted-foreground">
          {fileExtension(doc.file_name).toUpperCase()}, {formatBytes(doc.size_bytes)}
          {doc.uploaded_at ? `, uploaded ${formatDate(doc.uploaded_at)}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 gap-3 text-xs">
        <button type="button" className="underline" onClick={onReplace} disabled={disabled}>
          Replace
        </button>
        <button type="button" className="text-red-700 underline" onClick={onRemove} disabled={disabled}>
          Remove
        </button>
      </div>
    </div>
  )
}

/** One single-file upload slot (Part A, and each Part C item). */
function SingleSlot({
  rule,
  doc,
  busy,
  disabled,
  onFile,
  onRemove,
}: {
  rule: DocumentRule
  doc?: PackageDocument
  busy: boolean
  disabled: boolean
  onFile: (file: File) => void
  onRemove: () => void
}) {
  const replaceInput = useRef<HTMLInputElement>(null)
  const accept = rule.extensions.map((e) => `.${e}`).join(",")
  return (
    <div>
      {doc && !busy ? (
        <UploadedFile
          doc={doc}
          disabled={disabled}
          onReplace={() => replaceInput.current?.click()}
          onRemove={onRemove}
        />
      ) : (
        <DropArea
          accept={accept}
          disabled={disabled}
          busy={busy}
          label="Choose file"
          onFiles={(files) => onFile(files[0])}
        />
      )}
      <input
        ref={replaceInput}
        type="file"
        className="hidden"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) onFile(f)
        }}
      />
    </div>
  )
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-white p-5 md:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------------ */
/* Page                                                                      */
/* ------------------------------------------------------------------------ */

export function ProposalPackageForm({ eoiId }: { eoiId: string }) {
  const router = useRouter()
  const [pkg, setPkg] = useState<ProposalPackage | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState<Record<string, number>>({})
  const [checking, setChecking] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Saves are queued so concurrent uploads never overwrite each other's file list.
  const docsRef = useRef<PackageDocument[]>([])
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  const apply = useCallback((next: ProposalPackage) => {
    docsRef.current = next.documents
    setPkg(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const res = await proposalPackageAPI.forEOI(eoiId)
      if (cancelled) return
      if (res.success && res.data) {
        apply(res.data)
      } else {
        toast.error(res.message || "Could not open the proposal page")
        router.replace(`/eoi/${eoiId}`)
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [eoiId, router, apply])

  const runCheck = useCallback(
    async (proposalId: string, quiet = false) => {
      setChecking(true)
      const res = await proposalPackageAPI.checkSchemePack(proposalId)
      setChecking(false)
      if (res.success && res.data) {
        apply(res.data)
        if (!quiet) toast.success(res.data.scheme_pack.report?.ok ? "Scheme pack passed all checks" : "Scheme pack has errors to fix")
      } else {
        toast.error(res.message || "Could not check the scheme pack")
      }
    },
    [apply],
  )

  const saveDocs = useCallback(
    (mutate: (docs: PackageDocument[]) => PackageDocument[]) => {
      if (!pkg) return Promise.resolve()
      const proposalId = pkg.proposal_id
      const job = queue.current.then(async () => {
        const res = await proposalPackageAPI.save(proposalId, { documents: mutate(docsRef.current) })
        if (res.success && res.data) {
          apply(res.data)
          const kinds = new Set(res.data.documents.map((d) => d.kind))
          if (SCHEME_KINDS.some((k) => kinds.has(k)) && !res.data.scheme_pack.is_current) {
            await runCheck(proposalId, true)
          }
        } else {
          toast.error(res.message || "Could not save")
        }
      })
      queue.current = job.catch(() => undefined)
      return job
    },
    [pkg, apply, runCheck],
  )

  const upload = useCallback(
    async (rule: DocumentRule, files: File[], replaceUrl?: string) => {
      if (!pkg) return
      const ok: File[] = []
      for (const f of files) {
        const ext = fileExtension(f.name)
        if (!rule.extensions.includes(ext)) {
          toast.error(`${f.name}: ${rule.label} must be ${formatList(rule.extensions)}.`)
        } else if (f.size > rule.max_bytes) {
          toast.error(`${f.name}: must be under ${formatBytes(rule.max_bytes)}.`)
        } else {
          ok.push(f)
        }
      }
      if (rule.kind === "supporting") {
        const current = docsRef.current.filter((d) => d.kind === "supporting").reduce((s, d) => s + d.size_bytes, 0)
        const adding = ok.reduce((s, f) => s + f.size, 0)
        if (current + adding > pkg.requirements.supporting_total_max_bytes) {
          toast.error("Supporting files must total 500 MB or less.")
          return
        }
      }
      if (!ok.length) return

      setUploading((u) => ({ ...u, [rule.kind]: (u[rule.kind] || 0) + ok.length }))
      try {
        const uploaded: PackageDocument[] = []
        for (const f of ok) {
          try {
            const r = await cloudinaryAPI.uploadFile(f, `ppp-portal/proposals/${pkg.proposal_id}`, "auto")
            uploaded.push({ kind: rule.kind, url: r.secure_url, file_name: f.name, size_bytes: f.size })
          } catch (e) {
            toast.error(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`)
          }
        }
        if (uploaded.length) {
          await saveDocs((docs) => {
            const rest = rule.multiple
              ? docs.filter((d) => d.url !== replaceUrl)
              : docs.filter((d) => d.kind !== rule.kind)
            return [...rest, ...uploaded]
          })
        }
      } finally {
        setUploading((u) => ({ ...u, [rule.kind]: Math.max(0, (u[rule.kind] || 1) - ok.length) }))
      }
    },
    [pkg, saveDocs],
  )

  const remove = (doc: PackageDocument) => saveDocs((docs) => docs.filter((d) => !(d.kind === doc.kind && d.url === doc.url)))

  const setDeclaration = async (checked: boolean) => {
    if (!pkg) return
    const res = await proposalPackageAPI.save(pkg.proposal_id, { declaration_accepted: checked })
    if (res.success && res.data) apply(res.data)
    else toast.error(res.message || "Could not save")
  }

  const setCrs = async (crs: string) => {
    if (!pkg) return
    const res = await proposalPackageAPI.save(pkg.proposal_id, { scheme_crs: crs })
    if (res.success && res.data) {
      apply(res.data)
      const kinds = new Set(res.data.documents.map((d) => d.kind))
      if (SCHEME_KINDS.some((k) => kinds.has(k))) await runCheck(res.data.proposal_id, true)
    } else toast.error(res.message || "Could not save")
  }

  const submit = async () => {
    if (!pkg) return
    setSubmitting(true)
    await queue.current
    const res = await proposalPackageAPI.submit(pkg.proposal_id)
    setSubmitting(false)
    setConfirmOpen(false)
    if (res.success && res.data) {
      apply(res.data)
      toast.success("Proposal submitted. Status: Proposal Under Review")
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else {
      if (res.missing?.length) {
        // refresh to show the latest missing list
        const fresh = await proposalPackageAPI.get(pkg.proposal_id)
        if (fresh.success && fresh.data) apply(fresh.data)
      }
      toast.error(res.missing?.[0] || res.message || "Could not submit the proposal")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading proposal…
      </div>
    )
  }
  if (!pkg) return null

  const rule = (kind: DocumentKind) => pkg.requirements.documents.find((r) => r.kind === kind)!
  const docOf = (kind: DocumentKind) => pkg.documents.find((d) => d.kind === kind)
  const supporting = pkg.documents.filter((d) => d.kind === "supporting")
  const supportingTotal = supporting.reduce((s, d) => s + d.size_bytes, 0)
  const anyUploading = Object.values(uploading).some((n) => n > 0)
  const disabled = !pkg.editable || submitting
  const report = pkg.scheme_pack.report
  const hasAnyScheme = SCHEME_KINDS.some((k) => docOf(k))
  // Offer a one-click fix when the files are clearly in a different coordinate system than the one selected.
  const crsOptions = pkg.requirements.crs_options
  const suggestedCrs = (() => {
    const s = report?.summary
    if (!s) return null
    const candidate = s.suggested_crs || (s.map_crs && s.map_crs !== pkg.scheme_crs ? s.map_crs : null)
    return candidate && candidate !== pkg.scheme_crs && crsOptions.some((o) => o.value === candidate) ? candidate : null
  })()
  const crsLabel = (value: string) => crsOptions.find((o) => o.value === value)?.label || value

  const breadcrumb = (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Link href="/eoi" className="hover:text-foreground">EOI</Link>
      <span>/</span>
      <Link href={`/eoi/${eoiId}`} className="hover:text-foreground">{pkg.project.title}</Link>
      <span>/</span>
      <span className="font-medium text-foreground">Project proposal</span>
    </div>
  )

  // Submitted / accepted: read-only.
  if (!pkg.editable) {
    return (
      <div className="mx-auto w-full max-w-5xl md:p-4">
        {breadcrumb}
        <div className="mb-6 rounded-lg border border-green-200 bg-green-50 p-5">
          <h1 className="text-xl font-semibold">Your proposal has been submitted.</h1>
          <p className="mt-1 text-sm">
            Status: <strong>{proposalStatusLabel(pkg.status)}</strong>
            {pkg.submitted_at ? ` · Submitted ${formatDate(pkg.submitted_at)}` : ""} · Reference {pkg.reference_id}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            OYNTCDA will review your proposal and Registry Scheme Pack and contact you if anything needs to change.
          </p>
          <Button variant="outline" className="mt-4" onClick={() => router.push(`/proposals/${pkg.proposal_id}`)}>
            View proposal
          </Button>
        </div>
        <ProposalPackageReview pkg={pkg} isAdmin={false} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 md:p-4">
      {breadcrumb}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Submit your project proposal</h1>
        <p className="text-sm text-muted-foreground">
          {pkg.project.title} · {proposalStatusLabel(pkg.status)}
          {pkg.status === "rejected" && " — update your files and submit again"}
        </p>
      </div>

      {/* Banner */}
      <div className="rounded-lg border-l-4 border-amber-400 bg-amber-50 p-4 text-sm">
        <p>
          <strong>Before you submit.</strong> You must have completed negotiations with OYNTCDA and signed the
          Framework MOU. Your proposal must be based on the Survey Plan OYNTCDA provided to you. Proposals that do not
          match this Survey Plan will be returned.
        </p>
        {(pkg.requirements.sample_proposal_url || pkg.requirements.proposal_checklist_url) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {pkg.requirements.sample_proposal_url && (
              <Button variant="outline" size="sm" asChild>
                <a href={pkg.requirements.sample_proposal_url} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-2 h-4 w-4" /> Download sample proposal
                </a>
              </Button>
            )}
            {pkg.requirements.proposal_checklist_url && (
              <Button variant="outline" size="sm" asChild>
                <a href={pkg.requirements.proposal_checklist_url} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-2 h-4 w-4" /> Download proposal checklist
                </a>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Part A */}
      <Card title="Part A: Proposal document" subtitle="One file. Must follow the sample proposal section order.">
        <Label className="font-medium">
          {rule("proposal_document").label} <span className="text-red-600">*</span>
        </Label>
        <p className="mb-2 text-xs text-muted-foreground">PDF. Up to {formatBytes(rule("proposal_document").max_bytes)}</p>
        <SingleSlot
          rule={rule("proposal_document")}
          doc={docOf("proposal_document")}
          busy={!!uploading.proposal_document}
          disabled={disabled}
          onFile={(f) => upload(rule("proposal_document"), [f])}
          onRemove={() => remove(docOf("proposal_document")!)}
        />
      </Card>

      {/* Part B */}
      <Card
        title="Part B: Supporting drawings and reports"
        subtitle="One field. You can upload several files at once and add more later."
      >
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="min-w-0 space-y-3">
            <div>
              <Label className="font-medium">
                Supporting drawings and reports <span className="text-red-600">*</span>
              </Label>
              <p className="text-xs text-muted-foreground">
                {formatList(rule("supporting").extensions.filter((e) => e !== "jpeg"))}. Up to{" "}
                {formatBytes(rule("supporting").max_bytes)} per file, 500 MB in total. At least one file.
              </p>
            </div>
            <DropArea
              accept={rule("supporting").extensions.map((e) => `.${e}`).join(",")}
              multiple
              disabled={disabled}
              busy={!!uploading.supporting}
              label="Choose files"
              onFiles={(files) => upload(rule("supporting"), files)}
            />
            {supporting.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">File</th>
                      <th className="py-2 pr-3 font-medium">Size</th>
                      <th className="py-2 pr-3 font-medium">Uploaded</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {supporting.map((d) => (
                      <tr key={d.url} className="border-b last:border-0">
                        <td className="py-2 pr-3 break-all">{d.file_name}</td>
                        <td className="py-2 pr-3 whitespace-nowrap">{formatBytes(d.size_bytes)}</td>
                        <td className="py-2 pr-3 whitespace-nowrap">{formatDate(d.uploaded_at)}</td>
                        <td className="py-2 whitespace-nowrap text-right text-xs">
                          <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline">
                            View
                          </a>{" "}
                          ·{" "}
                          <button type="button" className="text-red-700 underline" disabled={disabled} onClick={() => remove(d)}>
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted-foreground">
                  {supporting.length} file{supporting.length === 1 ? "" : "s"}, {formatBytes(supportingTotal)} of 500 MB
                </p>
              </div>
            )}
          </div>
          <aside className="rounded-md border bg-gray-50 p-4 text-xs leading-relaxed">
            <p>
              <strong>Supporting drawings and reports.</strong> These are the documents we expect you to upload to
              support your proposal:
            </p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-4">
              {pkg.requirements.supporting_expected.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ol>
            <p className="mt-2">
              Please name each file clearly, for example &quot;Detailed site layout plan.pdf&quot;. All drawings must
              carry the seal of the relevant registered professional.
            </p>
          </aside>
        </div>
      </Card>

      {/* Part C */}
      <Card
        title="Part C: Registry Scheme Pack"
        subtitle="Three files are required: the approved layout plan (sealed PDF and DWG or DXF) and the digital map. OYNTCDA loads every plot into the land registry when the PDA is signed."
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <Label htmlFor="crs" className="font-medium">Coordinate system of your files</Label>
          <Select value={pkg.scheme_crs} onValueChange={setCrs} disabled={disabled}>
            <SelectTrigger id="crs" className="w-[280px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pkg.requirements.crs_options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label} ({o.value})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          {[
            {
              n: 1,
              title: "Approved layout plan, every plot numbered",
              hint: "PDF (sealed) and DWG or DXF. Up to 100 MB",
              templates: [
                { href: `${TEMPLATE_BASE}layout-plan-rules.pdf`, label: "Layout rules" },
                { href: `${TEMPLATE_BASE}sample-approved-layout.pdf`, label: "Sample layout plan (PDF)" },
                { href: `${TEMPLATE_BASE}sample-approved-layout.dxf`, label: "Sample layout plan (DXF)" },
              ],
              kinds: ["layout_plan_pdf", "layout_plan_cad"] as DocumentKind[],
            },
            {
              n: 2,
              title: "Digital map file",
              hint:
                "Shapefile (ZIP) or GeoJSON with the precinct boundary. Every plot needs plot_number and land_use " +
                "(block_number and area_sqm if you have them). The plot schedule and coordinates are taken from this file.",
              templates: [
                { href: `${TEMPLATE_BASE}sample-digital-map.geojson`, label: "Sample digital map (GeoJSON)" },
              ],
              kinds: ["digital_map"] as DocumentKind[],
            },
          ].map((item) => (
            <div key={item.n} className="grid gap-3 rounded-md border p-4 md:grid-cols-[1fr_minmax(0,320px)]">
              <div className="text-sm">
                <p className="font-medium">
                  {item.n}. {item.title} <span className="text-red-600">*</span>
                </p>
                <p className="text-xs text-muted-foreground">{item.hint}</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {item.templates.map((t) => (
                    <a key={t.href} href={t.href} download className="text-xs underline">
                      {t.label}
                    </a>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                {item.kinds.map((kind) => (
                  <div key={kind}>
                    {item.kinds.length > 1 && (
                      <p className="mb-1 text-xs text-muted-foreground">
                        {kind === "layout_plan_pdf" ? "Sealed PDF" : "DWG or DXF"}
                      </p>
                    )}
                    <SingleSlot
                      rule={rule(kind)}
                      doc={docOf(kind)}
                      busy={!!uploading[kind]}
                      disabled={disabled}
                      onFile={(f) => upload(rule(kind), [f])}
                      onRemove={() => remove(docOf(kind)!)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-4 rounded-md border bg-gray-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Map preview and checks</h3>
              <p className="text-xs text-muted-foreground">
                Your digital map is shown on the map exactly as OYNTCDA will load it into the Land Registry. We check
                each plot&apos;s shape, overlaps, land use, the precinct boundary and its location. Fix anything marked
                in red before you submit.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasAnyScheme || checking || anyUploading || disabled}
              onClick={() => runCheck(pkg.proposal_id)}
            >
              {checking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              {report ? "Check again" : "Check scheme pack"}
            </Button>
          </div>
          {checking && !report && <p className="text-sm text-muted-foreground">Checking your files…</p>}
          {!docOf("digital_map") && (
            <p className="text-sm text-muted-foreground">
              Upload the digital map file (item 2) to see your scheme on the map. You can do this before the other files.
            </p>
          )}
          {report && suggestedCrs && !disabled && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <span>
                Your files look like <strong>{crsLabel(suggestedCrs)}</strong>, but the pack is set to{" "}
                <strong>{crsLabel(pkg.scheme_crs)}</strong>.
              </span>
              <Button size="sm" variant="outline" disabled={checking} onClick={() => setCrs(suggestedCrs)}>
                Switch to {crsLabel(suggestedCrs)}
              </Button>
            </div>
          )}
          {report && (
            <>
              <SchemeReportSummary report={report} isCurrent={pkg.scheme_pack.is_current} />
              {pkg.scheme_pack.is_current && (
                <SchemeTableDownloads proposalId={pkg.proposal_id} tables={pkg.scheme_pack.tables} />
              )}
              {report.preview?.features?.length ? <SchemeMapPreview report={report} /> : null}
            </>
          )}
        </div>
      </Card>

      {/* Part D */}
      <Card title="Part D: Declaration">
        <label className="flex items-start gap-3 text-sm">
          <Checkbox
            checked={!!pkg.declaration_accepted_at}
            disabled={disabled}
            onCheckedChange={(v) => setDeclaration(v === true)}
            className="mt-0.5"
          />
          <span>
            {pkg.declaration_text} <span className="text-red-600">*</span>
          </span>
        </label>
      </Card>

      {/* Missing items + submit */}
      {pkg.missing.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">
            {pkg.missing.length} thing{pkg.missing.length === 1 ? " is" : "s are"} missing before you can submit:
          </p>
          <ul className="mt-1 list-disc pl-5">
            {pkg.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pb-8">
        <p className="text-xs text-muted-foreground">Your files are saved as you upload them. You can come back later.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push(`/eoi/${eoiId}`)}>
            Back
          </Button>
          <Button
            className="bg-[#C13C3D] text-white hover:bg-[#A02F30]"
            disabled={pkg.missing.length > 0 || anyUploading || checking || submitting}
            onClick={() => setConfirmOpen(true)}
          >
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit proposal
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={(v) => !submitting && setConfirmOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your proposal?</AlertDialogTitle>
            <AlertDialogDescription>
              You will not be able to change your files after submitting. OYNTCDA will review your proposal and
              Registry Scheme Pack, and the status will change to Proposal Under Review.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={(e) => {
                e.preventDefault()
                void submit()
              }}
            >
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Submit proposal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}


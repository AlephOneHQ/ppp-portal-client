"use client"

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, ChevronRight, Download, FileText, History, Loader2, Plus, Send, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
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
import { contractsAPI } from "@/lib/api/contracts"
import { pdaAPI, saveBlob, type PdaComponent, type PdaField, type PdaPreparation } from "@/lib/api/pda"
import { getCurrentUser } from "@/lib/user"
import { formatNumberWithCommas, parseCommaFormattedNumber } from "@/lib/utils/formatting"

const formatWhen = (v?: string | null) =>
  v ? new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""

const pretty = (v: string) => v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())

const NUMERIC_KINDS = ["money", "number", "percent"]

/** Keep digits and the first decimal point only. */
const cleanNumber = (v: string) => {
  const raw = parseCommaFormattedNumber(v)
  const dot = raw.indexOf(".")
  return dot === -1 ? raw : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, "")
}

/**
 * Number input shown with thousands separators (25,000,000). The value passed
 * to onChange/onCommit has no commas. The caret stays after the same digit.
 */
function CommaNumberInput({
  id,
  value,
  className,
  placeholder,
  disabled,
  onChange,
  onCommit,
}: {
  id: string
  value: string
  className: string
  placeholder: string
  disabled: boolean
  onChange: (v: string) => void
  onCommit: (v: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const caretDigits = useRef<number | null>(null)
  const display = formatNumberWithCommas(cleanNumber(value))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || caretDigits.current == null) return
    // Put the caret after the same number of digits/decimal points as before formatting.
    let seen = 0
    let pos = 0
    while (pos < display.length && seen < caretDigits.current) {
      if (display[pos] !== ",") seen++
      pos++
    }
    el.setSelectionRange(pos, pos)
    caretDigits.current = null
  }, [display])

  return (
    <Input
      ref={ref}
      id={id}
      className={className}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={display}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => {
        const caret = e.target.selectionStart ?? e.target.value.length
        caretDigits.current = e.target.value.slice(0, caret).replace(/[^\d.]/g, "").length
        onChange(cleanNumber(e.target.value))
      }}
      onBlur={(e) => onCommit(cleanNumber(e.target.value))}
    />
  )
}

function FieldInput({
  field,
  value,
  error,
  disabled,
  onChange,
  onCommit,
}: {
  field: PdaField
  value: string
  error?: string
  disabled: boolean
  onChange: (v: string) => void
  onCommit: (v: string) => void
}) {
  const id = `pda-${field.key}`
  const common = "w-full " + (error ? "border-red-400" : "")
  let input: React.ReactNode
  if (field.kind === "choice") {
    input = (
      <select
        id={id}
        className={`h-9 rounded-md border bg-white px-2 text-sm ${common}`}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value)
          onCommit(e.target.value)
        }}
      >
        <option value="">Choose…</option>
        {field.choices.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    )
  } else if (field.kind === "textarea") {
    input = (
      <Textarea
        id={id}
        className={common}
        rows={2}
        value={value}
        placeholder={field.placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onCommit(e.target.value)}
      />
    )
  } else if (NUMERIC_KINDS.includes(field.kind)) {
    input = (
      <CommaNumberInput
        id={id}
        className={common}
        value={value}
        placeholder={field.placeholder || (field.kind === "money" ? "Enter amount" : "")}
        disabled={disabled}
        onChange={onChange}
        onCommit={onCommit}
      />
    )
  } else {
    input = (
      <Input
        id={id}
        className={common}
        type={field.kind === "date" ? "date" : "text"}
        value={value}
        placeholder={field.placeholder || (field.kind === "money" ? "Enter amount" : "")}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onCommit(e.target.value)}
      />
    )
  }
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
        {field.label}
        {field.required && <span className="text-red-600">*</span>}
        {field.prefilled && (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${field.edited ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800"}`}
            title={field.edited ? "Prefilled, then edited (logged)" : "Filled in automatically. You can edit it; edits are logged."}
          >
            {field.edited ? "Prefilled · edited" : "Prefilled"}
          </span>
        )}
      </Label>
      {input}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

export default function PreparePdaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: proposalId } = use(params)
  const router = useRouter()
  const [data, setData] = useState<PdaPreparation | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [milestones, setMilestones] = useState<{ description: string; due_date: string }[]>([])
  const [components, setComponents] = useState<PdaComponent[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [sending, setSending] = useState(false)
  const [confirmSend, setConfirmSend] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [showLog, setShowLog] = useState(false)
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  const apply = useCallback((d: PdaPreparation) => {
    setData(d)
    setValues(Object.fromEntries(d.fields.map((f) => [f.key, f.value ?? ""])))
    setMilestones(d.extra_milestones)
    setComponents(d.components || [])
  }, [])

  useEffect(() => {
    // Partners never see the draft PDA (the API also refuses them).
    if (getCurrentUser()?.role === "partner") {
      router.replace(`/proposals/${proposalId}`)
      return
    }
    ;(async () => {
      const res = await pdaAPI.get(proposalId)
      if (res.success && res.data) apply(res.data)
      else {
        toast.error(res.message || "Could not open the PDA form")
        router.replace(`/proposals/${proposalId}`)
      }
      setLoading(false)
    })()
  }, [proposalId, router, apply])

  const loadPreview = useCallback(async () => {
    try {
      const file = await pdaAPI.draftFile(proposalId, "pdf")
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(file)
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the preview")
    }
  }, [proposalId])

  useEffect(() => {
    if (data?.generated) void loadPreview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.generated?.at])

  const persist = (payload: {
    values?: Record<string, string>
    extra_milestones?: { description: string; due_date: string }[]
    components?: PdaComponent[]
  }) => {
    const job = queue.current.then(async () => {
      setSaving(true)
      const res = await pdaAPI.save(proposalId, payload)
      setSaving(false)
      if (res.success && res.data) {
        setData(res.data)
      } else {
        toast.error(res.message || "Could not save")
      }
    })
    queue.current = job.catch(() => undefined)
    return job
  }

  const commitField = (key: string, value: string) => {
    const field = data?.fields.find((f) => f.key === key)
    if (!field) return
    const same = NUMERIC_KINDS.includes(field.kind)
      ? cleanNumber(field.value ?? "") === cleanNumber(value)
      : (field.value ?? "") === value
    if (same) return
    void persist({ values: { [key]: value } })
  }

  const commitComponents = (next: PdaComponent[]) => {
    setComponents(next)
    void persist({ components: next })
  }
  const updateComponent = (i: number, patch: Partial<PdaComponent>) =>
    setComponents((s) => s.map((c, j) => (j === i ? { ...c, ...patch } : c)))

  const commitMilestones = (next: { description: string; due_date: string }[]) => {
    setMilestones(next)
    void persist({ extra_milestones: next })
  }

  const generate = async () => {
    setGenerating(true)
    setProblems([])
    await queue.current
    const res = await pdaAPI.generate(proposalId)
    setGenerating(false)
    if (res.success && res.data) {
      apply(res.data)
      toast.success("Contract generated")
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else {
      setProblems(res.problems || [res.message || "Generation failed"])
      toast.error("The contract could not be generated")
    }
  }

  const send = async () => {
    if (!data?.contract) return
    setSending(true)
    try {
      await contractsAPI.send(data.contract.id)
      toast.success("PDA sent to the developer for signing")
      router.push(`/contracts/${data.contract.id}/sign`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send the contract")
    } finally {
      setSending(false)
      setConfirmSend(false)
    }
  }

  const download = async (fmt: "pdf" | "docx") => {
    try {
      const file = await pdaAPI.draftFile(proposalId, fmt)
      saveBlob(file, `PDA_${data?.contract?.reference_number || data?.proposal_reference}.${fmt}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed")
    }
  }

  if (loading || !data) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
      </div>
    )
  }

  const errors = Object.fromEntries(data.invalid.map((i) => [i.key, i.message]))
  const missingCount = data.missing.length + data.invalid.length
  const sent = !!data.contract && data.contract.status !== "draft"
  const disabled = !data.editable || generating

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-28 md:p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/proposals" className="hover:text-foreground">Proposals</Link>
        <ChevronRight className="h-4 w-4" />
        <Link href={`/proposals/${proposalId}`} className="hover:text-foreground">{data.project.title}</Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{data.developer}</span>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">Contract</span>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Prepare PDA contract</h1>
          <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">Proposal Approved</Badge>
          {data.contract && (
            <Badge variant="outline">
              Contract {data.contract.reference_number || "draft"} · {pretty(data.contract.status)}
            </Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Project Development Agreement, {data.project.title}. Template version {data.template_version}.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          <span className="text-red-600">*</span> Required ·{" "}
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Prefilled</span>{" "}
          Filled in automatically. You can edit it, and edits are logged.
        </p>
      </div>

      {/* Generated state */}
      {data.generated && (
        <section className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-green-800">
                <CheckCircle2 className="h-5 w-5" /> Contract generated
              </h2>
              <p className="text-sm text-green-900">
                {formatWhen(data.generated.at)}
                {data.generated.by ? ` by ${data.generated.by}` : ""} · SHA-256 {data.generated.sha256?.slice(0, 16)}…
              </p>
              {data.generated.stale && !sent && (
                <p className="mt-1 text-sm font-medium text-amber-700">
                  Fields have changed since it was generated. Generate it again before sending.
                </p>
              )}
              {sent && (
                <p className="mt-1 text-sm text-green-900">
                  Sent for signing. The developer signs first, then OYNTCDA. The form is now locked.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => download("docx")}>
                <FileText className="mr-2 h-4 w-4" /> Word (.docx)
              </Button>
              <Button variant="outline" size="sm" onClick={() => download("pdf")}>
                <Download className="mr-2 h-4 w-4" /> Locked PDF
              </Button>
              {!sent && data.contract ? (
                <Button
                  size="sm"
                  className="bg-[#C13C3D] text-white hover:bg-[#A02F30]"
                  disabled={data.generated.stale || sending}
                  onClick={() => setConfirmSend(true)}
                >
                  <Send className="mr-2 h-4 w-4" /> Send for signing
                </Button>
              ) : data.contract ? (
                <Button size="sm" variant="outline" onClick={() => router.push(`/contracts/${data.contract!.id}/sign`)}>
                  Open signing
                </Button>
              ) : null}
            </div>
          </div>
          {previewUrl && (
            <iframe title="PDA preview" src={previewUrl} className="h-[70vh] w-full rounded-md border bg-white" />
          )}
        </section>
      )}

      {/* Form, grouped by contract section */}
      {data.sections.map((section) => {
        const fields = data.fields.filter((f) => f.section === section.key)
        return (
          <section key={section.key} className="rounded-lg border bg-white p-5">
            <h2 className="font-semibold">{section.title}</h2>
            <p className="mb-4 text-xs text-muted-foreground">{section.subtitle}</p>
            <div className={`grid gap-4 ${["schedule_4", "schedule_5", "schedule_6", "schedule_1_site"].includes(section.key) ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>
              {fields.map((f) => (
                <FieldInput
                  key={f.key}
                  field={f}
                  value={values[f.key] ?? ""}
                  error={errors[f.key]}
                  disabled={disabled}
                  onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))}
                  onCommit={(v) => commitField(f.key, v)}
                />
              ))}
            </div>

            {section.key === "parties" && (
              <p className="mt-3 text-xs text-muted-foreground">
                Effective date: stamped automatically at the last signature.
              </p>
            )}

            {section.key === "schedule_1" && (
              <div className="mt-4 text-xs text-muted-foreground">
                <p>Land use areas and the approved layout come from the accepted Registry Scheme Pack.</p>
                {data.land_use_areas.length > 0 && (
                  <table className="mt-2 w-full max-w-md text-left text-xs text-foreground">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-1 font-medium">Land use</th>
                        <th className="py-1 font-medium">Plots</th>
                        <th className="py-1 font-medium">Area (m²)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.land_use_areas.map((r) => (
                        <tr key={r.land_use} className="border-b last:border-0">
                          <td className="py-1">{pretty(r.land_use)}</td>
                          <td className="py-1">{r.plots}</td>
                          <td className="py-1">{r.area_sqm.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {section.key === "schedule_3" && (
              <div className="space-y-3">
                {components.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Add each approved development component with its land area, estimated investment, construction
                    period, expected completion date and phase.
                  </p>
                )}
                {components.map((comp, i) => {
                  const err = errors[`components.${i + 1}`]
                  const commit = () => commitComponents(components)
                  return (
                    <div key={i} className={`rounded-md border p-3 ${err ? "border-red-300 bg-red-50/40" : ""}`}>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Component <span className="text-red-600">*</span></Label>
                          <select
                            className="h-9 w-full rounded-md border bg-white px-2 text-sm"
                            value={comp.component}
                            disabled={disabled}
                            onChange={(e) => {
                              const next = components.map((c, j) => (j === i ? { ...c, component: e.target.value } : c))
                              commitComponents(next)
                            }}
                          >
                            <option value="">Choose…</option>
                            {data.component_choices.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Land area (ha) <span className="text-red-600">*</span></Label>
                          <CommaNumberInput
                            id={`comp-${i}-area`}
                            className="w-full"
                            value={comp.land_area_ha}
                            placeholder="e.g. 9.7"
                            disabled={disabled}
                            onChange={(v) => updateComponent(i, { land_area_ha: v })}
                            onCommit={commit}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Estimated investment (NGN) <span className="text-red-600">*</span></Label>
                          <CommaNumberInput
                            id={`comp-${i}-investment`}
                            className="w-full"
                            value={comp.estimated_investment}
                            placeholder="Enter amount"
                            disabled={disabled}
                            onChange={(v) => updateComponent(i, { estimated_investment: v })}
                            onCommit={commit}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Construction period <span className="text-red-600">*</span></Label>
                          <Input
                            value={comp.construction_period}
                            placeholder="e.g. 36 months"
                            disabled={disabled}
                            onChange={(e) => updateComponent(i, { construction_period: e.target.value })}
                            onBlur={commit}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Expected completion date <span className="text-red-600">*</span></Label>
                          <Input
                            type="date"
                            value={comp.expected_completion}
                            disabled={disabled}
                            onChange={(e) => {
                              const next = components.map((c, j) => (j === i ? { ...c, expected_completion: e.target.value } : c))
                              commitComponents(next)
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Development phase <span className="text-red-600">*</span></Label>
                          <div className="flex gap-2">
                            <Input
                              value={comp.phase}
                              placeholder="e.g. 1"
                              disabled={disabled}
                              onChange={(e) => updateComponent(i, { phase: e.target.value })}
                              onBlur={commit}
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={disabled}
                              onClick={() => commitComponents(components.filter((_, j) => j !== i))}
                              aria-label="Remove component"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
                    </div>
                  )
                })}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    setComponents((s) => [
                      ...s,
                      { component: "", land_area_ha: "", estimated_investment: "", construction_period: "", expected_completion: "", phase: "" },
                    ])
                  }
                >
                  <Plus className="mr-2 h-4 w-4" /> Add component
                </Button>
              </div>
            )}

            {section.key === "schedule_4" && (
              <div className="mt-5 space-y-2">
                <p className="text-xs font-medium">Additional milestones</p>
                {milestones.map((m, i) => (
                  <div key={i} className="flex flex-wrap items-start gap-2">
                    <Input
                      className={`min-w-[220px] flex-1 ${errors[`extra_milestones.${i + 1}`] ? "border-red-400" : ""}`}
                      placeholder="Milestone description"
                      value={m.description}
                      disabled={disabled}
                      onChange={(e) => setMilestones((s) => s.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                      onBlur={() => commitMilestones(milestones)}
                    />
                    <Input
                      type="date"
                      className="w-[170px]"
                      value={m.due_date}
                      disabled={disabled}
                      onChange={(e) => {
                        const next = milestones.map((x, j) => (j === i ? { ...x, due_date: e.target.value } : x))
                        commitMilestones(next)
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={disabled}
                      onClick={() => commitMilestones(milestones.filter((_, j) => j !== i))}
                      aria-label="Remove milestone"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => setMilestones((s) => [...s, { description: "", due_date: "" }])}
                >
                  <Plus className="mr-2 h-4 w-4" /> Add milestone
                </Button>
                <p className="text-xs text-muted-foreground">
                  All milestones are added to the contract&apos;s milestone tracker for monitoring.
                </p>
              </div>
            )}
          </section>
        )
      })}

      {/* Activity log */}
      <section className="rounded-lg border bg-white p-5">
        <button type="button" className="flex items-center gap-2 text-sm font-semibold" onClick={() => setShowLog(!showLog)}>
          <History className="h-4 w-4" /> Edit log ({data.edit_log.length})
        </button>
        {showLog && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-1.5 pr-3 font-medium">When</th>
                  <th className="py-1.5 pr-3 font-medium">By</th>
                  <th className="py-1.5 font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {data.edit_log.map((e, i) => (
                  <tr key={i} className="border-b last:border-0 align-top">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{formatWhen(e.at)}</td>
                    <td className="py-1.5 pr-3">{e.by}</td>
                    <td className="py-1.5">
                      {e.event === "edited" ? (
                        <>
                          <strong>{e.label}</strong>
                          {e.prefilled && " (prefilled)"}: “{e.from || "—"}” → “{e.to || "—"}”
                        </>
                      ) : (
                        e.message
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {problems.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">The contract was not generated:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Sticky footer */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 backdrop-blur md:left-[var(--sidebar-width,0px)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-xs">
            {sent ? (
              <span className="text-muted-foreground">Sent for signing — the form is locked.</span>
            ) : missingCount > 0 ? (
              <>
                <p className="font-semibold text-red-700">
                  {data.missing.length > 0 && `${data.missing.length} required field${data.missing.length === 1 ? "" : "s"} still empty`}
                  {data.missing.length > 0 && data.invalid.length > 0 && " · "}
                  {data.invalid.length > 0 && `${data.invalid.length} to fix`}
                </p>
                <p className="text-muted-foreground">Generate Contract becomes available when every required field is complete and valid.</p>
              </>
            ) : (
              <span className="font-medium text-green-700">All required fields are complete.</span>
            )}
            {saving && <span className="ml-2 text-muted-foreground">Saving…</span>}
          </div>
          {!sent && (
            <Button
              className="bg-[#C13C3D] text-white hover:bg-[#A02F30]"
              disabled={!data.can_generate || generating || saving}
              onClick={generate}
            >
              {generating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {data.generated ? "Generate again" : "Generate Contract"}
            </Button>
          )}
        </div>
      </div>

      <AlertDialog open={confirmSend} onOpenChange={(v) => !sending && setConfirmSend(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send the PDA for signing?</AlertDialogTitle>
            <AlertDialogDescription>
              {data.developer} will be asked to sign first, then OYNTCDA. After sending, the PDA can no longer be
              edited or regenerated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={sending}
              onClick={(e) => {
                e.preventDefault()
                void send()
              }}
            >
              {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send for signing
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

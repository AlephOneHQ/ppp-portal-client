import { AxiosError } from "axios"
import { api, type ApiResponse } from "../apiConfig"
import { extractErrorMessage } from "./errorUtils"

/** Project Development Agreement (PDA): Prepare PDA form, generation and downloads. */

export type PdaFieldKind = "text" | "textarea" | "date" | "money" | "number" | "percent" | "choice"

export interface PdaField {
  key: string
  label: string
  section: string
  kind: PdaFieldKind
  required: boolean
  choices: string[]
  placeholder: string
  value: string
  prefilled: boolean
  edited: boolean
}

export interface PdaComponent {
  component: string
  land_area_ha: string
  estimated_investment: string
  construction_period: string
  expected_completion: string
  phase: string
}

export interface PdaEdit {
  at: string
  by: string
  field: string | null
  label?: string
  from?: string
  to?: string
  prefilled?: boolean
  event: "created" | "edited" | "generated"
  message?: string
}

export interface PdaPreparation {
  id: string
  proposal_id: string
  proposal_reference: string
  project: { id: string; title: string }
  developer: string
  template_version: string
  sections: { key: string; title: string; subtitle: string }[]
  fields: PdaField[]
  extra_milestones: { description: string; due_date: string }[]
  /** Schedule 3: approved development components */
  components: PdaComponent[]
  component_choices: string[]
  land_use_areas: { land_use: string; plots: number; area_sqm: number }[]
  missing: { key: string; label: string; section: string }[]
  invalid: { key: string; label: string; message: string }[]
  can_generate: boolean
  editable: boolean
  edit_log: PdaEdit[]
  generated: { at: string; by: string | null; sha256: string | null; stale: boolean } | null
  contract: { id: string; status: string; reference_number: string | null } | null
}

type Result = ApiResponse<PdaPreparation> & { problems?: string[] }

async function call(fn: () => Promise<{ data: PdaPreparation }>): Promise<Result> {
  try {
    const res = await fn()
    return { success: true, data: res.data }
  } catch (error: unknown) {
    let problems: string[] | undefined
    if (error instanceof AxiosError) {
      const fields = error.response?.data?.extra?.fields as Record<string, string[]> | undefined
      if (fields) problems = Object.values(fields).flat()
    }
    return { success: false, message: extractErrorMessage(error, "Something went wrong"), problems }
  }
}

async function blob(url: string): Promise<Blob> {
  try {
    const res = await api.get(url, { responseType: "blob" })
    return res.data
  } catch (error: unknown) {
    throw new Error(extractErrorMessage(error, "Download failed"))
  }
}

export const pdaAPI = {
  /** Admin: open (or start) the Prepare PDA form for an accepted proposal. */
  get: (proposalId: string) => call(() => api.get(`/contracts/pda/proposals/${proposalId}/`)),

  save: (
    proposalId: string,
    data: {
      values?: Record<string, string>
      extra_milestones?: { description: string; due_date: string }[]
      components?: PdaComponent[]
    },
  ) => call(() => api.patch(`/contracts/pda/proposals/${proposalId}/`, data)),

  /** Fill the Word template, produce the DOCX and locked PDF, and create the draft contract. */
  generate: (proposalId: string) =>
    call(() => api.post(`/contracts/pda/proposals/${proposalId}/generate/`, null, { timeout: 180_000 })),

  /** Admin download before or after sending. */
  draftFile: (proposalId: string, fmt: "pdf" | "docx") =>
    blob(`/contracts/pda/proposals/${proposalId}/download/${fmt}/${fmt === "pdf" ? "?inline=1" : ""}`),

  /** Contract download (admin, or the developer once it has been sent). Includes the execution page once signed. */
  contractPdf: (contractId: string) => blob(`/contracts/${contractId}/pda/pdf/?inline=1`),
}

export function saveBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

import { AxiosError } from "axios"
import { api, type ApiResponse } from "../apiConfig"
import { extractErrorMessage } from "./errorUtils"

/** Four-part proposal page (Parts A–D) and Registry Scheme Pack. */

export type DocumentKind =
  | "proposal_document"
  | "supporting"
  | "layout_plan_pdf"
  | "layout_plan_cad"
  | "boundary_coordinates"
  | "plot_schedule"
  | "digital_map"

export interface PackageDocument {
  id?: string
  kind: DocumentKind
  url: string
  file_name: string
  size_bytes: number
  uploaded_at?: string
}

export interface DocumentRule {
  kind: DocumentKind
  part: "A" | "B" | "C"
  label: string
  extensions: string[]
  max_bytes: number
  required: boolean
  multiple: boolean
  template: string | null
}

/** Polygons in WGS 84: polygon -> rings -> [lon, lat] */
export type LonLatPolygons = number[][][][]

export interface MapFeatureIssue {
  level: "error" | "warning"
  message: string
}

export interface MapFeature {
  index: number
  key: string | null
  label: string
  is_boundary: boolean
  /** Road, drainage or utility corridor drawn without a plot number */
  is_shared?: boolean
  land_use: string | null
  raw_land_use: string | null
  area_sqm: number | null
  properties: Record<string, string>
  issues: MapFeatureIssue[]
  status: "ok" | "warning" | "error"
  polygons: LonLatPolygons
}

export interface SchemePackReport {
  ok: boolean
  errors: string[]
  warnings: string[]
  checked_at: string
  summary: {
    crs?: string
    crs_label?: string
    map_crs?: string
    /** Set when the coordinates clearly belong to a different coordinate system than the one selected */
    suggested_crs?: string
    plot_count?: number
    total_area_sqm?: number
    map_feature_count?: number
    map_plot_count?: number
    files_checked?: DocumentKind[]
    by_land_use?: { land_use: string; plots: number; area_sqm: number }[]
  }
  preview: {
    map_crs?: string | null
    location?: { lon: number; lat: number; in_oyo: boolean } | null
    /** [minLon, minLat, maxLon, maxLat] */
    bbox?: [number, number, number, number] | null
    features?: MapFeature[]
    coordinate_plots?: { key: string; label: string; polygons: LonLatPolygons }[]
  }
}

export interface ProposalPackage {
  proposal_id: string
  reference_id: string
  eoi_id: string
  project: { id: string; title: string }
  status: "draft" | "submitted" | "under_review" | "approved" | "rejected" | "withdrawn"
  editable: boolean
  submitted_at: string | null
  declaration_text: string
  declaration_accepted_at: string | null
  scheme_crs: string
  documents: PackageDocument[]
  scheme_pack: {
    report: SchemePackReport | null
    is_current: boolean
    checked_at: string | null
    accepted_at: string | null
    accepted_by: string | null
    /** Row counts of the plot schedule / coordinates tables built from the digital map */
    tables?: { plot_schedule?: number; plot_coordinates?: number }
  }
  missing: string[]
  requirements: {
    documents: DocumentRule[]
    supporting_total_max_bytes: number
    supporting_expected: string[]
    crs_options: { value: string; label: string }[]
    land_uses: string[]
    sample_proposal_url: string | null
    proposal_checklist_url: string | null
  }
}

export interface PackageError {
  message: string
  missing?: string[]
}

async function call(fn: () => Promise<{ data: ProposalPackage }>): Promise<ApiResponse<ProposalPackage> & { missing?: string[] }> {
  try {
    const res = await fn()
    return { success: true, data: res.data }
  } catch (error: unknown) {
    const missing =
      error instanceof AxiosError ? (error.response?.data?.extra?.fields?.missing as string[] | undefined) : undefined
    return { success: false, message: extractErrorMessage(error, "Something went wrong"), missing }
  }
}

export const proposalPackageAPI = {
  /** Developer: open (or start) the proposal for an EOI. */
  forEOI: (eoiId: string) => call(() => api.get(`/projects/eois/${eoiId}/proposal-package/`)),

  /** Developer or admin: read a proposal package. */
  get: (proposalId: string) => call(() => api.get(`/projects/proposals/${proposalId}/package/`)),

  /** Developer: save progress. `documents` replaces the whole file list. */
  save: (
    proposalId: string,
    data: { documents?: PackageDocument[]; declaration_accepted?: boolean; scheme_crs?: string },
  ) =>
    call(() =>
      api.patch(`/projects/proposals/${proposalId}/package/`, {
        ...data,
        documents: data.documents?.map(({ kind, url, file_name, size_bytes }) => ({ kind, url, file_name, size_bytes })),
      }),
    ),

  /** Download and validate the Registry Scheme Pack (can take a little while for large files). */
  checkSchemePack: (proposalId: string) =>
    call(() => api.post(`/projects/proposals/${proposalId}/package/check/`, null, { timeout: 180_000 })),

  submit: (proposalId: string) =>
    call(() => api.post(`/projects/proposals/${proposalId}/package/submit/`, null, { timeout: 180_000 })),

  /** Admin: accept the Registry Scheme Pack (required before approving the proposal). */
  acceptSchemePack: (proposalId: string) =>
    call(() => api.post(`/projects/proposals/${proposalId}/package/accept-scheme/`)),

  /** Plot schedule or boundary coordinates (CSV), generated from the digital map. */
  downloadTable: async (proposalId: string, table: SchemeTable): Promise<{ blob: Blob; fileName: string }> => {
    const res = await api.get(`/projects/proposals/${proposalId}/package/tables/${table}.csv`, {
      responseType: "blob",
    })
    const disposition = String(res.headers["content-disposition"] || "")
    const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] || `${table}.csv`
    return { blob: res.data as Blob, fileName }
  },
}

export type SchemeTable = "plot-schedule" | "plot-coordinates"

export const formatBytes = (bytes: number) => {
  if (!bytes) return "0 MB"
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export const fileExtension = (name: string) => {
  const lower = name.toLowerCase()
  if (lower.endsWith(".geojson")) return "geojson"
  return lower.includes(".") ? lower.split(".").pop() || "" : ""
}

/** Developer-facing label for a proposal status. */
export const proposalStatusLabel = (status: string) =>
  ({
    draft: "Draft",
    submitted: "Proposal Under Review",
    under_review: "Proposal Under Review",
    approved: "Accepted",
    rejected: "Rejected",
    withdrawn: "Withdrawn",
  })[status] || status.replace(/_/g, " ")

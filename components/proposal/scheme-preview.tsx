"use client"

import "leaflet/dist/leaflet.css"
import { useEffect, useMemo, useRef, useState } from "react"
import type * as Leaflet from "leaflet"
import { AlertTriangle, CheckCircle2, Layers, Maximize2, Search, Tag, XCircle } from "lucide-react"

import type { MapFeature, SchemePackReport } from "@/lib/api/proposal-package"

const TILE_STREETS = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
const TILE_SATELLITE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"

const STATUS_STYLE = {
  ok: { color: "#15803d", fillColor: "#22c55e" },
  warning: { color: "#b45309", fillColor: "#f59e0b" },
  error: { color: "#b91c1c", fillColor: "#ef4444" },
} as const

const pretty = (v: string) => v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())

/** Leaflet wants [lat, lon]; the API sends [lon, lat]. */
const toLatLngs = (polygons: number[][][][]) =>
  polygons.map((rings) => rings.map((ring) => ring.map(([lon, lat]) => [lat, lon] as [number, number])))

type Filter = "all" | "issues"

/**
 * Digital map preview on a real basemap, like the GIS upload preview in the
 * Land Registry: plots coloured by check status, the precinct boundary, the
 * plots from the coordinates file as an outline, and a feature list with the
 * problems found in each feature.
 */
export function SchemeMapPreview({ report }: { report: SchemePackReport }) {
  const features = useMemo(() => report.preview?.features || [], [report])
  const coordinatePlots = useMemo(() => report.preview?.coordinate_plots || [], [report])
  const location = report.preview?.location

  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Leaflet.Map | null>(null)
  const LRef = useRef<typeof Leaflet | null>(null)
  const tileRef = useRef<Leaflet.TileLayer | null>(null)
  const featureLayers = useRef<Map<number, Leaflet.Polygon>>(new Map())
  const coordsLayer = useRef<Leaflet.LayerGroup | null>(null)

  const [ready, setReady] = useState(false)
  const [basemap, setBasemap] = useState<"streets" | "satellite">("satellite")
  // Plot numbers clutter the full view of a large estate; start with them off and let people turn them on.
  const [labels, setLabels] = useState(features.length <= 60)
  const [showCoords, setShowCoords] = useState(true)
  const [selected, setSelected] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>("all")
  const [search, setSearch] = useState("")

  const issueCount = features.filter((f) => f.status !== "ok").length

  // Create the map once (Leaflet needs `window`, so it is imported here).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const L = (await import("leaflet")).default
      if (cancelled || !container.current || mapRef.current) return
      LRef.current = L
      const map = L.map(container.current, { preferCanvas: true, zoomControl: true, attributionControl: true })
      map.setView([7.85, 3.93], 12)
      mapRef.current = map
      setReady(true)
    })()
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  // Basemap
  useEffect(() => {
    const L = LRef.current
    const map = mapRef.current
    if (!ready || !L || !map) return
    tileRef.current?.remove()
    tileRef.current = L.tileLayer(basemap === "streets" ? TILE_STREETS : TILE_SATELLITE, {
      maxZoom: 21,
      maxNativeZoom: 19,
      attribution: basemap === "streets" ? "© OpenStreetMap contributors" : "Imagery © Esri",
    }).addTo(map)
    tileRef.current.bringToBack()
  }, [ready, basemap])

  // Features
  useEffect(() => {
    const L = LRef.current
    const map = mapRef.current
    if (!ready || !L || !map) return
    featureLayers.current.forEach((layer) => layer.remove())
    featureLayers.current.clear()

    const ordered = [...features].sort((a, b) => Number(b.is_boundary) - Number(a.is_boundary))
    for (const f of ordered) {
      if (!f.polygons.length) continue
      const style: Leaflet.PathOptions = f.is_boundary
        ? { color: basemap === "satellite" ? "#fde047" : "#1f2937", weight: 3, dashArray: "8 6", fill: false }
        : f.is_shared
          ? {
              // Roads keep their road style; an encroached road only gets a red outline.
              color: f.status === "ok" ? (f.land_use === "drainage" ? "#1d4ed8" : "#6b7280") : STATUS_STYLE[f.status].color,
              weight: f.status === "ok" ? 1 : 2,
              fillColor: f.land_use === "drainage" ? "#60a5fa" : "#e5e7eb",
              fillOpacity: f.land_use === "drainage" ? 0.7 : 0.55,
            }
          : { ...STATUS_STYLE[f.status], weight: 1.5, fillOpacity: 0.4 }
      const layer = L.polygon(toLatLngs(f.polygons), style)
      layer.on("click", () => setSelected(f.index))
      if (labels && !f.is_boundary && f.key) {
        layer.bindTooltip(f.key.split("/").pop() || "", {
          permanent: true,
          direction: "center",
          className: "scheme-plot-label",
        })
      }
      layer.addTo(map)
      featureLayers.current.set(f.index, layer)
    }
  }, [ready, features, labels, basemap])

  // Coordinates-file outline
  useEffect(() => {
    const L = LRef.current
    const map = mapRef.current
    if (!ready || !L || !map) return
    coordsLayer.current?.remove()
    coordsLayer.current = null
    if (!showCoords || !coordinatePlots.length) return
    const group = L.layerGroup()
    for (const p of coordinatePlots) {
      L.polygon(toLatLngs(p.polygons), { color: "#2563eb", weight: 1.5, dashArray: "4 3", fill: false, interactive: false }).addTo(group)
    }
    group.addTo(map)
    coordsLayer.current = group
  }, [ready, coordinatePlots, showCoords])

  const fitAll = () => {
    const map = mapRef.current
    const bbox = report.preview?.bbox
    if (map && bbox) map.fitBounds([[bbox[1], bbox[0]], [bbox[3], bbox[2]]], { padding: [24, 24], maxZoom: 19 })
  }

  // Fit to the scheme whenever a new report arrives.
  useEffect(() => {
    if (ready) fitAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, report])

  // Highlight and zoom to the selected feature.
  useEffect(() => {
    featureLayers.current.forEach((layer, index) => {
      const f = features.find((x) => x.index === index)
      if (!f || f.is_boundary || f.is_shared) return
      layer.setStyle(index === selected ? { weight: 4, fillOpacity: 0.65 } : { weight: 1.5, fillOpacity: 0.4 })
    })
    const layer = selected != null ? featureLayers.current.get(selected) : undefined
    if (layer && mapRef.current) mapRef.current.fitBounds(layer.getBounds(), { padding: [60, 60], maxZoom: 20 })
  }, [selected, features])

  const visible = features.filter((f) => {
    if (filter === "issues" && f.status === "ok") return false
    const q = search.trim().toLowerCase()
    return !q || f.label.toLowerCase().includes(q) || (f.land_use || f.raw_land_use || "").toLowerCase().includes(q)
  })
  const current = features.find((f) => f.index === selected) || null

  return (
    <div className="space-y-3">
      <style>{`.scheme-plot-label{background:rgba(255,255,255,.85);border:0;box-shadow:none;padding:0 3px;font-size:10px;font-weight:700;color:#111827}.scheme-plot-label:before{display:none}`}</style>

      {location && (
        <div
          className={`flex items-start gap-2 rounded-md border p-3 text-sm ${
            location.in_oyo ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          {location.in_oyo ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>
            <strong>{location.in_oyo ? "Your map lands in Oyo State." : "Your map does not land in Oyo State."}</strong>{" "}
            Check on the satellite view that the plots sit on your allocated land and line up with the roads around it.
            {report.preview?.map_crs ? ` Read as ${report.preview.map_crs}.` : ""}
          </span>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
        {/* isolate: keeps Leaflet's internal z-indexes (400-1000) inside the map so dialogs and menus open above it */}
        <div className="relative isolate z-0 overflow-hidden rounded-md border">
          <div ref={container} className="h-[460px] w-full bg-gray-100" />
          <div className="absolute left-1/2 top-3 z-[500] flex -translate-x-1/2 gap-1 rounded-lg border bg-white/95 p-1 text-xs shadow-sm">
            <button
              type="button"
              onClick={() => setBasemap(basemap === "streets" ? "satellite" : "streets")}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold hover:bg-gray-100"
            >
              <Layers className="h-3.5 w-3.5" /> {basemap === "streets" ? "Satellite" : "Streets"}
            </button>
            <button
              type="button"
              onClick={() => setLabels(!labels)}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold hover:bg-gray-100 ${labels ? "text-[#C13C3D]" : ""}`}
            >
              <Tag className="h-3.5 w-3.5" /> Labels
            </button>
            {coordinatePlots.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCoords(!showCoords)}
                className={`rounded px-2 py-1 font-semibold hover:bg-gray-100 ${showCoords ? "text-blue-700" : ""}`}
              >
                Coordinates file
              </button>
            )}
            <button type="button" onClick={fitAll} className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold hover:bg-gray-100">
              <Maximize2 className="h-3.5 w-3.5" /> Fit
            </button>
          </div>
          <div className="absolute bottom-3 left-3 z-[500] flex flex-wrap gap-3 rounded-md border bg-white/95 px-2 py-1.5 text-[11px] font-semibold text-gray-700 shadow-sm">
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border-2 border-green-700 bg-green-500/50" />Plot OK</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border-2 border-amber-700 bg-amber-500/50" />Check</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border-2 border-red-700 bg-red-500/50" />Error</span>
            {features.some((f) => f.is_shared) && (
              <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border border-gray-500 bg-gray-200" />Road / drain</span>
            )}
            <span className="inline-flex items-center gap-1"><i className={`h-0 w-4 border-t-2 border-dashed ${basemap === "satellite" ? "border-yellow-400" : "border-gray-800"}`} />Precinct boundary</span>
            {coordinatePlots.length > 0 && (
              <span className="inline-flex items-center gap-1"><i className="h-0 w-4 border-t-2 border-dashed border-blue-600" />Coordinates file</span>
            )}
          </div>
        </div>

        <div className="flex max-h-[460px] flex-col overflow-hidden rounded-md border bg-white text-sm">
          <div className="grid grid-cols-2 gap-1 border-b p-2">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-md border px-2 py-1.5 text-left ${filter === "all" ? "border-[#C13C3D] bg-[#FBEFEF]" : ""}`}
            >
              <strong className="block">{features.length}</strong>
              <span className="text-xs text-muted-foreground">All features</span>
            </button>
            <button
              type="button"
              onClick={() => setFilter("issues")}
              className={`rounded-md border px-2 py-1.5 text-left ${filter === "issues" ? "border-[#C13C3D] bg-[#FBEFEF]" : ""} ${issueCount ? "text-amber-700" : ""}`}
            >
              <strong className="block">{issueCount}</strong>
              <span className="text-xs text-muted-foreground">Need review</span>
            </button>
          </div>
          <label className="flex items-center gap-2 border-b px-3 py-2">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find plot, block or land use"
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {visible.map((f) => (
              <FeatureRow key={f.index} f={f} active={selected === f.index} onSelect={() => setSelected(f.index)} />
            ))}
            {visible.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">No matching features</p>}
          </div>
        </div>
      </div>

      {current && (
        <div className="rounded-md border bg-white p-4 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-semibold">
              {current.label} <span className="font-normal text-muted-foreground">· feature {current.index}</span>
            </h4>
            <span className="text-xs text-muted-foreground">
              {current.is_boundary ? "Precinct boundary" : current.land_use ? pretty(current.land_use) : current.raw_land_use || "No land use"}
              {current.area_sqm != null ? ` · ${current.area_sqm.toLocaleString()} m² measured` : ""}
            </span>
          </div>
          {current.issues.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {current.issues.map((i, n) => (
                <li key={n} className={`flex gap-1.5 ${i.level === "error" ? "text-red-700" : "text-amber-700"}`}>
                  {i.level === "error" ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  {i.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-green-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> No problems found.
            </p>
          )}
          {Object.keys(current.properties).length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">Attributes in your file</summary>
              <table className="mt-2 w-full text-xs">
                <tbody>
                  {Object.entries(current.properties).map(([k, v]) => (
                    <tr key={k} className="border-b last:border-0">
                      <td className="py-1 pr-3 font-mono text-muted-foreground">{k}</td>
                      <td className="py-1 break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
      )}
    </div>
  )
}

function FeatureRow({ f, active, onSelect }: { f: MapFeature; active: boolean; onSelect: () => void }) {
  const icon =
    f.status === "error" ? (
      <XCircle className="h-3.5 w-3.5 text-red-600" />
    ) : f.status === "warning" ? (
      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
    ) : (
      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
    )
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-2 border-b px-3 py-2 text-left last:border-0 hover:bg-gray-50 ${
        active ? "bg-[#FBEFEF] shadow-[inset_3px_0_#C13C3D]" : ""
      }`}
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gray-100 text-[10px]">{f.index}</span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-xs">{f.label}</strong>
        <small className="block truncate text-[11px] text-muted-foreground">
          {f.area_sqm != null ? `${f.area_sqm.toLocaleString()} m² · ` : ""}
          {f.is_boundary ? "Boundary" : f.is_shared ? `Shared · ${pretty(f.land_use || "")}` : f.land_use ? pretty(f.land_use) : f.raw_land_use || "No land use"}
          {f.issues.length ? ` · ${f.issues[0].message}` : ""}
        </small>
      </span>
      {icon}
    </button>
  )
}

/** Errors, warnings and summary of a scheme pack check. */
export function SchemeReportSummary({ report, isCurrent }: { report: SchemePackReport; isCurrent: boolean }) {
  const s = report.summary || {}
  const partial = (s.files_checked?.length ?? 3) < 3
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <span className={report.ok ? "font-medium text-green-700" : "font-medium text-red-700"}>
          {report.ok
            ? partial
              ? "No problems in the files uploaded so far"
              : "Scheme pack passed all checks"
            : `${report.errors.length} error${report.errors.length === 1 ? "" : "s"} to fix`}
        </span>
        {s.plot_count ? <span>{s.plot_count} plots</span> : null}
        {s.total_area_sqm ? <span>{s.total_area_sqm.toLocaleString()} m² scheduled</span> : null}
        {s.crs_label ? <span className="text-muted-foreground">{s.crs_label}</span> : null}
        <span className="text-xs text-muted-foreground">
          Checked {new Date(report.checked_at).toLocaleString()}
          {!isCurrent && " — files changed since, check again"}
        </span>
      </div>
      {report.errors.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md border border-red-200 bg-red-50 p-3 pl-7 text-red-800">
          {report.errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      {report.warnings.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md border border-amber-200 bg-amber-50 p-3 pl-7 text-amber-800">
          {report.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Clock, Loader2 } from "lucide-react"

import { pdaAPI } from "@/lib/api/pda"

interface SignerRow {
  id: string
  signer_type: string
  signer_name: string
  signer_designation?: string
  status: string
  signed_at?: string
  digital_signature?: { signature_image_url: string }
}

const PARTY: Record<string, string> = {
  partner: "For the Developer",
  partner_witness: "Witness (Developer)",
  admin: "For OYNTCDA",
  admin_witness: "Witness (OYNTCDA)",
}

/**
 * The generated Project Development Agreement as a PDF (locked; includes the
 * execution page once anyone has signed), with the signature status below.
 * Signing order: the developer side first, then OYNTCDA.
 */
export function PdaDocument({ contractId, signatureRequests }: { contractId: string; signatureRequests: SignerRow[] }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const signedCount = signatureRequests.filter((r) => r.status === "signed").length

  useEffect(() => {
    let revoked: string | null = null
    let cancelled = false
    setError(null)
    pdaAPI
      .contractPdf(contractId)
      .then((file) => {
        if (cancelled) return
        revoked = URL.createObjectURL(file)
        setUrl(revoked)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not load the agreement"))
    return () => {
      cancelled = true
      if (revoked) URL.revokeObjectURL(revoked)
    }
    // reload when a signature is added so the execution page is current
  }, [contractId, signedCount])

  const order = ["partner_witness", "partner", "admin_witness", "admin"]
  const rows = [...signatureRequests].sort((a, b) => order.indexOf(a.signer_type) - order.indexOf(b.signer_type))

  return (
    <div className="space-y-4 p-2 sm:p-4">
      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>
      ) : url ? (
        <iframe title="Project Development Agreement" src={url} className="h-[75vh] w-full rounded-md border bg-white" />
      ) : (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading the agreement…
        </div>
      )}

      <div className="rounded-md border bg-white p-4">
        <h3 className="mb-1 text-sm font-semibold">Signatures</h3>
        <p className="mb-3 text-xs text-muted-foreground">
          The developer signs first, then OYNTCDA. Each signature is added to the execution page of the agreement.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.id} className="rounded-md border p-3 text-sm">
              <p className="text-xs font-semibold uppercase text-muted-foreground">{PARTY[r.signer_type] || r.signer_type}</p>
              <p className="font-medium">{r.signer_name}</p>
              {r.signer_designation && <p className="text-xs text-muted-foreground">{r.signer_designation}</p>}
              {r.status === "signed" ? (
                <>
                  {r.digital_signature?.signature_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.digital_signature.signature_image_url} alt={`Signature of ${r.signer_name}`} className="my-2 h-12 object-contain" />
                  )}
                  <p className="flex items-center gap-1 text-xs text-green-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Signed {r.signed_at ? new Date(r.signed_at).toLocaleString("en-GB") : ""}
                  </p>
                </>
              ) : (
                <p className="mt-2 flex items-center gap-1 text-xs text-amber-700">
                  <Clock className="h-3.5 w-3.5" /> Awaiting signature
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

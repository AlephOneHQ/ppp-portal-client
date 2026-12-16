"use client"

import { use } from "react"
import { ProposalPackageForm } from "@/components/proposal/proposal-package-form"

/**
 * Four-part proposal page: A proposal document, B supporting files,
 * C Registry Scheme Pack, D declaration. Opens once OYNTCDA has confirmed
 * the Pre-Proposal Documents (the backend enforces this).
 */
export default function SubmitProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return <ProposalPackageForm eoiId={id} />
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Download, Loader2, Phone } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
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
import { eoiAPI, type EOI } from "@/lib/api/projects"

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"

const LOCKED_HINT = "Available once OYNTCDA confirms your Pre-Proposal Documents have been agreed"

/** Status label for an approved EOI, reflecting the pre-proposal stage. */
export function proposalStageLabel(eoi: Pick<EOI, "status" | "proposal_stage">): string | null {
  if (eoi.status !== "approved") return null
  return eoi.proposal_stage === "proposal_open" ? "Proposal Open" : "EOI Approved"
}

/* ------------------------------------------------------------------------ */
/* Developer view                                                            */
/* ------------------------------------------------------------------------ */

export function DeveloperPreProposalPanel({
  eoi,
  proposal,
  isCheckingProposal,
}: {
  eoi: EOI
  /** The developer's latest proposal for this EOI, if any */
  proposal: { id: string; status: string } | null
  isCheckingProposal: boolean
}) {
  const router = useRouter()
  const pre = eoi.pre_proposal
  const isOpen = eoi.proposal_stage === "proposal_open"
  const status = proposal?.status
  const editing = !proposal || ["draft", "rejected", "withdrawn"].includes(status || "")

  // Drafts and returned proposals continue on the proposal page; submitted ones open read-only.
  const action = !proposal
    ? { label: "Submit proposal", href: `/eoi/${eoi.id}/submit-proposal` }
    : status === "draft"
      ? { label: "Continue your proposal", href: `/eoi/${eoi.id}/submit-proposal` }
      : status === "rejected" || status === "withdrawn"
        ? { label: "Update and resubmit proposal", href: `/eoi/${eoi.id}/submit-proposal` }
        : { label: "View your proposal", href: `/proposals/${proposal.id}` }

  // Past the proposal stage: show where things stand instead of the pre-proposal steps.
  const projectStatus = eoi.project?.status
  const later =
    projectStatus === "closed_out"
      ? {
          title: "This project has been closed out.",
          body: "All contract milestones were completed and the project is closed. No further proposal is needed.",
          href: "/contracts",
          cta: "View contracts",
        }
      : projectStatus === "contracted" || projectStatus === "monitoring"
        ? {
            title: "Your contract is in place.",
            body: "Track your milestones and documents on the Contracts page.",
            href: "/contracts",
            cta: "View contracts",
          }
        : status === "approved"
          ? {
              title: "Your proposal has been accepted.",
              body: "OYNTCDA will prepare your Project Development Agreement and send it to you to sign.",
              href: proposal ? `/proposals/${proposal.id}` : "/proposals",
              cta: "View your proposal",
            }
          : null

  const submitButton = (
    <Button
      className="w-full bg-[#C13C3D] hover:bg-[#A02F30] text-white"
      disabled={!isOpen || isCheckingProposal}
      variant={editing ? "default" : "outline"}
      onClick={() => router.push(action.href)}
    >
      {isCheckingProposal ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
          Checking...
        </>
      ) : (
        action.label
      )}
    </Button>
  )

  if (later) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-green-200 bg-green-50 p-5 text-sm">
        <div>
          <h2 className="font-semibold text-green-900">{later.title}</h2>
          <p className="mt-1 text-green-900">{later.body}</p>
          <p className="mt-1 text-xs text-green-800/80">
            {eoi.project?.title} · EOI {eoi.reference_id}
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push(later.href)}>
          {later.cta}
        </Button>
      </section>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <section className="rounded-lg border border-t-4 border-t-amber-400 bg-white p-6 space-y-5 text-sm leading-relaxed">
        <h2 className="text-lg font-semibold">
          {isOpen ? "Your proposal page is open." : "Your Expression of Interest has been approved."}
        </h2>

        {isOpen && (
          <p className="rounded-md border border-green-200 bg-green-50 p-3 text-green-800">
            OYNTCDA confirmed on {formatDate(pre?.confirmed_at)} that your Pre-Proposal Documents have been agreed.
            You can now submit your project proposal.
          </p>
        )}

        <div>
          <h3 className="font-semibold">Step 1: Receive your Pre-Proposal Documents.</h3>
          <p className="mt-1">An OYNTCDA officer will contact you directly to share:</p>
          <ol className="mt-1 list-decimal pl-5 space-y-0.5">
            <li>your Provisional Letter of Appointment (Letter of Allocation);</li>
            <li>the Survey Plan for your allocated land;</li>
            <li>the Framework Memorandum of Understanding (MOU), which you will need to sign; and</li>
            <li>any other document OYNTCDA considers necessary.</li>
          </ol>
        </div>

        <div>
          <h3 className="font-semibold">Step 2: Review, agree and sign.</h3>
          <p className="mt-1">
            Check that the Letter of Appointment and the Survey Plan are correct, and raise any questions with your
            OYNTCDA officer. When you are satisfied, accept the Letter of Appointment and sign the MOU with OYNTCDA.
          </p>
        </div>

        <div>
          <h3 className="font-semibold">Step 3: Submit your Project Proposal.</h3>
          <p className="mt-1">
            When OYNTCDA confirms that all Pre-Proposal Documents have been agreed, we will email you and unlock the
            proposal page. Your proposal must be based on the Survey Plan OYNTCDA gave you, and must include a
            Registry Scheme Pack.
          </p>
        </div>

        {pre?.sample_proposal_url && (
          <div className="rounded-md bg-amber-50 p-4">
            <span className="font-semibold">Start preparing now.</span> Download the sample proposal to see the
            sections and format we expect.{" "}
            <a
              href={pre.sample_proposal_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              Download sample proposal
            </a>
          </div>
        )}

        {pre?.officer_phone && (
          <p className="flex items-center gap-1.5">
            <Phone className="h-4 w-4 text-muted-foreground" />
            For your OYNTCDA officer call:{" "}
            <a href={`tel:${pre.officer_phone.replace(/\s+/g, "")}`} className="underline font-medium">
              {pre.officer_phone}
            </a>
          </p>
        )}
      </section>

      <aside className="space-y-4">
        <div className="rounded-lg border bg-white p-5 text-sm">
          <h3 className="font-semibold mb-3">Your application</h3>
          <dl className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <dt className="text-xs text-muted-foreground">Project</dt>
              <dd className="font-medium">{eoi.project?.title}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-muted-foreground">EOI reference</dt>
              <dd className="font-medium">{eoi.reference_id}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">EOI submitted</dt>
              <dd className="font-medium">{formatDate(eoi.created_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">EOI approved</dt>
              <dd className="font-medium">{formatDate(eoi.approved_at)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border bg-white p-5 text-sm space-y-3">
          <h3 className="font-semibold">Project proposal</h3>
          {isOpen ? (
            <p className="text-muted-foreground">
              {status === "draft"
                ? "Your draft is saved. Continue where you left off."
                : status === "rejected"
                  ? "OYNTCDA returned your proposal. Update it and submit again."
                  : status && !editing
                    ? "Your proposal has been submitted."
                    : "Your proposal page is open."}
            </p>
          ) : (
            <p className="text-muted-foreground">
              The proposal page opens after OYNTCDA confirms your Pre-Proposal Documents.
            </p>
          )}
          {isOpen ? (
            submitButton
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                {/* span wrapper: disabled buttons don't fire pointer events */}
                <span tabIndex={0} className="block w-full cursor-not-allowed">
                  {submitButton}
                </span>
              </TooltipTrigger>
              <TooltipContent>{LOCKED_HINT}</TooltipContent>
            </Tooltip>
          )}
          {!isOpen && <p className="text-xs text-muted-foreground">{LOCKED_HINT}</p>}
        </div>
      </aside>
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* Admin view                                                                */
/* ------------------------------------------------------------------------ */

export function AdminPreProposalPanel({ eoi, onUpdated }: { eoi: EOI; onUpdated: (eoi: EOI) => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const pre = eoi.pre_proposal
  if (!pre) return null

  const agreed = pre.status === "agreed"
  const company = eoi.company_name || "the developer"

  const confirm = async () => {
    setBusy(true)
    try {
      const result = await eoiAPI.confirmPreProposal(eoi.id)
      if (result.success && result.data) {
        toast.success("Pre-Proposal Documents confirmed. The developer has been notified.")
        onUpdated(result.data)
        setOpen(false)
      } else {
        toast.error(result.message || "Failed to confirm Pre-Proposal Documents")
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <section className="rounded-lg border bg-white p-6 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Pre-Proposal Documents</h2>
          <Badge
            variant="outline"
            className={agreed ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"}
          >
            {agreed ? "Proposal Open" : "EOI Approved"}
          </Badge>
        </div>
        <p className="mt-1 text-muted-foreground">
          These documents are shared, agreed and signed with the developer offline. No upload is needed in the portal.
        </p>
        {eoi.authorised_representative && (
          <p className="mt-1 text-muted-foreground">Authorised representative: {eoi.authorised_representative}</p>
        )}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Pre-Proposal Document</th>
                <th className="py-2 font-medium">Handled</th>
              </tr>
            </thead>
            <tbody>
              {pre.documents.map((doc) => (
                <tr key={doc.name} className="border-b last:border-0">
                  <td className="py-2.5 pr-4">{doc.name}</td>
                  <td className="py-2.5 whitespace-nowrap">{doc.handled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mt-6 mb-2 font-semibold">Activity</h3>
        <table className="w-full text-left">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-2 pr-4 font-medium">Date</th>
              <th className="py-2 pr-4 font-medium">Event</th>
              <th className="py-2 font-medium">By</th>
            </tr>
          </thead>
          <tbody>
            {agreed && (
              <tr className="border-b">
                <td className="py-2.5 pr-4 whitespace-nowrap">{formatDate(pre.confirmed_at)}</td>
                <td className="py-2.5 pr-4">Pre-Proposal Documents confirmed — Proposal Open</td>
                <td className="py-2.5">{pre.confirmed_by || "—"}</td>
              </tr>
            )}
            <tr className="border-b">
              <td className="py-2.5 pr-4 whitespace-nowrap">{formatDate(eoi.approved_at)}</td>
              <td className="py-2.5 pr-4">EOI approved</td>
              <td className="py-2.5">OYNTCDA</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-4 whitespace-nowrap">{formatDate(eoi.created_at)}</td>
              <td className="py-2.5 pr-4">EOI submitted</td>
              <td className="py-2.5">{eoi.authorised_representative || company}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <aside>
        <div className="rounded-lg border bg-white p-5 text-sm space-y-3">
          <h3 className="font-semibold">Next action</h3>
          {agreed ? (
            <p className="text-muted-foreground">
              Confirmed on {formatDate(pre.confirmed_at)}
              {pre.confirmed_by ? ` by ${pre.confirmed_by}` : ""}. The developer can now submit their proposal.
            </p>
          ) : (
            <>
              <p className="text-muted-foreground">
                Click this once the Pre-Proposal Documents have been agreed with the developer.
              </p>
              <Button
                className="w-full bg-amber-400 text-black hover:bg-amber-500 whitespace-normal h-auto py-2"
                onClick={() => setOpen(true)}
              >
                Confirm Pre-Proposal Documents Agreed
              </Button>
            </>
          )}
        </div>
      </aside>

      <AlertDialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Pre-Proposal Documents agreed?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  You are confirming that the Pre-Proposal Documents have been agreed with{" "}
                  <strong>{company}</strong>.
                </p>
                <p>When you confirm, the portal will:</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  <li>change the status to Proposal Open;</li>
                  <li>activate the developer&apos;s Submit proposal button;</li>
                  <li>email the developer and the authorised representative.</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void confirm()
              }}
              disabled={busy}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Confirming...
                </>
              ) : (
                "Confirm"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

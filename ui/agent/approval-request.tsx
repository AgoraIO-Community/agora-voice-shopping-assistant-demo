"use client";
import { useId, type ReactNode } from "react";
import { Button } from "../components/button";
import { Status } from "../components/status";
import { Surface } from "../components/surface";
import type { ApprovalDecision } from "./agent-run";

export function ApprovalRequest({
  disabled = false,
  decision,
  submittingAction = "approve",
  ariaLabel,
  headingLevel = "h3",
  title = "Apply this change?",
  description = "One local file will change. No external service is connected.",
  meta = "ONE FILE",
  error,
  onApprove,
  onReject,
}: {
  disabled?: boolean;
  decision: ApprovalDecision;
  submittingAction?: "approve" | "reject";
  ariaLabel?: string;
  headingLevel?: "h2" | "h3";
  title?: string;
  description?: string;
  meta?: string;
  error?: ReactNode;
  onApprove: () => void;
  onReject: () => void;
}) {
  const titleId = useId();
  const Heading = headingLevel;
  const submitting = decision === "submitting";
  const approving = submitting && submittingAction === "approve";
  const rejecting = submitting && submittingAction === "reject";
  const decided = decision === "approved" || decision === "rejected";
  return (
    <Surface
      role="panel"
      ariaRole="region"
      className="ui-approval"
      data-slot="approval-request"
      data-decision={decided ? decision : disabled ? "disabled" : decision}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : titleId}
    >
      <div className="ui-approval-heading">
        <Heading id={titleId}>{title}</Heading>
        <span>{meta}</span>
      </div>
      <p className="ui-approval-description">{description}</p>
      {decided ? (
        <Status className="ui-approval-record" tone={decision === "approved" ? "success" : "neutral"} role="status">
          {decision === "approved" ? "Approved" : "Declined"}
        </Status>
      ) : disabled ? (
        <Status tone="neutral">Run prompt first</Status>
      ) : (
        <div className="ui-approval-actions">
          <Button size="sm" disabled={submitting} busy={approving} onClick={onApprove}>
            {approving ? "Approving…" : "Approve"}
          </Button>
          <Button size="sm" variant="secondary" disabled={submitting} busy={rejecting} onClick={onReject}>
            {rejecting ? "Declining…" : "Decline"}
          </Button>
        </div>
      )}
      {error ? (
        <p className="ui-approval-error" role="alert">
          {error}
        </p>
      ) : null}
    </Surface>
  );
}

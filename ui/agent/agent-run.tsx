"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import {
  Ban,
  Check,
  ChevronDown,
  Circle,
  CircleAlert,
  Clock3,
  LoaderCircle,
  Pause,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "../lib/cn";
import { Button } from "../components/button";

export type RunStatus =
  | "queued"
  | "running"
  | "waiting"
  | "succeeded"
  | "failed"
  | "cancelled";
export type RunActivity = "thinking" | "responding" | "using-tool";
export type StepStatus =
  | "pending"
  | "active"
  | "complete"
  | "error"
  | "cancelled";
export type ApprovalDecision =
  | "requested"
  | "submitting"
  | "approved"
  | "rejected";

const runLabels: Record<RunStatus, string> = {
  queued: "Run queued",
  running: "Run in progress",
  waiting: "Waiting for you",
  succeeded: "Run complete",
  failed: "Run failed",
  cancelled: "Run cancelled",
};

const runIcons: Record<RunStatus, typeof Circle> = {
  queued: Clock3,
  running: LoaderCircle,
  waiting: Pause,
  succeeded: Check,
  failed: CircleAlert,
  cancelled: Ban,
};

export function AgentRun({
  status,
  activity,
  duration,
  onCancel,
  onRetry,
  collapseOnSuccess = true,
  defaultExpanded = status !== "succeeded" || !collapseOnSuccess,
  children,
  className,
  ...props
}: ComponentProps<"section"> & {
  status: RunStatus;
  activity?: RunActivity;
  duration?: ReactNode;
  collapseOnSuccess?: boolean;
  defaultExpanded?: boolean;
  onCancel?: () => void;
  onRetry?: () => void;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const previousStatus = useRef(status);
  useEffect(() => {
    if (collapseOnSuccess && status === "succeeded" && previousStatus.current !== "succeeded") {
      setExpanded(false);
    }
    previousStatus.current = status;
  }, [collapseOnSuccess, status]);
  const Icon = runIcons[status];
  return (
    <section
      data-slot="agent-run"
      data-status={status}
      data-activity={activity}
      className={cn("ui-agent-run", className)}
      aria-label={runLabels[status]}
      {...props}
    >
      <span className="ui-sr-only" role="status" aria-live="polite">{runLabels[status]}</span>
      <div className="ui-agent-run-header">
        <Button
          variant="quiet"
          className="ui-agent-run-trigger"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <span>
            <Icon aria-hidden="true" data-agent-status-icon className={status === "running" ? "ui-spin" : undefined} />
            <strong>{runLabels[status]}</strong>
          </span>
          {duration ? <small>{duration}</small> : null}
          <ChevronDown aria-hidden="true" data-chevron />
        </Button>
        {(status === "queued" || status === "running") && onCancel ? (
          <Button icon variant="quiet" aria-label="Cancel run" onClick={onCancel}>
            <X aria-hidden="true" />
          </Button>
        ) : null}
        {(status === "failed" || status === "cancelled") && onRetry ? (
          <Button icon variant="quiet" aria-label="Retry run" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      {expanded ? <div className="ui-agent-run-content">{children}</div> : null}
    </section>
  );
}

const stepIcons: Record<StepStatus, typeof Circle> = {
  pending: Circle,
  active: LoaderCircle,
  complete: Check,
  error: CircleAlert,
  cancelled: Ban,
};

export function AgentStep({
  status,
  summary,
  description,
  duration,
  icon,
  children,
  className,
  ...props
}: ComponentProps<"div"> & {
  status: StepStatus;
  summary: ReactNode;
  description?: ReactNode;
  duration?: ReactNode;
  icon?: ReactNode;
}) {
  const Icon = stepIcons[status];
  return (
    <div
      data-slot="agent-step"
      data-status={status}
      className={cn("ui-agent-step", className)}
      {...props}
    >
      <span className="ui-agent-step-icon" aria-hidden="true">
        {icon ?? <Icon className={status === "active" ? "ui-spin" : undefined} />}
      </span>
      <div className="ui-agent-step-copy">
        <div className="ui-agent-step-summary">
          <strong>{summary}</strong>
          {duration ? <small>{duration}</small> : null}
        </div>
        {description ? <p>{description}</p> : null}
        {children}
      </div>
    </div>
  );
}

export function ToolStep({
  details,
  ...props
}: Omit<ComponentProps<typeof AgentStep>, "icon" | "children"> & {
  details?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <AgentStep {...props} icon={<Search />} className={cn("ui-tool-step", props.className)}>
      {details ? (
        <div className="ui-tool-disclosure">
          <Button
            variant="quiet"
            size="sm"
            compact
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            View details <ChevronDown aria-hidden="true" data-chevron />
          </Button>
          {expanded ? <div className="ui-tool-details">{details}</div> : null}
        </div>
      ) : null}
    </AgentStep>
  );
}

export function ApprovalStep({
  decision,
  submittingAction = "approve",
  intent = "default",
  title,
  description,
  consequence,
  approveLabel = "Approve",
  rejectLabel = "Decline",
  error,
  onApprove,
  onReject,
  className,
  ...props
}: ComponentProps<"div"> & {
  decision: ApprovalDecision;
  submittingAction?: "approve" | "reject";
  intent?: "default" | "destructive";
  title: ReactNode;
  description: ReactNode;
  consequence: ReactNode;
  approveLabel?: string;
  rejectLabel?: string;
  error?: ReactNode;
  onApprove: () => void;
  onReject: () => void;
}) {
  const submitting = decision === "submitting";
  const approving = submitting && submittingAction === "approve";
  const rejecting = submitting && submittingAction === "reject";
  const decided = decision === "approved" || decision === "rejected";
  return (
    <div
      data-slot="approval-step"
      data-decision={decision}
      data-intent={intent}
      className={cn("ui-approval-step", className)}
      {...props}
    >
      <span className="ui-approval-step-icon" aria-hidden="true"><ShieldCheck /></span>
      <div className="ui-approval-step-copy">
        <strong>{title}</strong>
        <p>{description}</p>
        <p className="ui-approval-step-consequence">{consequence}</p>
        {decided ? (
          <p className="ui-approval-step-result" role="status">
            {decision === "approved" ? <Check aria-hidden="true" /> : <Ban aria-hidden="true" />}
            {decision === "approved" ? "Approved" : "Declined"}
          </p>
        ) : (
          <div className="ui-approval-step-actions">
            <Button
              size="sm"
              variant={intent === "destructive" ? "danger" : "primary"}
              disabled={submitting}
              busy={approving}
              onClick={onApprove}
            >
              {approving ? "Approving…" : approveLabel}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={submitting}
              busy={rejecting}
              onClick={onReject}
            >
              {rejecting ? "Declining…" : rejectLabel}
            </Button>
          </div>
        )}
        {error ? <p className="ui-approval-step-error" role="alert">{error}</p> : null}
      </div>
    </div>
  );
}

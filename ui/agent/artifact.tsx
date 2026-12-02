"use client";

import * as React from "react";
import { Slot } from "radix-ui";

import { cn } from "../lib/cn";
import { Surface } from "../components/surface";

/** A deliverable the agent produced: a header, its items or changes, and what to do next. */
function Artifact({ className, ...props }: Omit<React.ComponentProps<"div">, "role">) {
  return (
    <Surface
      role="panel"
      ariaRole="article"
      data-slot="artifact"
      className={cn("ui-artifact", className)}
      {...props}
    />
  );
}

function ArtifactHeader({
  className,
  emphasis = "default",
  ...props
}: React.ComponentProps<"header"> & {
  emphasis?: "default" | "accent";
}) {
  return (
    <header
      data-slot="artifact-header"
      data-emphasis={emphasis}
      className={cn("ui-artifact-header", className)}
      {...props}
    />
  );
}

function ArtifactIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="artifact-icon"
      className={cn("ui-artifact-icon", className)}
      {...props}
    />
  );
}

function ArtifactHeading({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-heading"
      className={cn("ui-artifact-heading", className)}
      {...props}
    />
  );
}

function ArtifactTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      data-slot="artifact-title"
      className={cn("ui-artifact-title", className)}
      {...props}
    />
  );
}

function ArtifactDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="artifact-description"
      className={cn("ui-artifact-description", className)}
      {...props}
    />
  );
}

function ArtifactContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-content"
      className={cn("ui-artifact-content", className)}
      {...props}
    />
  );
}

function ArtifactList({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-list"
      className={cn("ui-artifact-list", className)}
      {...props}
    />
  );
}

function ArtifactItem({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="artifact-item"
      className={cn("ui-artifact-item", className)}
      {...(!asChild ? { type: "button" as const } : {})}
      {...props}
    />
  );
}

/** The generated result itself, set apart from the description around it. */
function ArtifactResult({ className, ...props }: Omit<React.ComponentProps<"div">, "role">) {
  return (
    <Surface
      role="inverse"
      data-slot="artifact-preview"
      className={cn("ui-artifact-result", className)}
      {...props}
    />
  );
}

function ArtifactChangeSet({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-change-set"
      className={cn("ui-artifact-change-set", className)}
      {...props}
    />
  );
}

function ArtifactChangeGroup({
  label,
  children,
  className,
  ...props
}: React.ComponentProps<"section"> & { label: React.ReactNode }) {
  return (
    <section
      data-slot="artifact-change-group"
      className={cn("ui-artifact-change-group", className)}
      {...props}
    >
      <h4>{label}</h4>
      {children}
    </section>
  );
}

function ArtifactChange({
  label,
  changed = false,
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  label?: React.ReactNode;
  changed?: boolean;
}) {
  return (
    <div
      data-slot="artifact-change"
      data-changed={changed || undefined}
      className={cn("ui-artifact-change", className)}
      {...props}
    >
      {label ? <span>{label}</span> : null}
      <div>{children}</div>
    </div>
  );
}

function ArtifactFooter({ className, ...props }: React.ComponentProps<"footer">) {
  return (
    <footer
      data-slot="artifact-footer"
      className={cn("ui-artifact-footer", className)}
      {...props}
    />
  );
}

export {
  Artifact,
  ArtifactChange,
  ArtifactChangeGroup,
  ArtifactChangeSet,
  ArtifactContent,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactHeading,
  ArtifactIcon,
  ArtifactItem,
  ArtifactList,
  ArtifactResult,
  ArtifactTitle,
};

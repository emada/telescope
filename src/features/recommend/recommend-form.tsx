"use client";
// Friend's email and an optional message (R11). Shows the validation error
// under the field, a clear error when the send fails (keeping what was typed),
// and a confirmation once the email has gone.
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { RecommendKind } from "@/lib/contracts";
import { sendRecommendation, type RecommendState } from "./actions";
import { MESSAGE_MAX } from "./validation";

const initialState: RecommendState = { status: "idle" };

export function RecommendForm({
  kind,
  id,
  doneHref,
}: {
  kind: RecommendKind;
  id: string;
  /** Where "Done" leads after a send. */
  doneHref: string;
}) {
  // Changing the key gives a fresh, empty form ("Recommend to someone else").
  const [round, setRound] = useState(0);
  return (
    <RecommendFormRound
      key={round}
      kind={kind}
      id={id}
      doneHref={doneHref}
      onAgain={() => setRound((n) => n + 1)}
    />
  );
}

function RecommendFormRound({
  kind,
  id,
  doneHref,
  onAgain,
}: {
  kind: RecommendKind;
  id: string;
  doneHref: string;
  onAgain: () => void;
}) {
  const [state, action, pending] = useActionState(sendRecommendation, initialState);
  const [messageLength, setMessageLength] = useState(state.values?.message.length ?? 0);
  const uid = useId();
  const emailId = `${uid}-email`;
  const messageId = `${uid}-message`;
  const emailError = state.fieldErrors?.email;
  const messageError = state.fieldErrors?.message;

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="rounded-lg border border-[#2f5c44] bg-[#12241a] px-4 py-3 text-[#c9f0da]">
          <strong>Sent.</strong> Your recommendation is on its way to{" "}
          <span className="[overflow-wrap:anywhere]">{state.sentTo}</span>.
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="lg" className="h-10 px-4" onClick={onAgain}>
            Recommend to someone else
          </Button>
          <Link
            href={doneHref}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#3a3a4a] px-4 text-[#ecebf2] outline-none hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
          >
            Done
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={action}
      noValidate
      aria-label="Recommend by email"
      className="flex flex-col gap-5 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4 md:p-5"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={emailId} className="text-sm font-medium">
          Friend&apos;s email
        </label>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="friend@example.com"
          required
          defaultValue={state.values?.email}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? `${emailId}-error` : undefined}
          className="h-10"
        />
        {emailError ? (
          <p id={`${emailId}-error`} className="text-sm text-[#ff7a7a]">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={messageId} className="text-sm font-medium">
          Message <span className="font-normal text-[#6e6c80]">(optional)</span>
        </label>
        <Textarea
          id={messageId}
          name="message"
          rows={4}
          maxLength={MESSAGE_MAX}
          placeholder="Why should they watch it?"
          defaultValue={state.values?.message}
          onChange={(event) => setMessageLength(event.currentTarget.value.length)}
          aria-invalid={messageError ? true : undefined}
          aria-describedby={`${messageId}-count${messageError ? ` ${messageId}-error` : ""}`}
          className="min-h-24"
        />
        <p id={`${messageId}-count`} className="text-xs text-[#6e6c80]">
          {messageLength}/{MESSAGE_MAX}
        </p>
        {messageError ? (
          <p id={`${messageId}-error`} className="text-sm text-[#ff7a7a]">
            {messageError}
          </p>
        ) : null}
      </div>

      {state.status === "error" && state.error ? (
        <p role="alert" className="rounded-lg border border-[#ff7a7a]/40 bg-[#ff7a7a]/10 px-3 py-2 text-sm text-[#ffb3b3]">
          {state.error}
        </p>
      ) : null}

      <div>
        <Button type="submit" size="lg" className="h-10 px-4" disabled={pending}>
          {pending ? "Sending…" : "Send recommendation"}
        </Button>
      </div>
    </form>
  );
}

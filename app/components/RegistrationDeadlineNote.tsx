"use client";

import { useSyncExternalStore } from "react";
import { REGISTRATION_CLOSES_AT, REGISTRATION_CLOSES_LABEL } from "@/app/data/registration-deadline";

const CLOSES_AT = new Date(REGISTRATION_CLOSES_AT).getTime();
const MAX_TIMEOUT = 2 ** 31 - 1;

const beforeDeadline = () => Date.now() < CLOSES_AT;

/* Takes the line down at the deadline, also on a page left open. */
function subscribe(onChange: () => void) {
  const left = CLOSES_AT - Date.now();
  const timer = left > 0 && left < MAX_TIMEOUT ? setTimeout(onChange, left) : undefined;
  return () => clearTimeout(timer);
}

/** Says when registration closes. Show it only where registration is open. */
export default function RegistrationDeadlineNote({
  className,
  strongClassName,
}: {
  className: string;
  strongClassName: string;
}) {
  const show = useSyncExternalStore(subscribe, beforeDeadline, beforeDeadline);
  if (!show) return null;

  const strong = `font-semibold ${strongClassName}`;
  return (
    <p className={className}>
      <strong className={strong}>Please note:</strong> If you wish to register, please do so now. Registration will
      close at <strong className={strong}>{REGISTRATION_CLOSES_LABEL}</strong>, and no registrations will be accepted
      after that.
    </p>
  );
}

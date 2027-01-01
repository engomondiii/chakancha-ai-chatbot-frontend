"use client";

/**
 * src/lib/hooks/useEmailFieldError.js
 *
 * When to tell someone their email address is wrong.
 *
 * The rule is a timing problem, not a validation one -- isValidEmail already
 * answers whether the address is good. The question is when to say so, and
 * both the obvious answers are wrong:
 *
 *   On every keystroke: the box turns red at the "n" of "njeri@...", telling
 *   someone they are wrong halfway through saying it, and staying red for the
 *   whole time they type. Nobody reads an error that was always there.
 *
 *   Only when they leave the field: the complaint arrives long after the
 *   mistake, and someone who stops and stares at a greyed-out button gets no
 *   explanation at all, because they never left the box.
 *
 * So it waits for a pause. Stop typing for PAUSE_MS and the error appears,
 * which is close enough to immediate to connect to what was typed, and late
 * enough never to interrupt. Leaving the field shows it at once, since
 * somebody who has moved on has finished either way.
 *
 * Two details that matter more than they look:
 *
 *   Nothing is said before the "@". Up to that point every address is
 *   incomplete rather than wrong, so a slow typist would otherwise be told off
 *   mid-word. Leaving the field still reports it, which is what catches
 *   "njeri.gmail.com".
 *
 *   The error clears the INSTANT the address becomes valid -- no pause, no
 *   waiting to leave. Criticism waits; a correction is acknowledged
 *   immediately. And once it has complained it keeps complaining until the
 *   address is fixed, rather than blinking off and back on with every
 *   keystroke.
 */

import { useEffect, useState } from "react";
import { isValidEmail } from "@/lib/utils/validation";

// Long enough to be a pause rather than a gap between keystrokes, short
// enough to still feel like an answer to what was just typed.
const PAUSE_MS = 700;

const MESSAGE = "Enter a valid email address, like you@example.com";

/**
 * @param {string} email - the raw value of the email input
 * @returns {{ error: string, looksWrong: boolean, onBlur: () => void }}
 *   error      - the message to show in red, or "" for nothing
 *   looksWrong - whether the address is bad, regardless of whether it is
 *                being shown yet; this is what disables the button, so the
 *                button greys out at once while the message still waits
 *   onBlur     - hand to the input's onBlur
 */
export function useEmailFieldError(email) {
  const trimmed = (email || "").trim();
  const looksWrong = Boolean(trimmed) && !isValidEmail(trimmed);

  const [pauseElapsed, setPauseElapsed] = useState(false);
  const [hasLeftField, setHasLeftField] = useState(false);

  useEffect(() => {
    //
    // Valid, or nothing typed yet: there is no complaint to make, so any
    // earlier one is withdrawn at once rather than on a timer.
    //
    if (!looksWrong) {
      setPauseElapsed(false);
      return undefined;
    }
    //
    // Every keystroke cancels the pending timer and starts a new one, so the
    // message only lands once typing actually stops. React runs the cleanup
    // before the next effect, which is what makes this a debounce.
    //
    const timer = setTimeout(() => setPauseElapsed(true), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [email, looksWrong]);

  const readyToSay = hasLeftField || (pauseElapsed && trimmed.includes("@"));

  return {
    error: looksWrong && readyToSay ? MESSAGE : "",
    looksWrong,
    onBlur: () => setHasLeftField(true),
  };
}

export default useEmailFieldError;

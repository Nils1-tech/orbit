import type { ModeId } from "./types";

/* A question typed on the home page, waiting for the chat to open. Kept in memory only:
   it never goes in the address bar, in storage or to a server until the chat sends it. */
type Handoff = { text: string; mode?: ModeId };
let waiting: Handoff | null = null;

export const handOver = (h: Handoff) => { waiting = h; };
export const takeOver = () => {
  const h = waiting;
  waiting = null;
  return h;
};

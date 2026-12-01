/** Aurora-style drifting blobs (Lumen §1). The page's one background effect; static under reduced motion.
 *  Spans the whole document (not just the first screen) with blobs spread down the page. */
export function Background() {
  const blob = "bg-blob absolute rounded-full blur-[96px] opacity-[var(--blob-opacity)] will-change-transform";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className={`${blob} bg-[var(--blob-1)] size-[26rem] sm:size-[42rem] -top-40 -left-32 animate-blob-1`} />
      <div className={`${blob} bg-[var(--blob-2)] size-[22rem] sm:size-[36rem] top-[30%] -right-40 animate-blob-2`} />
      <div
        className={`${blob} bg-[var(--blob-3)] size-[20rem] sm:size-[34rem] bottom-[-10rem] left-[20%] animate-blob-1 [animation-delay:-12s]`}
      />
      <div
        className={`${blob} hidden sm:block bg-[var(--blob-4)] size-[28rem] top-[60%] left-[-8rem] animate-blob-2 [animation-delay:-20s]`}
      />
      <div
        className={`${blob} bg-[var(--blob-2)] size-[22rem] sm:size-[36rem] top-[82%] right-[-6rem] animate-blob-1 [animation-delay:-6s]`}
      />
      <div className="absolute inset-x-0 top-0 h-[40vh] bg-gradient-to-b from-[var(--glass-highlight)] to-transparent opacity-50" />
    </div>
  );
}

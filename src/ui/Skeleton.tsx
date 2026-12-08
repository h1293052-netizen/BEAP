export const Skeleton = ({ lines = 1, height = 16 }: { lines?: number; height?: number }) => (
  <div aria-busy="true" aria-live="polite">
    {Array.from({ length: lines }, (_, i) => (
      <div key={i} className="skeleton" style={{ height }} />
    ))}
  </div>
);

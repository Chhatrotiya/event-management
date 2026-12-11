export function Spinner({ label = 'Loading', fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div role="status" aria-label={label} className={`flex items-center justify-center ${fullScreen ? 'min-h-screen' : 'py-16'}`}>
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

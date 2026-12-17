export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-danger-500/60 bg-danger-500/10 px-3 py-2 text-sm text-text-100">
      {message}
    </p>
  );
}

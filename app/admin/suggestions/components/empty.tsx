export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl bg-card px-4 py-6 text-center text-[15px] leading-5 text-muted-foreground">
      {children}
    </p>
  );
}

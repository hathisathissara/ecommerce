// src/components/auth/AuthHeader.tsx
export default function AuthHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-neutral-400">
        {eyebrow}
      </p>
      <h1 className="mt-2 text-[clamp(1.45rem,2.6vw,2rem)] font-black leading-[1.12] tracking-[-0.03em] text-neutral-950 sm:mt-2.5">
        {title}
      </h1>
      <p className="mt-1.5 text-xs leading-5 text-neutral-500 sm:mt-2 sm:text-sm sm:leading-6">
        {description}
      </p>
    </div>
  );
}

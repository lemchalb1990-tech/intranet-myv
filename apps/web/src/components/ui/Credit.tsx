/** Firma del desarrollador de la plataforma. */
export default function Credit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11px] ${className}`}>
      Elaborado por{" "}
      <a href="https://ondatasolution.com" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
        ondatasolution.com
      </a>
    </p>
  );
}

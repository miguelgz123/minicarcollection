'use client';

/** Interruptor de modo día / noche. El icono lo decide el CSS según `html.noche`, así no depende del estado de React. */
export function ModoSwitch({ label, className }: { label: string; className?: string }) {
  const toggle = () => {
    const noche = document.documentElement.classList.toggle('noche');
    document.cookie = `modo=${noche ? 'noche' : 'dia'}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#181818');
  };
  return (
    <button type="button" className={`modo${className ? ` ${className}` : ''}`} onClick={toggle} aria-label={label} title={label}>
      <svg className="modo-sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg>
      <svg className="modo-luna" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
    </button>
  );
}

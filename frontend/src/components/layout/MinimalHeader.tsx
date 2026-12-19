import { Link } from 'react-router-dom';
import { Logo } from '../ui';

export function MinimalHeader() {
  return (
    <header className="bg-surface border-b border-border">
      <div className="max-w-container mx-auto px-4 sm:px-6 h-16 md:h-20 flex items-center">
        <Link to="/menu" aria-label="Sha G Menu" className="shrink-0">
          <Logo />
        </Link>
      </div>
    </header>
  );
}

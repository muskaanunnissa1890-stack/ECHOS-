import { Link } from 'react-router-dom';
import { EchosLogo } from './EchosLogo';

export function MarketingFooter() {
  return (
    <footer className="border-t border-slate-400/14 bg-[#080D18]">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link to="/" aria-label="ECHOS Home">
              <EchosLogo variant="dark" size="sm" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#91A0B8]">
              AI-assisted urban intelligence and civic reporting tools that help
              communities turn local observations into structured, transparent action.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 text-[13px]">
            <div>
              <h3 className="font-semibold text-[#F4F7FC]">Platform</h3>
              <ul className="mt-4 space-y-2.5 text-[#91A0B8]">
                <li>
                  <Link to="/dashboard" className="hover:text-[#F4F7FC] transition-colors">
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/map" className="hover:text-[#F4F7FC] transition-colors">
                    Live Map
                  </Link>
                </li>
                <li>
                  <Link to="/report" className="hover:text-[#F4F7FC] transition-colors">
                    Report Issue
                  </Link>
                </li>
                <li>
                  <Link to="/issues" className="hover:text-[#F4F7FC] transition-colors">
                    Issue Explorer
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#F4F7FC]">Organization</h3>
              <ul className="mt-4 space-y-2.5 text-[#91A0B8]">
                <li>
                  <Link to="/about" className="hover:text-[#F4F7FC] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#F4F7FC] transition-colors">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[#F4F7FC] transition-colors">
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#F4F7FC]">Governance</h3>
              <ul className="mt-4 space-y-2.5 text-[#91A0B8]">
                <li>
                  <Link to="/about#privacy" className="hover:text-[#F4F7FC] transition-colors">
                    Privacy Notice
                  </Link>
                </li>
                <li>
                  <Link to="/about#terms" className="hover:text-[#F4F7FC] transition-colors">
                    Terms of Use
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-400/12 pt-6 text-xs text-[#91A0B8] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Independent civic intelligence prototype. Not an official municipal portal.
          </p>
          <p>© {new Date().getFullYear()} ECHOS Technologies · Hyderabad, India</p>
        </div>
      </div>
    </footer>
  );
}

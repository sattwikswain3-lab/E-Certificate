import React from 'react';
import brainLogicLogo from '../assets/brainlogic-logo.jpg';

export default function Header() {
  return (
    <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3.5">
          <img
            src={brainLogicLogo}
            alt="BrainLogic Club Logo"
            className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/90 object-cover shadow-sm"
          />
          <div>
            <p className="text-sm font-semibold tracking-tight text-navy-800 sm:text-base">
              BrainLogic Club
            </p>
            <p className="text-xs text-slate-500">
              Trident Group of Institutions, Bhubaneswar
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-navy-100 bg-navy-50/70 px-3.5 py-1.5 text-xs font-medium text-navy-800 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Java AWT Bootcamp · Nov 17–21, 2026
        </div>
      </div>
    </header>
  );
}

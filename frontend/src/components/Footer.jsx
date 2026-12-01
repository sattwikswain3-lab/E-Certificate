import React from 'react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
        <p>
          © {new Date().getFullYear()} BrainLogic Club, Trident Group of
          Institutions, Bhubaneswar.
        </p>
        <p>Official Java AWT Bootcamp E-Certificate Portal</p>
      </div>
    </footer>
  );
}

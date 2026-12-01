import React from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import CertificateFormCard from './components/CertificateFormCard';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header />
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <CertificateFormCard />
      </main>
      <Footer />
    </div>
  );
}

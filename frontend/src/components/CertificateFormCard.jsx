import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileBadge,
  Loader2,
} from 'lucide-react';
import {
  downloadCertificatePdf,
  generateCertificate,
} from '../services/api';
import { validateEmail, validateFullName } from '../utils/validation';

export default function CertificateFormCard() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [statusNotice, setStatusNotice] = useState(null); // { type: 'success' | 'error' | 'duplicate', message: string }
  const [issuedCertificate, setIssuedCertificate] = useState(null);

  const submitLockRef = useRef(false);

  const handleNameChange = (e) => {
    setFullName(e.target.value);
    if (fieldErrors.fullName) {
      setFieldErrors((prev) => ({ ...prev, fullName: null }));
    }
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    const nameCheck = validateFullName(fullName);
    const emailCheck = validateEmail(email);

    const nextErrors = {};
    if (!nameCheck.valid) nextErrors.fullName = nameCheck.error;
    if (!emailCheck.valid) nextErrors.email = emailCheck.error;

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setStatusNotice(null);
      return;
    }

    // Remove unnecessary leading/trailing spaces while preserving intended name formatting
    setFullName(nameCheck.value);
    setEmail(emailCheck.value);
    setFieldErrors({});
    setStatusNotice(null);
    setIssuedCertificate(null);

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await generateCertificate({
        fullName: nameCheck.value,
        email: emailCheck.value,
      });

      setIssuedCertificate(result.certificate);
      setStatusNotice({
        type: 'success',
        message: result.message,
      });
    } catch (err) {
      if (err.status === 409 || err.data?.alreadyExists) {
        setStatusNotice({
          type: 'duplicate',
          message:
            err.message ||
            'A certificate has already been generated using this email address.',
        });
      } else {
        setStatusNotice({
          type: 'error',
          message: err.message || 'Unable to generate certificate right now.',
        });
      }
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleDownload = async () => {
    if (!issuedCertificate || isDownloading) return;
    setIsDownloading(true);
    try {
      await downloadCertificatePdf(issuedCertificate);
    } catch (err) {
      setStatusNotice({
        type: 'error',
        message: err.message || 'Failed to download certificate.',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-800">
            <FileBadge className="h-3.5 w-3.5" aria-hidden="true" />
            Official Participation Certificate
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Get Your Certificate
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Enter your full name exactly as you want it printed on the
            certificate along with your email address to generate and download
            your personalized PDF certificate.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label
              htmlFor="fullName"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={fullName}
              onChange={handleNameChange}
              onBlur={() => setFullName((prev) => prev.trim())}
              disabled={isSubmitting}
              placeholder="e.g. Sattwik Swain"
              aria-invalid={Boolean(fieldErrors.fullName)}
              className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                fieldErrors.fullName
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-navy-700 focus:ring-navy-700/15'
              }`}
            />
            {fieldErrors.fullName ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.fullName}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Your capitalization and spacing will be preserved on the
                certificate.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={handleEmailChange}
              onBlur={() => setEmail((prev) => prev.trim())}
              disabled={isSubmitting}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                fieldErrors.email
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-navy-700 focus:ring-navy-700/15'
              }`}
            />
            {fieldErrors.email ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.email}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Only one certificate can be generated per email address.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating Certificate...
              </>
            ) : (
              'Generate Certificate'
            )}
          </button>
        </form>

        {statusNotice && statusNotice.type !== 'success' && (
          <div
            role="alert"
            className={`mt-5 rounded-xl border p-4 text-sm ${
              statusNotice.type === 'duplicate'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  statusNotice.type === 'duplicate'
                    ? 'text-amber-600'
                    : 'text-red-600'
                }`}
                aria-hidden="true"
              />
              <p className="font-medium leading-snug">{statusNotice.message}</p>
            </div>
          </div>
        )}

        {issuedCertificate && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <div className="w-full">
                <h2 className="text-sm font-semibold text-emerald-950">
                  Certificate Ready
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  {statusNotice?.type === 'success'
                    ? statusNotice.message
                    : 'Your personalized PDF certificate has been generated and is ready to download.'}
                </p>

                <dl className="mt-4 grid grid-cols-1 gap-2 rounded-lg border border-emerald-200/80 bg-white p-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Participant Name</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {issuedCertificate.fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Certificate ID</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-navy-800">
                      {issuedCertificate.certificateId}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={isDownloading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    Download Certificate
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

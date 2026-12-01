
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function buildUrl(path) {
  return `${API_BASE_URL}${path}`;
}

async function parseJsonResponse(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = new Error(
      payload?.message || 'Something went wrong. Please try again.'
    );
    error.status = response.status;
    error.data = payload;
    throw error;
  }

  return payload;
}

export async function generateCertificate({ fullName, email }) {
  const response = await fetch(buildUrl('/api/certificates/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email }),
  });
  return parseJsonResponse(response);
}

export async function checkEmailStatus(email) {
  const params = new URLSearchParams({ email });
  const response = await fetch(
    buildUrl(`/api/certificates/check?${params.toString()}`)
  );
  return parseJsonResponse(response);
}

export async function downloadCertificatePdf({
  certificateId,
  downloadToken,
  fullName,
}) {
  const params = new URLSearchParams({ token: downloadToken });
  const response = await fetch(
    buildUrl(
      `/api/certificates/${encodeURIComponent(certificateId)}/download?${params.toString()}`
    )
  );

  if (!response.ok) {
    let message = 'Unable to download certificate PDF.';
    try {
      const data = await response.json();
      if (data?.message) message = data.message;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const safeName =
    String(fullName || 'Participant')
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Participant';

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${safeName}_Certificate.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

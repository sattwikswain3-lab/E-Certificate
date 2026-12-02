import { getDatabase } from '../config/db.js';

function toCertificate(row) {
  if (!row) return null;

  return {
    _id: row.id,
    fullName: row.full_name,
    normalizedEmail: row.normalized_email,
    certificateId: row.certificate_id,
    accessTokenHash: row.access_token_hash,
    storageReference: row.storage_reference,
    status: row.status,
    emailStatus: row.email_status,
    emailError: row.email_error,
    emailSentAt: row.email_sent_at ? new Date(row.email_sent_at) : null,
    retrievalCodeHash: row.retrieval_code_hash,
    retrievalCodeExpiresAt: row.retrieval_code_expires_at
      ? new Date(row.retrieval_code_expires_at)
      : null,
    retrievalAttempts: row.retrieval_attempts,
    generatedAt: new Date(row.generated_at),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

const fieldColumns = {
  fullName: 'full_name',
  normalizedEmail: 'normalized_email',
  certificateId: 'certificate_id',
  accessTokenHash: 'access_token_hash',
  storageReference: 'storage_reference',
  status: 'status',
  emailStatus: 'email_status',
  emailError: 'email_error',
  emailSentAt: 'email_sent_at',
  retrievalCodeHash: 'retrieval_code_hash',
  retrievalCodeExpiresAt: 'retrieval_code_expires_at',
  retrievalAttempts: 'retrieval_attempts',
  generatedAt: 'generated_at',
};

function isUniqueConstraint(error) {
  return /UNIQUE constraint failed: certificates\./i.test(error.message || '');
}

export const Certificate = {
  findOne(filter = {}) {
    const database = getDatabase();
    if (filter.normalizedEmail !== undefined) {
      return toCertificate(
        database
          .prepare('SELECT * FROM certificates WHERE normalized_email = ?')
          .get(filter.normalizedEmail)
      );
    }
    if (filter.certificateId !== undefined) {
      return toCertificate(
        database
          .prepare('SELECT * FROM certificates WHERE certificate_id = ?')
          .get(filter.certificateId)
      );
    }
    return null;
  },

  create(values) {
    const database = getDatabase();
    const now = new Date().toISOString();
    const generatedAt = new Date(values.generatedAt || now).toISOString();

    try {
      const result = database
        .prepare(`
          INSERT INTO certificates (
            full_name, normalized_email, certificate_id, access_token_hash,
            storage_reference, status, email_status, generated_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          values.fullName,
          values.normalizedEmail,
          values.certificateId,
          values.accessTokenHash,
          values.storageReference || null,
          values.status || 'processing',
          values.emailStatus || 'pending',
          generatedAt,
          now,
          now
        );

      return this.findById(Number(result.lastInsertRowid));
    } catch (error) {
      if (isUniqueConstraint(error)) {
        const duplicate = new Error('Certificate uniqueness constraint failed.');
        duplicate.code = 11000;
        duplicate.keyPattern = error.message.includes('certificate_id')
          ? { certificateId: 1 }
          : { normalizedEmail: 1 };
        throw duplicate;
      }
      throw error;
    }
  },

  findById(id) {
    return toCertificate(
      getDatabase().prepare('SELECT * FROM certificates WHERE id = ?').get(id)
    );
  },

  updateById(id, values) {
    const entries = Object.entries(values).filter(([field]) => fieldColumns[field]);
    if (entries.length === 0) return this.findById(id);

    const assignments = entries.map(([field]) => `${fieldColumns[field]} = ?`);
    assignments.push('updated_at = ?');
    const params = entries.map(([field, value]) => {
      if (value instanceof Date) return value.toISOString();
      return value;
    });
    params.push(new Date().toISOString(), id);

    getDatabase()
      .prepare(`UPDATE certificates SET ${assignments.join(', ')} WHERE id = ?`)
      .run(...params);
    return this.findById(id);
  },

  deleteProcessing(id) {
    return getDatabase()
      .prepare("DELETE FROM certificates WHERE id = ? AND status = 'processing'")
      .run(id).changes;
  },

  exists(filter = {}) {
    const certificate = this.findOne(filter);
    return Boolean(certificate && (!filter.status || certificate.status === filter.status));
  },

  deleteMany(filter = {}) {
    if (filter.normalizedEmail !== undefined) {
      return getDatabase()
        .prepare('DELETE FROM certificates WHERE normalized_email = ?')
        .run(filter.normalizedEmail).changes;
    }
    return getDatabase().prepare('DELETE FROM certificates').run().changes;
  },

  countDocuments(filter = {}) {
    const conditions = [];
    const params = [];
    if (filter.normalizedEmail !== undefined) {
      conditions.push('normalized_email = ?');
      params.push(filter.normalizedEmail);
    }
    if (filter.status !== undefined) {
      conditions.push('status = ?');
      params.push(filter.status);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return getDatabase()
      .prepare(`SELECT COUNT(*) AS count FROM certificates ${where}`)
      .get(...params).count;
  },
};



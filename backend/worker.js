// ============================================================
// WORKER - HANYA API (TANPA HTML)
// ============================================================

let schemaReadyPromise;
const DEFAULT_MAIL_TTL_HOURS = 72;
const MAX_TEXT_LENGTH = 15000;
const MAX_HTML_LENGTH = 120000;
const ACCESS_COOKIE = "temp_mail_access";
const SESSION_TTL_SECONDS = 2592000;
const DEFAULT_USERNAME = "admin";

// ... (semua fungsi utilitas: parseMimePart, htmlToText, sanitizeHtml, dll)
// ... (semua fungsi database: getMailStats, cleanupExpiredEmails, dll)
// ... (semua fungsi keamanan: safeEqual, createSessionToken, verifySessionToken)

export default {
  async scheduled(event, env, ctx) {
    if (!env.DB) return;
    await ensureSchema(env);
    const removed = await cleanupExpiredEmails(env, Math.floor(Date.now() / 1000));
    console.log(`[cleanup] Menghapus ${removed} email kadaluarsa`);
  },

  async email(message, env) {
    // ... kode menerima email (SAMA SEPERTI SEBELUMNYA)
    // Proses email masuk, simpan ke D1 dan R2
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const host = getMailHost(env, request);
    const domains = getMailDomains(env, request);

    // CORS headers untuk frontend
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // OPTIONS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // ============================================================
    // API ENDPOINTS SAJA
    // ============================================================

    // 1. LOGIN
    if (url.pathname === "/api/login" && request.method === "POST") {
      // ... kode login
    }

    // 2. LOGOUT
    if (url.pathname === "/api/logout") {
      // ... kode logout
    }

    // 3. LIST EMAIL
    if (url.pathname === "/api/list") {
      const box = normalizeBox(url.searchParams.get("box") || "");
      if (!box) {
        return json({ box, host, emails: [], fetchedAt: formatWIBTime(new Date()) }, 200, corsHeaders);
      }

      const nowSeconds = Math.floor(Date.now() / 1000);
      const { results } = await env.DB.prepare(`
        SELECT id, box, sender AS "from", recipient AS "to", subject, created_at AS time
        FROM emails
        WHERE box = ? AND expires_at > ?
        ORDER BY created_at_ms DESC
        LIMIT 100
      `).bind(box, nowSeconds).all();

      const emails = (results || []).map(row => ({
        ...row,
        subject: normalizeSubject(String(row.subject || ""))
      }));

      const stats = await getMailStats(env);
      return json({ box, host, emails, fetchedAt: formatWIBTime(new Date()), stats }, 200, corsHeaders);
    }

    // 4. DETAIL EMAIL
    if (url.pathname === "/api/mail") {
      const box = normalizeBox(url.searchParams.get("box") || "");
      const id = String(url.searchParams.get("id") || "").replace(/[^a-z0-9-]/gi, "");
      if (!box || !id) {
        return json({ error: "Not Found" }, 404, corsHeaders);
      }

      const nowSeconds = Math.floor(Date.now() / 1000);
      const row = await env.DB.prepare(`
        SELECT id, box, sender AS "from", recipient AS "to", subject,
               content, html_content AS "htmlContent", r2_key AS "r2Key", created_at AS time
        FROM emails
        WHERE id = ? AND box = ? AND expires_at > ?
        LIMIT 1
      `).bind(id, box, nowSeconds).first();

      if (!row) {
        return json({ error: "Not Found" }, 404, corsHeaders);
      }

      let mail = { ...row, attachments: [] };

      if (env.MAIL_BUCKET && row.r2Key) {
        const object = await env.MAIL_BUCKET.get(row.r2Key);
        if (object) {
          const stored = await object.json();
          mail = {
            ...mail,
            content: stored.content || "",
            htmlContent: stored.htmlContent || "",
            attachments: Array.isArray(stored.attachments) ? stored.attachments : []
          };
        }
      }

      return json({ mail: normalizeStoredEmail(mail) }, 200, corsHeaders);
    }

    // 5. ATTACHMENT
    if (url.pathname === "/api/attachment") {
      // ... kode attachment (SAMA SEPERTI SEBELUMNYA)
    }

    // 6. STATS
    if (url.pathname === "/api/stats") {
      const stats = await getMailStats(env);
      return json(stats, 200, corsHeaders);
    }

    // 7. AKAR - Redirect ke frontend
    // Karena frontend sudah di Pages, redirect ke sana
    return Response.redirect('https://tess.therip4ldi.workers.dev', 302);
  }
};

// ============================================================
// FUNGSI UTILITY (DIPINDAHKAN DARI KODE LAMA)
// ============================================================
// ... semua fungsi dari worker.js yang lama
// parseMailDomains, getMailTtlSeconds, normalizeBox, getBoxFromPath,
// getBoxFromAddress, getMailHost, getMailDomains, escapeHTML,
// formatStorageSize, formatWIBTime, json, html (tidak dipakai),
// formatTtl, getAccessUsername, safeEqual, getSigningKey,
// signPayload, createSessionToken, verifySessionToken, getCookie,
// parseMimePart, splitHeadersAndBody, parseHeaders, getHeaderValue,
// inferLeadingBoundary, getHeaderParameter, splitMultipartBody,
// decodeBodyContent, decodeAttachmentBytes, decodeQuotedPrintableToBytes,
// binaryStringToBytes, bytesToBinaryString, decodeBytes, normalizeCharset,
// universalDecode, decodeMimeWord, normalizeSubject, htmlToText,
// normalizeStoredEmail, sanitizeHtmlEmail, safeFilename, getStatsDayKey,
// incrementMailStats, getMailStats, ensureSchema, ensureColumn,
// cleanupExpiredEmails

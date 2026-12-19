import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { MingSeekApiClient, decodeBase64ToBytes, toByteArray, FALLBACK_WEBP_BASE64 } = require("../content/api.js");

test("fallback WebP thumbnail has valid RIFF....WEBP magic bytes", () => {
  const bytes = decodeBase64ToBytes(FALLBACK_WEBP_BASE64);
  assert.ok(bytes.byteLength >= 12);
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString("ascii"), "RIFF");
  assert.equal(Buffer.from(bytes.subarray(8, 12)).toString("ascii"), "WEBP");
});

test("MingSeekApiClient completes testConnection, upload, job creation, polling, and downloads", async () => {
  let uploadedPdf = false;
  let uploadedThumb = false;
  let receivedJobPayload = null;
  let receivedAuth = "";

  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const url = req.url || "";

    if (url.startsWith("/v1/")) {
      receivedAuth = req.headers.authorization || "";
      if (receivedAuth !== "Bearer msk_test_token_1234567890abcdef") {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ detail: "invalid token" }));
        return;
      }
    }

    if (url === "/v1/me") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ user: { id: "u1", display_name: "Dr. Lin", email: "lin@uni.edu" } }));
      return;
    }
    if (url === "/v1/usage") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ available_credits: 320 }));
      return;
    }
    if (url === "/v1/llm-models") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify([{ id: "m1", display_name: "Qwen", credits_per_page: 1 }]));
      return;
    }
    if (url === "/v1/glossaries") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify([{ id: "g1", name: "Optics", status: "active", published_version: { id: "v1" } }]));
      return;
    }
    if (url === "/v1/uploads" && req.method === "POST") {
      const base = `http://127.0.0.1:${server.address().port}`;
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({
        document_id: "doc-1",
        upload_url: `${base}/cos/pdf`,
        upload_fields: { key: "k/source.pdf" },
        thumbnail_upload_url: `${base}/cos/thumb`,
        thumbnail_upload_fields: { key: "k/thumb.webp" },
      }));
      return;
    }
    if (url === "/cos/pdf" && req.method === "POST") {
      assert.ok(raw.includes(Buffer.from("%PDF-1.7")));
      uploadedPdf = true;
      res.writeHead(204);
      res.end();
      return;
    }
    if (url === "/cos/thumb" && req.method === "POST") {
      assert.ok(raw.includes(Buffer.from("WEBP")));
      uploadedThumb = true;
      res.writeHead(204);
      res.end();
      return;
    }
    if (url === "/v1/documents/doc-1/complete" && req.method === "POST") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "doc-1", page_count: 6, status: "uploaded" }));
      return;
    }
    if (url === "/v1/jobs" && req.method === "POST") {
      receivedJobPayload = JSON.parse(raw.toString("utf-8"));
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "job-1", status: "waiting", page_count: 6 }));
      return;
    }
    if (url === "/v1/jobs/job-1" && req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "job-1", status: "completed", progress_percent: 100 }));
      return;
    }
    if (url === "/v1/jobs/job-1/download" && req.method === "GET") {
      const base = `http://127.0.0.1:${server.address().port}`;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ url: `${base}/cos/result.pdf`, expires_in_seconds: 600 }));
      return;
    }
    if (url === "/cos/result.pdf") {
      res.writeHead(200, { "content-type": "application/pdf" });
      res.end(Buffer.from("%PDF-1.7\nMONO_RESULT"));
      return;
    }
    if (url === "/v1/jobs/job-1/comparison-download") {
      res.writeHead(200, { "content-type": "application/pdf" });
      res.end(Buffer.from("%PDF-1.7\nCOMPARISON_RESULT"));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const client = new MingSeekApiClient({
      serverUrl: `http://127.0.0.1:${server.address().port}`,
      apiToken: "msk_test_token_1234567890abcdef",
    });

    const info = await client.testConnection();
    assert.equal(info.user.display_name, "Dr. Lin");
    assert.equal(info.usage.available_credits, 320);
    assert.equal(info.models.length, 1);
    assert.equal(info.glossaries.length, 1);

    const { job } = await client.uploadPdfAndCreateJob({
      pdfBytes: new Uint8Array(Buffer.from("%PDF-1.7\nhello paper")),
      filename: "attention.pdf",
      sourceLanguage: "en",
      targetLanguage: "zh",
      llmModelId: "m1",
      glossaryId: "g1",
      translateImages: true,
    });
    assert.equal(uploadedPdf, true);
    assert.equal(uploadedThumb, true);
    assert.equal(job.id, "job-1");
    assert.equal(receivedJobPayload.document_id, "doc-1");
    assert.deepEqual(receivedJobPayload.glossary_ids, ["g1"]);

    const status = await client.getJob("job-1");
    assert.equal(status.status, "completed");

    const mono = await client.downloadTranslatedPdf("job-1");
    assert.equal(Buffer.from(mono).toString("utf-8"), "%PDF-1.7\nMONO_RESULT");

    const comp = await client.downloadComparisonPdf("job-1");
    assert.equal(Buffer.from(comp).toString("utf-8"), "%PDF-1.7\nCOMPARISON_RESULT");
  } finally {
    server.close();
  }
});


import vm from "node:vm";

test("toByteArray handles cross-realm Uint8Array from another JS compartment", () => {
  const foreignBytes = vm.runInNewContext("new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55])");
  assert.equal(foreignBytes instanceof Uint8Array, false);
  const converted = toByteArray(foreignBytes, Uint8Array);
  assert.ok(converted instanceof Uint8Array);
  assert.equal(converted.byteLength, 8);
  assert.equal(Buffer.from(converted).toString("ascii"), "%PDF-1.7");
});

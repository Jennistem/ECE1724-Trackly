import { useEffect, useRef, useState } from "react";

type Attachment = {
  id: number;
  jobId: number;
  filename: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

type JobAttachmentsProps = {
  jobId: number;
};

function JobAttachments({ jobId }: JobAttachmentsProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Load attachments for the current job.
  async function loadAttachments() {
    setLoading(true);

    try {
      const response = await fetch(`/api/attachments/jobs/${jobId}`, {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load attachments.");
      }

      setAttachments(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load attachments."
      );
    } finally {
      setLoading(false);
    }
  }

  // Reload attachments when the job ID changes.
  useEffect(() => {
    void loadAttachments();
  }, [jobId]);

  async function handleUpload(file: File) {
    setError("");
    setMessage("");

    // Validate file size and type before uploading.
    if (file.size > 5 * 1024 * 1024) {
      setError("File must be 5 MB or smaller.");
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (
    ![
        "pdf", "doc", "docx", "txt",
        "png", "jpg", "jpeg",
        "xlsx", "csv", "pptx"
    ].includes(extension || "")
    ) {
      setError("Unsupported file type.");
      return;
    }

    // Prepare the file for upload.
    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);

    try {
      const response = await fetch(`/api/attachments/jobs/${jobId}`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      setMessage("File uploaded successfully!");
      await loadAttachments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  // Download the attachment using a temporary URL.
  async function handleDownload(attachment: Attachment) {
    setError("");

    try {
      const response = await fetch(
        `/api/attachments/${attachment.id}/file`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Failed to download file.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = attachment.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  }

  // Open the attachment in a new browser tab.
  async function handlePreview(attachment: Attachment) {
    setError("");

    try {
      const response = await fetch(
        `/api/attachments/${attachment.id}/file?preview=true`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Failed to preview file.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const previewWindow = window.open(url, "_blank");

      if (!previewWindow) {
        setError("Please allow pop-ups to preview PDF files.");
      }

      // Keep the URL available while the browser opens the PDF.
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    }
  }

  // Ask for confirmation before deleting the attachment.
  async function handleDelete(attachment: Attachment) {
    const confirmed = window.confirm(
      `Delete "${attachment.filename}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(attachment.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/attachments/${attachment.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Failed to delete file.");
      }

      // Update the attachment list after successful deletion.
      setAttachments((previous) =>
        previous.filter((item) => item.id !== attachment.id)
      );
      setMessage("File deleted successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="trackly-card trackly-pad">
      <h2>Application attachments</h2>

      <p className="trackly-muted">
        Upload resumes, cover letters, and other documents.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.xlsx,.csv,.pptx"
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleUpload(file);
        }}
      />

      <button
        type="button"
        className="trackly-primary"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? "Uploading..." : "+ Upload File"}
      </button>

      <p className="trackly-muted">
        PDF, Word, TXT, Images, Excel, CSV, PPTX · Max 5 MB per file
      </p>

      {error && (
        <p className="trackly-account-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="trackly-account-success" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <p className="trackly-muted">Loading attachments...</p>
      ) : attachments.length === 0 ? (
        <p className="trackly-muted">No attachments uploaded yet.</p>
      ) : (
        <div style={{ marginTop: "16px" }}>
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid #e5e7eb",
              }}
            >
              <div style={{ fontWeight: 500, overflowWrap: "anywhere" }}>
                {attachment.filename}
              </div>

              <p className="trackly-muted">
                {(attachment.size / 1024).toFixed(1)} KB
              </p>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {/* Show the preview button for supported file types. */}
                {[
                "application/pdf",
                "image/png",
                "image/jpeg",
                "text/plain",
                ].includes(attachment.mimeType) && (
                  <button
                    type="button"
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void handlePreview(attachment)}
                  >
                    Preview
                  </button>
                )}

                <button
                  type="button"
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => void handleDownload(attachment)}
                >
                  Download
                </button>

                <button
                  type="button"
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={deletingId === attachment.id}
                  onClick={() => void handleDelete(attachment)}
                >
                  {deletingId === attachment.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default JobAttachments;
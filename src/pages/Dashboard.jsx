import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  FileText,
  Info,
  Plus,
  ShieldCheck,
  Star,
  X
} from "lucide-react";
import {
  appendAuditEntry,
  createDocumentRecord,
  createFileSummary,
  createSigningLink,
  loadDocuments,
  saveDocumentFile,
  saveDocuments
} from "../lib/storage";
import { supabase } from "../services/supabase";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

function getRejectionMessage(rejection) {
  const firstError = rejection?.errors?.[0];

  if (!firstError) {
    return "Please upload a PDF file under 25 MB.";
  }

  if (firstError.code === "file-invalid-type") {
    return "Only PDF files are allowed.";
  }

  if (firstError.code === "file-too-large") {
    return "File is too large. Maximum size is 25 MB.";
  }

  return firstError.message || "Please upload a valid PDF file under 25 MB.";
}

function Dashboard() {
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [isProceeding, setIsProceeding] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  const handleDrop = (acceptedFiles, fileRejections) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      setUploadError("");
      return;
    }

    if (fileRejections.length > 0) {
      setUploadError(getRejectionMessage(fileRejections[0]));
    }
  };

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxSize: MAX_FILE_SIZE,
    multiple: false,
    noClick: true,
    onDrop: handleDrop
  });

  const handleProceedToSignature = async () => {
    if (!selectedFile) {
      return;
    }

    setIsProceeding(true);

    const summary = createFileSummary(selectedFile);
    const title = summary.name.replace(/\.pdf$/i, "") || "Uploaded PDF";
    const shareToken = createSigningLink();
    const documentRecord = {
      ...createDocumentRecord({
        title,
        ownerEmail: "",
        recipientEmail: "",
        fileName: summary.name,
        fileType: selectedFile.type || "application/pdf",
        fileSize: selectedFile.size,
        signingOrder: "Single signer"
      }),
      shareToken
    };
    const signedDocument = appendAuditEntry(
      {
        ...documentRecord,
        fileStored: true
      },
      "Signing link generated",
      `${summary.name} is ready for signature capture.`,
      "Uploader"
    );

    await saveDocumentFile(signedDocument.id, selectedFile);
    saveDocuments([signedDocument, ...loadDocuments()]);
    navigate(`/sign/${shareToken}`);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setUploadError("");
    setInputKey((currentValue) => currentValue + 1);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/", { replace: true });
  };

  const fileSummary = selectedFile ? createFileSummary(selectedFile) : null;

  return (
    <main className="upload-shell">
      <header className="upload-nav">
        <a className="upload-brand" href="/dashboard" aria-label="SignFlow dashboard">
          <img src="/signflow-logo.svg" alt="SignFlow" />
        </a>

        <p className="upload-nav__tagline">Create your own digital signature</p>

        <button className="upload-logout-button" type="button" onClick={handleLogout}>
          Log out
        </button>
      </header>

      <section className="upload-stage">
        <motion.article
          className="upload-card"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="upload-card__header">
            <div className="upload-rating" aria-label="Rated 4.9 out of 5">
              <span className="upload-rating__stars" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} size={28} fill="currentColor" strokeWidth={0} />
                ))}
              </span>
              <span>4.9 (10,000+ <a href="/dashboard">Reviews</a>)</span>
            </div>

            <h1>100% Free &amp; Private: Sign PDF locally on your device. No sign-up, no files uploaded</h1>
          </div>

          <AnimatePresence mode="wait">
            {!selectedFile ? (
              <motion.div
                key="dropzone"
                className={`upload-dropzone ${isDragActive ? "upload-dropzone--active" : ""}`}
                {...getRootProps({
                  role: "button",
                  "aria-label": "Upload PDF file",
                  "aria-describedby": "upload-help upload-security",
                  onClick: (event) => event.stopPropagation()
                })} 
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.25 }}
              >
                <input key={inputKey} {...getInputProps()} />

                <div className="upload-dropzone__content">
                  <button className="upload-pill-button" type="button" onClick={open} aria-label="Select PDF file">
                    <Plus className="upload-pill-button__icon" aria-hidden="true" />
                    <span>Select PDF File</span>
                  </button>

                  <p id="upload-help" className="upload-dropzone__copy">
                    Or drop it here.
                  </p>

                  <p className="upload-dropzone__hint">
                    Accepts PDF files up to 25 MB.
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="preview"
                className="upload-preview"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.25 }}
              >
                <div className="upload-preview__icon">
                  <FileText aria-hidden="true" />
                </div>

                <div className="upload-preview__body">
                  <div className="upload-preview__meta">
                    <div>
                      <span className="upload-preview__label">Selected file</span>
                      <h2>{fileSummary.name}</h2>
                    </div>

                    <span className="upload-status-badge">Ready to Sign</span>
                  </div>

                  <p className="upload-preview__details">
                    {fileSummary.size} PDF file ready for the signing workflow.
                  </p>

                  <div className="upload-preview__actions">
                    <button
                      className="upload-remove-button"
                      type="button"
                      onClick={handleRemoveFile}
                      aria-label="Remove selected PDF file"
                    >
                      <X aria-hidden="true" />
                      <span>Remove File</span>
                    </button>

                    <button
                      className="button button--primary upload-proceed-button"
                      type="button"
                      onClick={handleProceedToSignature}
                      disabled={isProceeding}
                    >
                      <ArrowRight aria-hidden="true" />
                      <span>{isProceeding ? "Preparing..." : "Proceed to Signature"}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {uploadError ? <div className="upload-error">{uploadError}</div> : null}

          <div id="upload-security" className="upload-security">
            <div className="upload-security__icon">
              <ShieldCheck aria-hidden="true" />
            </div>
            <p>
              Your files remain private and will be processed locally in your browser.
            </p>
            <Info className="upload-security__info" aria-hidden="true" />
          </div>

          <p className="upload-learn-more">
            Learn more about <a href="/dashboard">why PDFgear is free</a>. Still have questions? Feel free to{" "}
            <a href="/dashboard">contact us</a>.
          </p>
        </motion.article>
      </section>
    </main>
  );
}

export default Dashboard;

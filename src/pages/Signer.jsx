import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Check,
  Circle,
  FileText,
  FolderOpen,
  ImagePlus,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Save,
  Slash,
  Square,
  Stamp,
  Type,
  X
} from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Document, Page, pdfjs } from "react-pdf";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  createFileSummary,
  findDocumentByToken,
  loadDocumentFile,
  loadDocuments
} from "../lib/storage";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const SIGNATURE_COLORS = ["#000000", "#0f70d7", "#168a4a", "#a71f1f"];

function createId(prefix) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function downloadBlob(blob, fileName) {
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = downloadUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(downloadUrl);
}

function dataUrlToBytes(dataUrl) {
  const base64Value = dataUrl.split(",")[1];
  const binaryValue = window.atob(base64Value);
  const bytes = new Uint8Array(binaryValue.length);

  for (let index = 0; index < binaryValue.length; index += 1) {
    bytes[index] = binaryValue.charCodeAt(index);
  }

  return bytes;
}

function hexToRgbColor(hexValue = "#000000") {
  const normalizedValue = hexValue.replace("#", "");
  const red = parseInt(normalizedValue.slice(0, 2), 16) / 255;
  const green = parseInt(normalizedValue.slice(2, 4), 16) / 255;
  const blue = parseInt(normalizedValue.slice(4, 6), 16) / 255;

  return rgb(red, green, blue);
}

function getAnnotationDefaults(type) {
  if (type === "signature") {
    return { text: "", width: 220, height: 82 };
  }

  if (type === "stamp") {
    return { text: "SIGNED", width: 118, height: 42 };
  }

  if (type === "text") {
    return { text: "Add text", width: 150, height: 40 };
  }

  if (type === "line") {
    return { text: "", width: 124, height: 24 };
  }

  return { text: "", width: 52, height: 52 };
}

function SignatureDialog({ onCancel, onConfirm }) {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const drawingRef = useRef(false);
  const [activeTab, setActiveTab] = useState("draw");
  const [color, setColor] = useState("#000000");
  const [typedValue, setTypedValue] = useState("");
  const [uploadedDataUrl, setUploadedDataUrl] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const context = canvas.getContext("2d");

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    context.scale(ratio, ratio);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 4;
    context.strokeStyle = "#000000";
  }, []);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");

    if (context) {
      context.strokeStyle = color;
    }
  }, [color]);

  const getCanvasPoint = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();

    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  };

  const startDrawing = (event) => {
    const context = canvasRef.current.getContext("2d");
    const point = getCanvasPoint(event);

    drawingRef.current = true;
    context.beginPath();
    context.moveTo(point.x, point.y);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const draw = (event) => {
    if (!drawingRef.current) {
      return;
    }

    const context = canvasRef.current.getContext("2d");
    const point = getCanvasPoint(event);

    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const stopDrawing = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();

    context.clearRect(0, 0, rect.width, rect.height);
  };

  const handleUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setUploadedDataUrl(String(reader.result || ""));
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const confirmSignature = () => {
    if (activeTab === "draw") {
      onConfirm({
        dataUrl: canvasRef.current.toDataURL("image/png"),
        color,
        width: 220,
        height: 82
      });
      return;
    }

    if (activeTab === "type") {
      onConfirm({
        text: typedValue.trim() || "Signature",
        color,
        width: 220,
        height: 64
      });
      return;
    }

    if (uploadedDataUrl) {
      onConfirm({
        dataUrl: uploadedDataUrl,
        color,
        width: 220,
        height: 82
      });
    }
  };

  return (
    <div className="signature-modal-backdrop" role="presentation">
      <section className="signature-modal" role="dialog" aria-modal="true" aria-labelledby="signature-modal-title">
        <header className="signature-modal__header">
          <h2 id="signature-modal-title">Signature</h2>
          <button type="button" onClick={onCancel} aria-label="Close signature dialog">
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="signature-modal__tabs">
          {[
            ["draw", PenLine, "Draw"],
            ["type", Type, "Type"],
            ["upload", ImagePlus, "Upload image"]
          ].map(([tab, Icon, label]) => (
            <button
              className={activeTab === tab ? "signature-modal__tab signature-modal__tab--active" : "signature-modal__tab"}
              type="button"
              key={tab}
              onClick={() => setActiveTab(tab)}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="signature-modal__tools">
          <button type="button" onClick={clearCanvas} disabled={activeTab !== "draw"} aria-label="Undo signature">
            <RotateCcw aria-hidden="true" />
          </button>
          <button type="button" onClick={clearCanvas} disabled={activeTab !== "draw"} aria-label="Redo signature">
            <RotateCw aria-hidden="true" />
          </button>

          <label className="signature-color-picker">
            <span style={{ backgroundColor: color }} />
            <select value={color} onChange={(event) => setColor(event.target.value)} aria-label="Signature color">
              {SIGNATURE_COLORS.map((signatureColor) => (
                <option key={signatureColor} value={signatureColor}>
                  {signatureColor}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="signature-modal__body">
          {activeTab === "draw" ? (
            <>
              <button className="signature-modal__clear" type="button" onClick={clearCanvas}>
                Clear
              </button>
              <span className="signature-modal__placeholder">Draw your signature here</span>
              <canvas
                ref={canvasRef}
                onPointerDown={startDrawing}
                onPointerMove={draw}
                onPointerUp={stopDrawing}
                onPointerLeave={stopDrawing}
              />
            </>
          ) : null}

          {activeTab === "type" ? (
            <input
              className="signature-modal__type-input"
              type="text"
              value={typedValue}
              onChange={(event) => setTypedValue(event.target.value)}
              placeholder="Type your signature"
              style={{ color }}
              autoFocus
            />
          ) : null}

          {activeTab === "upload" ? (
            <div className="signature-modal__upload">
              <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" hidden onChange={handleUpload} />
              {uploadedDataUrl ? <img src={uploadedDataUrl} alt="Uploaded signature preview" /> : null}
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <ImagePlus aria-hidden="true" />
                <span>Choose signature image</span>
              </button>
            </div>
          ) : null}
        </div>

        <footer className="signature-modal__footer">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="button" onClick={confirmSignature}>OK</button>
        </footer>
      </section>
    </div>
  );
}

function Signer() {
  const { token } = useParams();
  const navigate = useNavigate();
  const documents = useMemo(() => loadDocuments(), []);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const dragRef = useRef(null);

  const [selectedTool, setSelectedTool] = useState("select");
  const [selectedId, setSelectedId] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [zoom, setZoom] = useState(100);
  const [documentName, setDocumentName] = useState("");
  const [documentFile, setDocumentFile] = useState(null);
  const [documentUrl, setDocumentUrl] = useState("");
  const [numPages, setNumPages] = useState(1);
  const [pageRatios, setPageRatios] = useState({});
  const [activePageNumber, setActivePageNumber] = useState(1);
  const [saving, setSaving] = useState(false);
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);

  const documentRecord = useMemo(
    () => findDocumentByToken(documents, token),
    [documents, token]
  );

  const fileSummary = createFileSummary({
    name: documentName || documentRecord?.fileName,
    type: documentRecord?.fileType,
    size: documentRecord?.fileSize
  });

  useEffect(() => {
    let isActive = true;
    let nextUrl = "";

    async function loadStoredFile() {
      if (!documentRecord?.id) {
        return;
      }

      const file = await loadDocumentFile(documentRecord.id);

      if (!isActive || !file) {
        return;
      }

      nextUrl = URL.createObjectURL(file);
      setDocumentFile(file);
      setDocumentUrl(nextUrl);
    }

    loadStoredFile();

    return () => {
      isActive = false;

      if (nextUrl) {
        URL.revokeObjectURL(nextUrl);
      }
    };
  }, [documentRecord?.id]);

  const commitAnnotations = (updater) => {
    setRedoStack([]);
    setAnnotations((currentAnnotations) => updater(currentAnnotations));
  };

  const addAnnotation = (type, position = { x: 50, y: 50 }, extra = {}) => {
    const defaults = getAnnotationDefaults(type);

    commitAnnotations((currentAnnotations) => [
      ...currentAnnotations,
      {
        id: createId("annotation"),
        type,
        pageNumber: activePageNumber,
        x: position.x,
        y: position.y,
        color: "#000000",
        ...defaults,
        ...extra
      }
    ]);
  };

  const selectTool = (tool) => {
    setSelectedTool(tool);

    if (tool === "signature") {
      setSignatureDialogOpen(true);
      return;
    }

    if (["stamp", "text", "check", "cross", "circle", "square", "line"].includes(tool)) {
      addAnnotation(tool);
    }

    if (tool === "image") {
      imageInputRef.current?.click();
    }
  };

  const handleOpenFile = (event) => {
    const file = event.target.files?.[0];

    if (file) {
      setDocumentName(file.name);
    }
  };

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      addAnnotation("image", { x: 56, y: 58 }, {
        dataUrl: String(reader.result || ""),
        width: 150,
        height: 100
      });
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleUndo = () => {
    setAnnotations((currentAnnotations) => {
      if (currentAnnotations.length === 0) {
        return currentAnnotations;
      }

      const nextAnnotations = currentAnnotations.slice(0, -1);
      const removedAnnotation = currentAnnotations.at(-1);

      setRedoStack((currentRedoStack) => [removedAnnotation, ...currentRedoStack]);
      setSelectedId(null);
      return nextAnnotations;
    });
  };

  const handleRedo = () => {
    setRedoStack((currentRedoStack) => {
      if (currentRedoStack.length === 0) {
        return currentRedoStack;
      }

      const [nextAnnotation, ...remainingAnnotations] = currentRedoStack;
      setAnnotations((currentAnnotations) => [...currentAnnotations, nextAnnotation]);
      return remainingAnnotations;
    });
  };

  const handleDeleteSelected = () => {
    if (!selectedId) {
      return;
    }

    commitAnnotations((currentAnnotations) =>
      currentAnnotations.filter((annotation) => annotation.id !== selectedId)
    );
    setSelectedId(null);
  };

  const handlePageClick = (event, pageNumber) => {
    if (!["stamp", "text", "check", "cross", "circle", "square", "line"].includes(selectedTool)) {
      return;
    }

    if (event.target.closest(".editor-annotation")) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    setActivePageNumber(pageNumber);
    addAnnotation(selectedTool, { x, y }, { pageNumber });
  };

  const handleSignatureConfirm = (signature) => {
    addAnnotation("signature", { x: 50, y: 50 }, {
      ...signature,
      text: signature.text || "",
      color: signature.color || "#000000"
    });
    setSignatureDialogOpen(false);
    setSelectedTool("select");
  };

  const startDrag = (event, annotation) => {
    event.stopPropagation();
    setSelectedId(annotation.id);
    dragRef.current = {
      id: annotation.id,
      startX: event.clientX,
      startY: event.clientY,
      originalX: annotation.x,
      originalY: annotation.y
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const dragAnnotation = (event) => {
    if (!dragRef.current) {
      return;
    }

    const page = event.currentTarget.closest(".editor-page");
    const rect = page.getBoundingClientRect();
    const nextX = dragRef.current.originalX + ((event.clientX - dragRef.current.startX) / rect.width) * 100;
    const nextY = dragRef.current.originalY + ((event.clientY - dragRef.current.startY) / rect.height) * 100;

    setAnnotations((currentAnnotations) =>
      currentAnnotations.map((annotation) =>
        annotation.id === dragRef.current.id
          ? {
              ...annotation,
              x: Math.min(96, Math.max(4, nextX)),
              y: Math.min(96, Math.max(4, nextY))
            }
          : annotation
      )
    );
  };

  const stopDrag = () => {
    dragRef.current = null;
  };

  const editAnnotation = (annotation) => {
    if (!["signature", "stamp", "text"].includes(annotation.type) || annotation.dataUrl) {
      return;
    }

    const nextText = window.prompt("Edit text", annotation.text);

    if (!nextText) {
      return;
    }

    commitAnnotations((currentAnnotations) =>
      currentAnnotations.map((currentAnnotation) =>
        currentAnnotation.id === annotation.id
          ? { ...currentAnnotation, text: nextText }
          : currentAnnotation
      )
    );
  };

  const savePdf = async () => {
    setSaving(true);

    const pdfDocument = documentFile
      ? await PDFDocument.load(await documentFile.arrayBuffer())
      : await PDFDocument.create();
    const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
    const bodyFont = await pdfDocument.embedFont(StandardFonts.Helvetica);

    for (const annotation of annotations) {
      const pageIndex = Math.max(0, Math.min(pdfDocument.getPageCount() - 1, (annotation.pageNumber || 1) - 1));
      const page = pdfDocument.getPageCount() > 0
        ? pdfDocument.getPage(pageIndex)
        : pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      const { width: pdfWidth, height: pdfHeight } = page.getSize();
      const x = (annotation.x / 100) * pdfWidth;
      const y = pdfHeight - (annotation.y / 100) * pdfHeight;
      const annotationColor = hexToRgbColor(annotation.color);

      if (annotation.type === "signature") {
        if (annotation.dataUrl) {
          const imageBytes = dataUrlToBytes(annotation.dataUrl);
          const image = annotation.dataUrl.startsWith("data:image/png")
            ? await pdfDocument.embedPng(imageBytes)
            : await pdfDocument.embedJpg(imageBytes);
          const dimensions = image.scaleToFit((annotation.width / PAGE_WIDTH) * pdfWidth, (annotation.height / PAGE_HEIGHT) * pdfHeight);

          page.drawImage(image, {
            x,
            y: y - dimensions.height,
            width: dimensions.width,
            height: dimensions.height
          });
        } else {
          page.drawText(annotation.text || "Signature", {
            x,
            y,
            size: 28,
            font: titleFont,
            color: annotationColor
          });
        }
      } else if (annotation.type === "stamp") {
        page.drawRectangle({
          x,
          y: y - 24,
          width: 92,
          height: 34,
          borderColor: rgb(0.1, 0.46, 0.86),
          borderWidth: 2
        });
        page.drawText(annotation.text || "SIGNED", {
          x: x + 11,
          y: y - 14,
          size: 13,
          font: titleFont,
          color: rgb(0.1, 0.46, 0.86)
        });
      } else if (annotation.type === "text") {
        page.drawText(annotation.text || "Text", {
          x,
          y,
          size: 13,
          font: bodyFont,
          color: annotationColor
        });
      } else if (annotation.type === "check") {
        page.drawLine({
          start: { x, y },
          end: { x: x + 8, y: y - 10 },
          thickness: 2,
          color: rgb(0.03, 0.48, 0.22)
        });
        page.drawLine({
          start: { x: x + 8, y: y - 10 },
          end: { x: x + 24, y: y + 14 },
          thickness: 2,
          color: rgb(0.03, 0.48, 0.22)
        });
      } else if (annotation.type === "cross") {
        page.drawText("X", { x, y, size: 20, font: titleFont, color: rgb(0.68, 0.12, 0.12) });
      } else if (annotation.type === "circle") {
        page.drawEllipse({
          x,
          y,
          xScale: 18,
          yScale: 18,
          borderColor: rgb(0.02, 0.02, 0.02),
          borderWidth: 1.5
        });
      } else if (annotation.type === "square") {
        page.drawRectangle({
          x,
          y,
          width: 34,
          height: 34,
          borderColor: rgb(0.02, 0.02, 0.02),
          borderWidth: 1.5
        });
      } else if (annotation.type === "line") {
        page.drawLine({
          start: { x, y },
          end: { x: x + 86, y },
          thickness: 1.5,
          color: rgb(0.02, 0.02, 0.02)
        });
      } else if (annotation.type === "image" && annotation.dataUrl) {
        const imageBytes = dataUrlToBytes(annotation.dataUrl);
        const image = annotation.dataUrl.startsWith("data:image/png")
          ? await pdfDocument.embedPng(imageBytes)
          : await pdfDocument.embedJpg(imageBytes);
        const dimensions = image.scaleToFit(120, 80);

        page.drawImage(image, {
          x,
          y: y - dimensions.height,
          width: dimensions.width,
          height: dimensions.height
        });
      }
    }

    const pdfBytes = await pdfDocument.save();
    const fileName = `${documentRecord.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-signflow.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), fileName);
    setSaving(false);
  };

  const renderAnnotation = (annotation) => {
    const style = {
      left: `${annotation.x}%`,
      top: `${annotation.y}%`,
      width: annotation.width,
      height: annotation.height
    };

    return (
      <button
        className={`editor-annotation editor-annotation--${annotation.type} ${
          selectedId === annotation.id ? "editor-annotation--selected" : ""
        }`}
        key={annotation.id}
        style={style}
        type="button"
        onDoubleClick={() => editAnnotation(annotation)}
        onPointerDown={(event) => startDrag(event, annotation)}
        onPointerMove={dragAnnotation}
        onPointerUp={stopDrag}
      >
        {annotation.type === "image" ? (
          <img src={annotation.dataUrl} alt="Uploaded annotation" />
        ) : annotation.type === "signature" && annotation.dataUrl ? (
          <img src={annotation.dataUrl} alt="Signature" />
        ) : annotation.type === "check" ? (
          <Check aria-hidden="true" />
        ) : annotation.type === "cross" ? (
          <X aria-hidden="true" />
        ) : annotation.type === "circle" ? (
          <span className="editor-shape editor-shape--circle" />
        ) : annotation.type === "square" ? (
          <span className="editor-shape editor-shape--square" />
        ) : annotation.type === "line" ? (
          <span className="editor-shape editor-shape--line" />
        ) : (
          <span style={{ color: annotation.color }}>{annotation.text}</span>
        )}
      </button>
    );
  };

  if (!documentRecord) {
    return (
      <main className="signer-page">
        <section className="panel signer-card">
          <span className="eyebrow">Signing link</span>
          <h1>Invalid or expired link</h1>
          <p>The signing token was not found in the current workspace.</p>
          <button className="button button--primary" type="button" onClick={() => navigate("/dashboard")}>
            Back to dashboard
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="signer-page signer-page--editor">
      <section className="editor-shell" aria-label="PDF signing editor">
        <header className="editor-toolbar">
          <div className="editor-file-chip">
            <FileText aria-hidden="true" />
            <strong>{documentRecord.ownerEmail || "SignFlow"}</strong>
          </div>

          <input ref={fileInputRef} type="file" accept="application/pdf" hidden onChange={handleOpenFile} />
          <input ref={imageInputRef} type="file" accept="image/png,image/jpeg" hidden onChange={handleImageUpload} />

          <button type="button" onClick={() => fileInputRef.current?.click()}>
            <FolderOpen aria-hidden="true" />
            <span>Open</span>
          </button>
          <button type="button" onClick={() => window.print()}>
            <Printer aria-hidden="true" />
            <span>Print</span>
          </button>
          <button type="button" onClick={handleUndo} disabled={annotations.length === 0} aria-label="Undo">
            <RotateCcw aria-hidden="true" />
          </button>
          <button type="button" onClick={handleRedo} disabled={redoStack.length === 0} aria-label="Redo">
            <RotateCw aria-hidden="true" />
          </button>

          <div className="editor-tool-group">
            {[
              ["select", MousePointer2, "Select"],
              ["signature", PenLine, "Signature"],
              ["stamp", Stamp, "Stamp"],
              ["text", Type, "Text"],
              ["image", ImagePlus, "Image"]
            ].map(([tool, Icon, label]) => (
              <button
                className={selectedTool === tool ? "editor-tool--active" : ""}
                type="button"
                key={tool}
                onClick={() => selectTool(tool)}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="editor-shape-tools">
            <button type="button" onClick={() => selectTool("line")} aria-label="Add line">
              <Slash aria-hidden="true" />
            </button>
            <button type="button" onClick={() => selectTool("square")} aria-label="Add square">
              <Square aria-hidden="true" />
            </button>
            <button type="button" onClick={() => selectTool("circle")} aria-label="Add circle">
              <Circle aria-hidden="true" />
            </button>
            <button type="button" onClick={() => selectTool("check")} aria-label="Add check mark">
              <Check aria-hidden="true" />
            </button>
            <button type="button" onClick={() => selectTool("cross")} aria-label="Add cross mark">
              <X aria-hidden="true" />
            </button>
          </div>

          <button type="button" onClick={handleDeleteSelected} disabled={!selectedId} aria-label="Delete selected">
            <X aria-hidden="true" />
          </button>

          <button className="editor-save-button" type="button" onClick={savePdf} disabled={saving}>
            <Save aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save PDF"}</span>
          </button>
        </header>

        <div className="editor-workspace">
          <aside className="editor-thumbnails" aria-label="Page thumbnails">
            {documentUrl ? (
              <Document
                file={documentUrl}
                loading={<div className="editor-thumbnail__page" />}
                onLoadSuccess={({ numPages: loadedPages }) => setNumPages(loadedPages)}
              >
                {Array.from({ length: numPages }, (_item, index) => {
                  const pageNumber = index + 1;

                  return (
                    <button
                      className={`editor-thumbnail ${activePageNumber === pageNumber ? "editor-thumbnail--active" : ""}`}
                      type="button"
                      key={pageNumber}
                      onClick={() => setActivePageNumber(pageNumber)}
                    >
                      <Page pageNumber={pageNumber} width={132} renderTextLayer={false} renderAnnotationLayer={false} />
                      <span>{pageNumber}</span>
                    </button>
                  );
                })}
              </Document>
            ) : (
              <div className="editor-thumbnail">
                <div className="editor-thumbnail__page">
                  <strong>{documentRecord.title}</strong>
                  <span>{fileSummary.name}</span>
                  <small>SignFlow</small>
                </div>
                <span>1</span>
              </div>
            )}
          </aside>

          <div className="editor-canvas-stage">
            {documentUrl ? (
              <Document
                file={documentUrl}
                loading={<div className="editor-page__loading">Loading PDF...</div>}
                onLoadSuccess={({ numPages: loadedPages }) => setNumPages(loadedPages)}
              >
                {Array.from({ length: numPages }, (_item, index) => {
                  const pageNumber = index + 1;
                  const pageRatio = pageRatios[pageNumber] || PAGE_HEIGHT / PAGE_WIDTH;

                  return (
                    <article
                      className="editor-page"
                      key={pageNumber}
                      onClick={(event) => handlePageClick(event, pageNumber)}
                      onPointerDown={() => setActivePageNumber(pageNumber)}
                      style={{
                        width: PAGE_WIDTH * (zoom / 100),
                        height: PAGE_WIDTH * pageRatio * (zoom / 100)
                      }}
                    >
                      <Page
                        pageNumber={pageNumber}
                        width={PAGE_WIDTH * (zoom / 100)}
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
                        onLoadSuccess={(page) => {
                          const viewport = page.getViewport({ scale: 1 });

                          setPageRatios((currentRatios) => ({
                            ...currentRatios,
                            [pageNumber]: viewport.height / viewport.width
                          }));
                        }}
                      />

                      {annotations
                        .filter((annotation) => (annotation.pageNumber || 1) === pageNumber)
                        .map(renderAnnotation)}
                    </article>
                  );
                })}
              </Document>
            ) : (
              <article
                className="editor-page"
                onClick={(event) => handlePageClick(event, 1)}
                style={{
                  width: PAGE_WIDTH * (zoom / 100),
                  height: PAGE_HEIGHT * (zoom / 100)
                }}
              >
                <div className="editor-page__content">
                  <div className="editor-page__header">
                    <h2>{documentRecord.title}</h2>
                    <span>{fileSummary.name}</span>
                  </div>
                  <div className="editor-page__line" />
                  <h3>Document Signing Workspace</h3>
                  <p>The uploaded PDF could not be loaded from this browser workspace.</p>
                </div>
                {annotations.filter((annotation) => (annotation.pageNumber || 1) === 1).map(renderAnnotation)}
              </article>
            )}

            <div className="editor-floating-controls">
              <button type="button" onClick={() => setZoom((currentZoom) => Math.max(60, currentZoom - 10))}>
                <Minus aria-hidden="true" />
              </button>
              <strong>{zoom}%</strong>
              <button type="button" onClick={() => setZoom((currentZoom) => Math.min(150, currentZoom + 10))}>
                <Plus aria-hidden="true" />
              </button>
              <span>{activePageNumber} / {numPages}</span>
            </div>
          </div>
        </div>
      </section>

      {signatureDialogOpen ? (
        <SignatureDialog onCancel={() => setSignatureDialogOpen(false)} onConfirm={handleSignatureConfirm} />
      ) : null}
    </main>
  );
}

export default Signer;

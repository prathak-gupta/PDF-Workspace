"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function SignPdf() {
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null)
  const [signatureDataUrl, setSignatureDataUrl] = useState(null)
  const [signatureMode, setSignatureMode] = useState("draw") // draw, upload, type
  const [isSigning, setIsSigning] = useState(false)
  const [message, setMessage] = useState("")
  const [pdfUrl, setPdfUrl] = useState(null)
  const [dragActivePdf, setDragActivePdf] = useState(false)
  const [pages, setPages] = useState([])
  const [selectedPage, setSelectedPage] = useState(0)
  const [pageImage, setPageImage] = useState(null)
  const [isLoadingPage, setIsLoadingPage] = useState(false)
  
  // Signature position on PDF
  const [signaturePosition, setSignaturePosition] = useState({ x: 100, y: 100 })
  const [signatureSize, setSignatureSize] = useState({ width: 150, height: 75 })
  const [isDragging, setIsDragging] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  
  // Draw signature states
  const [isDrawingSignature, setIsDrawingSignature] = useState(false)
  const [penColor, setPenColor] = useState("#000000")
  const [penWidth, setPenWidth] = useState(3)
  
  // Type signature states
  const [typedName, setTypedName] = useState("")
  const [signatureFont, setSignatureFont] = useState("'Brush Script MT', cursive")
  
  const signatureCanvasRef = useRef(null)
  const previewCanvasRef = useRef(null)
  const previewContainerRef = useRef(null)

  // Draw signature canvas initialization
  useEffect(() => {
    if (signatureMode === "draw" && signatureCanvasRef.current) {
      const canvas = signatureCanvasRef.current
      const ctx = canvas.getContext("2d")
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.strokeStyle = penColor
      ctx.lineWidth = penWidth
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
    }
  }, [signatureMode])

  // Update preview canvas with page image and signature
  const renderPreview = useCallback(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !pageImage) return

    const ctx = canvas.getContext("2d")
    
    const img = new Image()
    img.onload = () => {
      // Set canvas size to match image (scaled down for display)
      const maxWidth = 600
      const scale = Math.min(1, maxWidth / img.width)
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      
      // Draw signature if available
      if (signatureDataUrl) {
        const sigImg = new Image()
        sigImg.onload = () => {
          // Draw signature border
          ctx.strokeStyle = "#8b5cf6"
          ctx.lineWidth = 2
          ctx.setLineDash([5, 5])
          ctx.strokeRect(
            signaturePosition.x * scale,
            signaturePosition.y * scale,
            signatureSize.width * scale,
            signatureSize.height * scale
          )
          ctx.setLineDash([])
          
          // Draw signature image
          ctx.drawImage(
            sigImg,
            signaturePosition.x * scale,
            signaturePosition.y * scale,
            signatureSize.width * scale,
            signatureSize.height * scale
          )
        }
        sigImg.src = signatureDataUrl
      }
    }
    img.src = pageImage
  }, [pageImage, signatureDataUrl, signaturePosition, signatureSize])

  useEffect(() => {
    renderPreview()
  }, [renderPreview])

  const handlePdfChange = async (e) => {
    const file = e.target.files?.[0]
    if (file && file.type === "application/pdf") {
      setPdfFile(file)
      setPdfPreviewUrl(URL.createObjectURL(file))
      setPdfUrl(null)
      setMessage("")
      await loadPdfPages(file)
    }
  }

  const handleDropPdf = async (e) => {
    e.preventDefault()
    setDragActivePdf(false)
    const file = e.dataTransfer.files[0]
    if (file && file.type === "application/pdf") {
      setPdfFile(file)
      setPdfPreviewUrl(URL.createObjectURL(file))
      setPdfUrl(null)
      setMessage("")
      await loadPdfPages(file)
    }
  }

  const loadPdfPages = async (file) => {
    const formData = new FormData()
    formData.append("file", file)

    try {
      const res = await fetch("http://139.59.8.58/api/get-pdf-pages", {
        method: "POST",
        body: formData
      })

      if (res.ok) {
        const data = await res.json()
        setPages(data.pages || [])
        // Default to last page for signature
        const lastPage = (data.pages?.length || 1) - 1
        setSelectedPage(lastPage)
        await loadPageImage(lastPage, file)
      }
    } catch (err) {
      console.error("Error loading PDF pages:", err)
    }
  }

  const loadPageImage = async (pageNum, file = pdfFile) => {
    if (!file) return
    setIsLoadingPage(true)
    
    const formData = new FormData()
    formData.append("file", file)
    formData.append("page_number", pageNum.toString())
    formData.append("dpi", "100")

    try {
      const res = await fetch("http://139.59.8.58/api/get-page-image", {
        method: "POST",
        body: formData
      })

      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        setPageImage(url)
        setSelectedPage(pageNum)
      }
    } catch (err) {
      console.error("Error loading page image:", err)
    } finally {
      setIsLoadingPage(false)
    }
  }

  // Signature drawing handlers
  const handleSignatureMouseDown = (e) => {
    if (signatureMode !== "draw") return
    setIsDrawingSignature(true)
    const canvas = signatureCanvasRef.current
    const ctx = canvas.getContext("2d")
    const rect = canvas.getBoundingClientRect()
    ctx.beginPath()
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top)
  }

  const handleSignatureMouseMove = (e) => {
    if (!isDrawingSignature || signatureMode !== "draw") return
    const canvas = signatureCanvasRef.current
    const ctx = canvas.getContext("2d")
    const rect = canvas.getBoundingClientRect()
    ctx.strokeStyle = penColor
    ctx.lineWidth = penWidth
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top)
    ctx.stroke()
  }

  const handleSignatureMouseUp = () => {
    if (isDrawingSignature) {
      setIsDrawingSignature(false)
      saveSignatureFromCanvas()
    }
  }

  const saveSignatureFromCanvas = () => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    
    // Create a trimmed version of the signature
    const ctx = canvas.getContext("2d")
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const pixels = imageData.data
    
    // Find bounding box of non-white pixels
    let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const idx = (y * canvas.width + x) * 4
        // Check if pixel is not white
        if (pixels[idx] < 250 || pixels[idx + 1] < 250 || pixels[idx + 2] < 250) {
          minX = Math.min(minX, x)
          minY = Math.min(minY, y)
          maxX = Math.max(maxX, x)
          maxY = Math.max(maxY, y)
        }
      }
    }
    
    // If signature exists, create trimmed version with padding
    if (maxX > minX && maxY > minY) {
      const padding = 10
      const trimmedCanvas = document.createElement("canvas")
      trimmedCanvas.width = maxX - minX + padding * 2
      trimmedCanvas.height = maxY - minY + padding * 2
      const trimmedCtx = trimmedCanvas.getContext("2d")
      trimmedCtx.fillStyle = "#ffffff"
      trimmedCtx.fillRect(0, 0, trimmedCanvas.width, trimmedCanvas.height)
      trimmedCtx.drawImage(
        canvas,
        minX - padding, minY - padding, trimmedCanvas.width, trimmedCanvas.height,
        0, 0, trimmedCanvas.width, trimmedCanvas.height
      )
      setSignatureDataUrl(trimmedCanvas.toDataURL("image/png"))
    }
  }

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current
    if (canvas) {
      const ctx = canvas.getContext("2d")
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    setSignatureDataUrl(null)
    setTypedName("")
  }

  const handleSignatureUpload = (e) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setSignatureDataUrl(event.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  // Generate signature from typed name
  useEffect(() => {
    if (signatureMode === "type" && typedName.trim()) {
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")
      
      // Set canvas size
      canvas.width = 400
      canvas.height = 100
      
      // Draw background
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      
      // Draw text
      const fontSize = 40
      ctx.font = `${fontSize}px ${signatureFont}`
      ctx.fillStyle = penColor
      ctx.textBaseline = "middle"
      ctx.fillText(typedName, 20, canvas.height / 2)
      
      setSignatureDataUrl(canvas.toDataURL("image/png"))
    }
  }, [typedName, signatureFont, signatureMode, penColor])

  // Preview drag handlers for signature positioning
  const handlePreviewMouseDown = (e) => {
    if (!signatureDataUrl || !previewCanvasRef.current) return
    e.preventDefault()
    
    const canvas = previewCanvasRef.current
    const rect = canvas.getBoundingClientRect()
    
    // Calculate the scale between display size and actual canvas size
    const displayToCanvasScale = canvas.width / rect.width
    
    // Get click position in canvas coordinates
    const clickX = (e.clientX - rect.left) * displayToCanvasScale
    const clickY = (e.clientY - rect.top) * displayToCanvasScale
    
    // Calculate the scale from position coordinates to canvas coordinates
    const img = new Image()
    img.src = pageImage
    const maxWidth = 600
    const posToCanvasScale = Math.min(1, maxWidth / (img.width || maxWidth))
    
    // Signature bounds in canvas coordinates
    const sigX = signaturePosition.x * posToCanvasScale
    const sigY = signaturePosition.y * posToCanvasScale
    const sigW = signatureSize.width * posToCanvasScale
    const sigH = signatureSize.height * posToCanvasScale
    
    // Check resize handle (bottom-right corner, 20px area)
    const resizeHandleSize = 20
    if (clickX >= sigX + sigW - resizeHandleSize && clickX <= sigX + sigW + 5 &&
        clickY >= sigY + sigH - resizeHandleSize && clickY <= sigY + sigH + 5) {
      setIsResizing(true)
      return
    }
    
    // Check if clicking inside signature area for drag
    if (clickX >= sigX && clickX <= sigX + sigW && clickY >= sigY && clickY <= sigY + sigH) {
      setIsDragging(true)
      // Store offset in position coordinates (not canvas coordinates)
      setDragOffset({
        x: (clickX / posToCanvasScale) - signaturePosition.x,
        y: (clickY / posToCanvasScale) - signaturePosition.y
      })
    }
  }

  const handlePreviewMouseMove = (e) => {
    if ((!isDragging && !isResizing) || !previewCanvasRef.current) return
    e.preventDefault()
    
    const canvas = previewCanvasRef.current
    const rect = canvas.getBoundingClientRect()
    
    // Calculate scales
    const displayToCanvasScale = canvas.width / rect.width
    const img = new Image()
    img.src = pageImage
    const maxWidth = 600
    const posToCanvasScale = Math.min(1, maxWidth / (img.width || maxWidth))
    
    // Get mouse position in canvas coordinates, then convert to position coordinates
    const canvasX = (e.clientX - rect.left) * displayToCanvasScale
    const canvasY = (e.clientY - rect.top) * displayToCanvasScale
    const posX = canvasX / posToCanvasScale
    const posY = canvasY / posToCanvasScale
    
    if (isDragging) {
      // Calculate new position accounting for the drag offset
      const newX = posX - dragOffset.x
      const newY = posY - dragOffset.y
      
      // Constrain to canvas bounds
      const maxX = (canvas.width / posToCanvasScale) - signatureSize.width
      const maxY = (canvas.height / posToCanvasScale) - signatureSize.height
      
      setSignaturePosition({
        x: Math.max(0, Math.min(newX, maxX)),
        y: Math.max(0, Math.min(newY, maxY))
      })
    } else if (isResizing) {
      const newWidth = Math.max(50, posX - signaturePosition.x)
      const newHeight = Math.max(25, posY - signaturePosition.y)
      setSignatureSize({ width: newWidth, height: newHeight })
    }
  }

  const handlePreviewMouseUp = () => {
    setIsDragging(false)
    setIsResizing(false)
  }

  const handleSign = async () => {
    if (!pdfFile || !signatureDataUrl) {
      setMessage("Please select a PDF file and create/upload a signature.")
      return
    }
    setIsSigning(true)
    setMessage("")
    setPdfUrl(null)

    const formData = new FormData()
    formData.append("pdf", pdfFile)
    formData.append("signature", signatureDataUrl)
    formData.append("x", Math.round(signaturePosition.x).toString())
    formData.append("y", Math.round(signaturePosition.y).toString())
    formData.append("width", Math.round(signatureSize.width).toString())
    formData.append("height", Math.round(signatureSize.height).toString())
    formData.append("page", selectedPage.toString())

    try {
      const res = await fetch("http://139.59.8.58/api/sign-pdf-advanced", {
        method: "POST",
        body: formData,
      })

      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        setPdfUrl(url)
        setMessage("PDF signed successfully!")
      } else {
        const text = await res.text()
        setMessage("Error: " + text)
      }
    } catch (err) {
      setMessage("Error: " + err.message)
    } finally {
      setIsSigning(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-teal-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-cyan-600 to-teal-600 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-600 to-teal-600 bg-clip-text text-transparent">PDF Workspace - Sign PDF</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Sign Your PDF</h2>
            <p className="text-xl text-gray-600 dark:text-gray-400">Draw, type, or upload your signature and place it on your document</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Left Panel - PDF Upload & Preview */}
            <div className="space-y-6">
              {/* PDF Upload */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-100 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  1. Upload PDF
                </h3>
                
                {!pdfFile ? (
                  <div
                    onDrop={handleDropPdf}
                    onDragOver={(e) => { e.preventDefault(); setDragActivePdf(true) }}
                    onDragLeave={() => setDragActivePdf(false)}
                    className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                      dragActivePdf
                        ? "border-cyan-500 bg-cyan-50 dark:bg-cyan-900/20"
                        : "border-gray-300 dark:border-gray-600 hover:border-cyan-400"
                    }`}
                  >
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={handlePdfChange}
                      className="hidden"
                      id="pdf-upload"
                    />
                    <label htmlFor="pdf-upload" className="cursor-pointer">
                      <svg className="w-12 h-12 text-cyan-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      <p className="text-gray-700 dark:text-gray-300 font-medium">Drop PDF here or click to browse</p>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-cyan-50 dark:bg-cyan-900/20 rounded-lg">
                      <span className="text-sm text-cyan-800 dark:text-cyan-300 truncate">{pdfFile.name}</span>
                      <button
                        onClick={() => { setPdfFile(null); setPdfPreviewUrl(null); setPageImage(null); setPages([]) }}
                        className="text-cyan-600 hover:text-cyan-800 dark:text-cyan-400"
                      >
                        Change
                      </button>
                    </div>
                    
                    {/* Page selector */}
                    {pages.length > 1 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Sign on Page:
                        </label>
                        <select
                          value={selectedPage}
                          onChange={(e) => loadPageImage(parseInt(e.target.value))}
                          className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        >
                          {pages.map((_, i) => (
                            <option key={i} value={i}>Page {i + 1} {i === pages.length - 1 ? "(Last)" : ""}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* PDF Preview with Signature Placement */}
              {pageImage && (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-100 dark:border-gray-700">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    3. Position Signature
                  </h3>
                  
                  {isLoadingPage ? (
                    <div className="flex items-center justify-center h-64">
                      <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : (
                    <div ref={previewContainerRef} className="relative">
                      <canvas
                        ref={previewCanvasRef}
                        onMouseDown={handlePreviewMouseDown}
                        onMouseMove={handlePreviewMouseMove}
                        onMouseUp={handlePreviewMouseUp}
                        onMouseLeave={handlePreviewMouseUp}
                        className="w-full border rounded-lg cursor-move"
                      />
                      {signatureDataUrl && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                          Drag signature to position • Drag corner to resize
                        </p>
                      )}
                    </div>
                  )}
                  
                  {/* Signature Size Controls */}
                  {signatureDataUrl && (
                    <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                        </svg>
                        Signature Size
                      </h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                            Width: {Math.round(signatureSize.width)}px
                          </label>
                          <input
                            type="range"
                            min="50"
                            max="400"
                            value={signatureSize.width}
                            onChange={(e) => setSignatureSize(prev => ({ ...prev, width: parseInt(e.target.value) }))}
                            className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                            Height: {Math.round(signatureSize.height)}px
                          </label>
                          <input
                            type="range"
                            min="25"
                            max="200"
                            value={signatureSize.height}
                            onChange={(e) => setSignatureSize(prev => ({ ...prev, height: parseInt(e.target.value) }))}
                            className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => setSignatureSize({ width: 100, height: 50 })}
                          className="flex-1 px-2 py-1 text-xs bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                        >
                          Small
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignatureSize({ width: 150, height: 75 })}
                          className="flex-1 px-2 py-1 text-xs bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                        >
                          Medium
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignatureSize({ width: 250, height: 125 })}
                          className="flex-1 px-2 py-1 text-xs bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                        >
                          Large
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Panel - Signature Creation */}
            <div className="space-y-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-100 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                  2. Create Signature
                </h3>

                {/* Signature Mode Tabs */}
                <div className="flex gap-2 mb-6">
                  {[
                    { id: "draw", label: "Draw", icon: "M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" },
                    { id: "type", label: "Type", icon: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" },
                    { id: "upload", label: "Upload", icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" }
                  ].map(mode => (
                    <button
                      key={mode.id}
                      onClick={() => { setSignatureMode(mode.id); clearSignature() }}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                        signatureMode === mode.id
                          ? "bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 ring-2 ring-cyan-500"
                          : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600"
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mode.icon} />
                      </svg>
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Draw Mode */}
                {signatureMode === "draw" && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600 dark:text-gray-400">Color:</label>
                        <input
                          type="color"
                          value={penColor}
                          onChange={(e) => setPenColor(e.target.value)}
                          className="w-8 h-8 rounded cursor-pointer border-0"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600 dark:text-gray-400">Size:</label>
                        <input
                          type="range"
                          value={penWidth}
                          onChange={(e) => setPenWidth(parseInt(e.target.value))}
                          min="1"
                          max="8"
                          className="w-24"
                        />
                      </div>
                      <button
                        onClick={clearSignature}
                        className="text-sm text-red-600 dark:text-red-400 hover:underline ml-auto"
                      >
                        Clear
                      </button>
                    </div>
                    
                    <div className="border-2 border-gray-200 dark:border-gray-600 rounded-lg overflow-hidden bg-white">
                      <canvas
                        ref={signatureCanvasRef}
                        width={400}
                        height={150}
                        onMouseDown={handleSignatureMouseDown}
                        onMouseMove={handleSignatureMouseMove}
                        onMouseUp={handleSignatureMouseUp}
                        onMouseLeave={handleSignatureMouseUp}
                        className="w-full cursor-crosshair touch-none"
                        style={{ touchAction: "none" }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                      Draw your signature above
                    </p>
                  </div>
                )}

                {/* Type Mode */}
                {signatureMode === "type" && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600 dark:text-gray-400">Color:</label>
                        <input
                          type="color"
                          value={penColor}
                          onChange={(e) => setPenColor(e.target.value)}
                          className="w-8 h-8 rounded cursor-pointer border-0"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600 dark:text-gray-400">Style:</label>
                        <select
                          value={signatureFont}
                          onChange={(e) => setSignatureFont(e.target.value)}
                          className="px-3 py-1 border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                        >
                          <option value="'Brush Script MT', cursive">Brush Script</option>
                          <option value="'Lucida Handwriting', cursive">Lucida Handwriting</option>
                          <option value="'Segoe Script', cursive">Segoe Script</option>
                          <option value="cursive">Cursive</option>
                          <option value="'Comic Sans MS', cursive">Comic Sans</option>
                          <option value="'Bradley Hand', cursive">Bradley Hand</option>
                          <option value="'Snell Roundhand', cursive">Snell Roundhand</option>
                          <option value="'Georgia', serif">Georgia</option>
                          <option value="'Times New Roman', serif">Times New Roman</option>
                          <option value="'Palatino Linotype', serif">Palatino</option>
                          <option value="fantasy">Fantasy</option>
                        </select>
                      </div>
                    </div>
                    
                    <input
                      type="text"
                      value={typedName}
                      onChange={(e) => setTypedName(e.target.value)}
                      placeholder="Type your name..."
                      className="w-full px-4 py-3 text-2xl border-2 border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:border-cyan-500 outline-none"
                      style={{ fontFamily: signatureFont }}
                    />
                    
                    {signatureDataUrl && (
                      <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg text-center">
                        <img src={signatureDataUrl} alt="Signature Preview" className="max-h-20 mx-auto" />
                      </div>
                    )}
                  </div>
                )}

                {/* Upload Mode */}
                {signatureMode === "upload" && (
                  <div className="space-y-4">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureUpload}
                      className="hidden"
                      id="sig-upload"
                    />
                    <label
                      htmlFor="sig-upload"
                      className="block border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-8 text-center cursor-pointer hover:border-cyan-400 transition-all"
                    >
                      <svg className="w-10 h-10 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-gray-600 dark:text-gray-400">Click to upload signature image</p>
                      <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">PNG, JPG, etc.</p>
                    </label>
                    
                    {signatureDataUrl && (
                      <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-gray-600 dark:text-gray-400">Signature Preview:</span>
                          <button onClick={clearSignature} className="text-sm text-red-600 hover:underline">Remove</button>
                        </div>
                        <img src={signatureDataUrl} alt="Uploaded Signature" className="max-h-24 mx-auto" />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sign Button */}
              <button
                onClick={handleSign}
                disabled={isSigning || !pdfFile || !signatureDataUrl}
                className="w-full bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-xl transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
              >
                {isSigning ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Signing...
                  </span>
                ) : (
                  "Sign PDF"
                )}
              </button>

              {message && (
                <div className={`p-4 rounded-lg ${
                  message.includes("Error")
                    ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800"
                    : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800"
                }`}>
                  {message}
                </div>
              )}

              {/* Download Result */}
              {pdfUrl && (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-100 dark:border-gray-700">
                  <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-4">Signed PDF Ready!</h4>
                  <iframe src={pdfUrl} className="w-full h-64 border rounded-lg mb-4" title="Signed PDF Preview" />
                  <a
                    href={pdfUrl}
                    download="signed.pdf"
                    className="block w-full text-center bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-medium py-3 rounded-lg hover:from-cyan-700 hover:to-teal-700 transition-all"
                  >
                    Download Signed PDF
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

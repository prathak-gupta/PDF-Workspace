"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function EditPdf() {
  const [pdfFile, setPdfFile] = useState(null)
  const [pages, setPages] = useState([])
  const [currentPage, setCurrentPage] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [dragActive, setDragActive] = useState(false)
  const [pageImage, setPageImage] = useState(null)
  const [scale, setScale] = useState(1)
  const [annotations, setAnnotations] = useState([])
  const [currentAnnotation, setCurrentAnnotation] = useState(null)
  const [tool, setTool] = useState("select")
  const [textSettings, setTextSettings] = useState({
    fontSize: 16,
    fontFamily: "Helvetica",
    color: "#000000"
  })
  const [highlightColor, setHighlightColor] = useState("#ffff00")
  const [drawColor, setDrawColor] = useState("#000000")
  const [drawWidth, setDrawWidth] = useState(2)
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawPath, setDrawPath] = useState([])
  const [selectedAnnotation, setSelectedAnnotation] = useState(null)
  const [editingText, setEditingText] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [pdfUrl, setPdfUrl] = useState(null)
  
  // Undo/Redo history
  const [history, setHistory] = useState([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const textInputRef = useRef(null)

  // Save state to history for undo/redo
  const saveToHistory = useCallback((newAnnotations) => {
    setHistory(prev => {
      // Remove any future states if we're not at the end
      const newHistory = prev.slice(0, historyIndex + 1)
      // Add new state
      newHistory.push([...newAnnotations])
      // Limit history to 50 states
      if (newHistory.length > 50) newHistory.shift()
      return newHistory
    })
    setHistoryIndex(prev => Math.min(prev + 1, 49))
  }, [historyIndex])

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1
      setHistoryIndex(newIndex)
      setAnnotations([...history[newIndex]])
      setSelectedAnnotation(null)
    }
  }, [historyIndex, history])

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1
      setHistoryIndex(newIndex)
      setAnnotations([...history[newIndex]])
      setSelectedAnnotation(null)
    }
  }, [historyIndex, history])

  const canUndo = historyIndex > 0
  const canRedo = historyIndex < history.length - 1

  const drawAnnotation = useCallback((ctx, annotation, isSelected) => {
    switch (annotation.type) {
      case "text":
        ctx.font = `${annotation.fontSize}px ${annotation.fontFamily}`
        ctx.fillStyle = annotation.color
        ctx.fillText(annotation.text, annotation.x, annotation.y)
        if (isSelected) {
          const metrics = ctx.measureText(annotation.text)
          ctx.strokeStyle = "#8b5cf6"
          ctx.lineWidth = 2
          ctx.setLineDash([5, 3])
          ctx.strokeRect(
            annotation.x - 4,
            annotation.y - annotation.fontSize - 2,
            metrics.width + 8,
            annotation.fontSize + 8
          )
          ctx.setLineDash([])
        }
        break
      case "highlight":
        ctx.fillStyle = annotation.color + "60"
        ctx.fillRect(annotation.x, annotation.y, annotation.width, annotation.height)
        if (isSelected) {
          ctx.strokeStyle = "#8b5cf6"
          ctx.lineWidth = 2
          ctx.strokeRect(annotation.x, annotation.y, annotation.width, annotation.height)
        }
        break
      case "draw":
        if (annotation.path && annotation.path.length > 1) {
          ctx.beginPath()
          ctx.strokeStyle = annotation.color
          ctx.lineWidth = annotation.lineWidth
          ctx.lineCap = "round"
          ctx.lineJoin = "round"
          ctx.moveTo(annotation.path[0].x, annotation.path[0].y)
          annotation.path.forEach(point => {
            ctx.lineTo(point.x, point.y)
          })
          ctx.stroke()
        }
        break
    }
  }, [])

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !pageImage) return

    const ctx = canvas.getContext("2d")
    
    const img = new Image()
    img.onload = () => {
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0)
      
      const pageAnnotations = annotations.filter(a => a.page === currentPage)
      pageAnnotations.forEach(annotation => {
        const isSelected = selectedAnnotation?.id === annotation.id
        drawAnnotation(ctx, annotation, isSelected)
      })
      
      if (currentAnnotation && currentAnnotation.type === "highlight") {
        ctx.fillStyle = currentAnnotation.color + "60"
        ctx.fillRect(currentAnnotation.x, currentAnnotation.y, currentAnnotation.width, currentAnnotation.height)
      }
      
      if (isDrawing && drawPath.length > 1) {
        ctx.beginPath()
        ctx.strokeStyle = drawColor
        ctx.lineWidth = drawWidth
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.moveTo(drawPath[0].x, drawPath[0].y)
        drawPath.forEach(point => {
          ctx.lineTo(point.x, point.y)
        })
        ctx.stroke()
      }
    }
    img.src = pageImage
  }, [pageImage, annotations, currentPage, scale, isDrawing, drawPath, drawColor, drawWidth, selectedAnnotation, currentAnnotation, drawAnnotation])

  useEffect(() => {
    renderCanvas()
  }, [renderCanvas])

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (file && file.type === "application/pdf") {
      setPdfFile(file)
      await loadPdfPages(file)
    }
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file && file.type === "application/pdf") {
      setPdfFile(file)
      await loadPdfPages(file)
    }
  }

  const loadPdfPages = async (file) => {
    setIsLoading(true)
    setMessage("")
    setAnnotations([])
    setCurrentPage(0)
    setPdfUrl(null)
    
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
        if (data.pages && data.pages.length > 0) {
          await loadPageImage(0, file)
        }
      } else {
        setMessage("Error loading PDF pages")
      }
    } catch (err) {
      setMessage("Error: " + err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const loadPageImage = async (pageNum, file = pdfFile) => {
    if (!file) return
    setIsLoading(true)
    
    const formData = new FormData()
    formData.append("file", file)
    formData.append("page_number", pageNum.toString())
    formData.append("dpi", "150")

    try {
      const res = await fetch("http://139.59.8.58/api/get-page-image", {
        method: "POST",
        body: formData
      })

      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        setPageImage(url)
        setCurrentPage(pageNum)
      }
    } catch (err) {
      console.error("Error loading page image:", err)
    } finally {
      setIsLoading(false)
    }
  }

  const getCanvasCoordinates = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / scale
    const y = (e.clientY - rect.top) / scale
    return { x, y }
  }

  const findAnnotationAt = useCallback((x, y) => {
    const pageAnnotations = annotations.filter(a => a.page === currentPage)
    
    for (let i = pageAnnotations.length - 1; i >= 0; i--) {
      const a = pageAnnotations[i]
      if (a.type === "text") {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext("2d")
        if (ctx) {
          ctx.font = `${a.fontSize}px ${a.fontFamily}`
          const metrics = ctx.measureText(a.text || "")
          if (x >= a.x - 4 && x <= a.x + metrics.width + 4 &&
              y >= a.y - a.fontSize - 2 && y <= a.y + 6) {
            return a
          }
        }
      } else if (a.type === "highlight") {
        if (x >= a.x && x <= a.x + a.width &&
            y >= a.y && y <= a.y + a.height) {
          return a
        }
      } else if (a.type === "draw" && a.path) {
        for (const point of a.path) {
          const dist = Math.sqrt((x - point.x) ** 2 + (y - point.y) ** 2)
          if (dist < 10) return a
        }
      }
    }
    return null
  }, [annotations, currentPage])

  const handleCanvasMouseDown = (e) => {
    const coords = getCanvasCoordinates(e)
    
    if (tool === "select") {
      const clickedAnnotation = findAnnotationAt(coords.x, coords.y)
      setSelectedAnnotation(clickedAnnotation)
      
      if (clickedAnnotation && clickedAnnotation.type === "text" && e.detail === 2) {
        setEditingText(clickedAnnotation)
      }
    } else if (tool === "text") {
      const newAnnotation = {
        id: Date.now(),
        type: "text",
        page: currentPage,
        x: coords.x,
        y: coords.y,
        text: "",
        fontSize: textSettings.fontSize,
        fontFamily: textSettings.fontFamily,
        color: textSettings.color
      }
      setCurrentAnnotation(newAnnotation)
      setEditingText(newAnnotation)
    } else if (tool === "highlight") {
      setCurrentAnnotation({
        id: Date.now(),
        type: "highlight",
        page: currentPage,
        x: coords.x,
        y: coords.y,
        width: 0,
        height: 0,
        color: highlightColor
      })
      setIsDrawing(true)
    } else if (tool === "draw") {
      setDrawPath([coords])
      setIsDrawing(true)
    }
  }

  const handleCanvasMouseMove = (e) => {
    if (!isDrawing) return
    const coords = getCanvasCoordinates(e)
    
    if (tool === "highlight" && currentAnnotation) {
      setCurrentAnnotation(prev => ({
        ...prev,
        width: coords.x - prev.x,
        height: coords.y - prev.y
      }))
    } else if (tool === "draw") {
      setDrawPath(prev => [...prev, coords])
    }
  }

  const handleCanvasMouseUp = () => {
    if (!isDrawing) return
    
    if (tool === "highlight" && currentAnnotation) {
      const normalized = {
        ...currentAnnotation,
        x: currentAnnotation.width < 0 ? currentAnnotation.x + currentAnnotation.width : currentAnnotation.x,
        y: currentAnnotation.height < 0 ? currentAnnotation.y + currentAnnotation.height : currentAnnotation.y,
        width: Math.abs(currentAnnotation.width),
        height: Math.abs(currentAnnotation.height)
      }
      if (normalized.width > 5 && normalized.height > 5) {
        const newAnnotations = [...annotations, normalized]
        setAnnotations(newAnnotations)
        saveToHistory(newAnnotations)
      }
      setCurrentAnnotation(null)
    } else if (tool === "draw" && drawPath.length > 1) {
      const newAnnotation = {
        id: Date.now(),
        type: "draw",
        page: currentPage,
        path: [...drawPath],
        color: drawColor,
        lineWidth: drawWidth
      }
      const newAnnotations = [...annotations, newAnnotation]
      setAnnotations(newAnnotations)
      saveToHistory(newAnnotations)
      setDrawPath([])
    }
    
    setIsDrawing(false)
  }

  const handleTextInput = (e) => {
    if (!editingText) return
    const newText = e.target.value
    
    if (currentAnnotation && editingText.id === currentAnnotation.id) {
      setCurrentAnnotation(prev => ({ ...prev, text: newText }))
      setEditingText(prev => ({ ...prev, text: newText }))
    } else {
      setAnnotations(prev => prev.map(a => 
        a.id === editingText.id ? { ...a, text: newText } : a
      ))
      setEditingText(prev => ({ ...prev, text: newText }))
    }
  }

  const handleTextSubmit = () => {
    if (currentAnnotation && currentAnnotation.text?.trim()) {
      const newAnnotations = [...annotations, currentAnnotation]
      setAnnotations(newAnnotations)
      saveToHistory(newAnnotations)
    }
    setCurrentAnnotation(null)
    setEditingText(null)
    setTool("select")
  }

  const deleteSelectedAnnotation = useCallback(() => {
    if (selectedAnnotation) {
      const newAnnotations = annotations.filter(a => a.id !== selectedAnnotation.id)
      setAnnotations(newAnnotations)
      saveToHistory(newAnnotations)
      setSelectedAnnotation(null)
    }
  }, [selectedAnnotation, annotations, saveToHistory])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === "Delete" || e.key === "Backspace") && !editingText && selectedAnnotation) {
        e.preventDefault()
        deleteSelectedAnnotation()
      } else if (e.key === "Escape") {
        setSelectedAnnotation(null)
        setEditingText(null)
        setCurrentAnnotation(null)
        setTool("select")
      } else if (e.key === "Enter" && editingText) {
        e.preventDefault()
        handleTextSubmit()
      } else if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.shiftKey && e.key === "z"))) {
        e.preventDefault()
        redo()
      }
    }
    
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [selectedAnnotation, editingText, deleteSelectedAnnotation, undo, redo])

  const handleSave = async () => {
    if (!pdfFile) return
    setIsSaving(true)
    setMessage("")

    const formData = new FormData()
    formData.append("file", pdfFile)
    formData.append("annotations", JSON.stringify(annotations))

    try {
      const res = await fetch("http://139.59.8.58/api/apply-annotations", {
        method: "POST",
        body: formData
      })

      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        setPdfUrl(url)
        setMessage("PDF saved successfully!")
      } else {
        const text = await res.text()
        setMessage("Error: " + text)
      }
    } catch (err) {
      setMessage("Error: " + err.message)
    } finally {
      setIsSaving(false)
    }
  }

  const clearAnnotations = () => {
    const newAnnotations = annotations.filter(a => a.page !== currentPage)
    setAnnotations(newAnnotations)
    saveToHistory(newAnnotations)
    setSelectedAnnotation(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-purple-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-violet-600 to-purple-600 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">PDF Workspace - Edit PDF</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {!pdfFile ? (
          <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Edit Your PDF</h2>
              <p className="text-xl text-gray-600 dark:text-gray-400">Add text, highlights, and drawings to your PDF documents</p>
            </div>

            <div
              onDrop={handleDrop}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
              onDragLeave={() => setDragActive(false)}
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
                dragActive 
                  ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20" 
                  : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
              }`}
            >
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="hidden"
                id="pdf-input"
              />
              <label htmlFor="pdf-input" className="cursor-pointer">
                <svg className="w-16 h-16 text-violet-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <p className="text-xl font-medium text-gray-900 dark:text-white mb-2">Drop your PDF here</p>
                <p className="text-gray-500 dark:text-gray-400">or click to browse</p>
              </label>
            </div>
          </div>
        ) : (
          <div className="flex gap-6">
            {/* Left Sidebar - Page Thumbnails */}
            <div className="w-32 flex-shrink-0">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 sticky top-24">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Pages</h3>
                <div className="space-y-2 max-h-[calc(100vh-200px)] overflow-y-auto">
                  {pages.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => loadPageImage(index)}
                      className={`w-full p-2 rounded-lg text-sm transition-all ${
                        currentPage === index
                          ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 ring-2 ring-violet-500"
                          : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                      }`}
                    >
                      Page {index + 1}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => { setPdfFile(null); setPages([]); setAnnotations([]); setPageImage(null); setPdfUrl(null) }}
                  className="w-full mt-4 p-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                >
                  Close PDF
                </button>
              </div>
            </div>

            {/* Main Editor Area */}
            <div className="flex-1 max-w-4xl">
              {/* Toolbar */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 mb-4">
                <div className="flex flex-wrap items-center gap-4">
                  {/* Undo/Redo */}
                  <div className="flex items-center gap-1 border-r border-gray-200 dark:border-gray-700 pr-4">
                    <button
                      onClick={undo}
                      disabled={!canUndo}
                      className={`p-2 rounded-lg transition-all ${
                        canUndo 
                          ? "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700" 
                          : "text-gray-300 dark:text-gray-600 cursor-not-allowed"
                      }`}
                      title="Undo (Ctrl+Z)"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                    </button>
                    <button
                      onClick={redo}
                      disabled={!canRedo}
                      className={`p-2 rounded-lg transition-all ${
                        canRedo 
                          ? "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700" 
                          : "text-gray-300 dark:text-gray-600 cursor-not-allowed"
                      }`}
                      title="Redo (Ctrl+Y)"
                    >
                      <svg className="w-5 h-5 transform scale-x-[-1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                    </button>
                  </div>
                  
                  {/* Tool Selection */}
                  <div className="flex items-center gap-1 border-r border-gray-200 dark:border-gray-700 pr-4">
                    <button
                      onClick={() => setTool("select")}
                      className={`p-2 rounded-lg transition-all ${
                        tool === "select" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600" : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                      title="Select (click to select, double-click text to edit)"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                      </svg>
                    </button>
                    <button
                      onClick={() => setTool("text")}
                      className={`p-2 rounded-lg transition-all ${
                        tool === "text" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600" : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                      title="Add Text (click anywhere to add text)"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => setTool("highlight")}
                      className={`p-2 rounded-lg transition-all ${
                        tool === "highlight" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600" : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                      title="Highlight (click and drag to create highlight)"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                      </svg>
                    </button>
                    <button
                      onClick={() => setTool("draw")}
                      className={`p-2 rounded-lg transition-all ${
                        tool === "draw" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600" : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                      title="Draw (freehand drawing)"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  </div>

                  {/* Text Settings */}
                  {tool === "text" && (
                    <div className="flex items-center gap-2 border-r border-gray-200 dark:border-gray-700 pr-4">
                      <input
                        type="number"
                        value={textSettings.fontSize}
                        onChange={(e) => setTextSettings({ ...textSettings, fontSize: parseInt(e.target.value) || 16 })}
                        className="w-14 px-2 py-1 border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                        min="8"
                        max="72"
                        title="Font Size"
                      />
                      <select
                        value={textSettings.fontFamily}
                        onChange={(e) => setTextSettings({ ...textSettings, fontFamily: e.target.value })}
                        className="px-2 py-1 border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                        title="Font"
                      >
                        <option value="Helvetica">Helvetica</option>
                        <option value="Times-Roman">Times</option>
                        <option value="Courier">Courier</option>
                      </select>
                      <input
                        type="color"
                        value={textSettings.color}
                        onChange={(e) => setTextSettings({ ...textSettings, color: e.target.value })}
                        className="w-8 h-8 rounded cursor-pointer border-0"
                        title="Text Color"
                      />
                    </div>
                  )}

                  {/* Highlight Settings */}
                  {tool === "highlight" && (
                    <div className="flex items-center gap-2 border-r border-gray-200 dark:border-gray-700 pr-4">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Color:</span>
                      <input
                        type="color"
                        value={highlightColor}
                        onChange={(e) => setHighlightColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer border-0"
                        title="Highlight Color"
                      />
                    </div>
                  )}

                  {/* Draw Settings */}
                  {tool === "draw" && (
                    <div className="flex items-center gap-2 border-r border-gray-200 dark:border-gray-700 pr-4">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Pen:</span>
                      <input
                        type="color"
                        value={drawColor}
                        onChange={(e) => setDrawColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer border-0"
                        title="Pen Color"
                      />
                      <input
                        type="range"
                        value={drawWidth}
                        onChange={(e) => setDrawWidth(parseInt(e.target.value))}
                        min="1"
                        max="10"
                        className="w-16"
                        title="Pen Width"
                      />
                      <span className="text-xs text-gray-500">{drawWidth}px</span>
                    </div>
                  )}

                  {/* Zoom Controls */}
                  <div className="flex items-center gap-1 border-r border-gray-200 dark:border-gray-700 pr-4">
                    <button
                      onClick={() => setScale(s => Math.max(0.5, s - 0.25))}
                      className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      title="Zoom Out"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                      </svg>
                    </button>
                    <span className="text-sm text-gray-600 dark:text-gray-400 w-12 text-center">{Math.round(scale * 100)}%</span>
                    <button
                      onClick={() => setScale(s => Math.min(2, s + 0.25))}
                      className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                      title="Zoom In"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-auto">
                    {selectedAnnotation && (
                      <button
                        onClick={deleteSelectedAnnotation}
                        className="px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                        title="Delete Selected"
                      >
                        Delete
                      </button>
                    )}
                    <button
                      onClick={clearAnnotations}
                      className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all"
                    >
                      Clear Page
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={isSaving || annotations.length === 0}
                      className="px-4 py-1.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 text-white text-sm font-medium rounded-lg transition-all disabled:cursor-not-allowed"
                    >
                      {isSaving ? "Saving..." : "Save PDF"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Canvas Area */}
              <div 
                ref={containerRef}
                className="bg-gray-200 dark:bg-gray-900 rounded-xl p-4 min-h-[600px] flex items-start justify-center overflow-auto"
              >
                {isLoading ? (
                  <div className="flex flex-col items-center mt-32">
                    <div className="w-12 h-12 border-4 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
                  </div>
                ) : pageImage ? (
                  <div className="relative inline-block">
                    <canvas
                      ref={canvasRef}
                      onMouseDown={handleCanvasMouseDown}
                      onMouseMove={handleCanvasMouseMove}
                      onMouseUp={handleCanvasMouseUp}
                      onMouseLeave={handleCanvasMouseUp}
                      className={`border shadow-lg bg-white ${
                        tool === "text" ? "cursor-text" :
                        tool === "highlight" || tool === "draw" ? "cursor-crosshair" :
                        "cursor-default"
                      }`}
                    />
                    {editingText && (
                      <input
                        ref={textInputRef}
                        type="text"
                        value={editingText.text || ""}
                        onChange={handleTextInput}
                        onBlur={handleTextSubmit}
                        onKeyDown={(e) => { if (e.key === "Enter") handleTextSubmit() }}
                        autoFocus
                        placeholder="Type here..."
                        style={{
                          position: "absolute",
                          left: editingText.x * scale,
                          top: (editingText.y - editingText.fontSize) * scale,
                          fontSize: editingText.fontSize * scale,
                          fontFamily: editingText.fontFamily,
                          color: editingText.color,
                          background: "rgba(255,255,255,0.95)",
                          border: "2px solid #8b5cf6",
                          borderRadius: "4px",
                          outline: "none",
                          padding: "2px 6px",
                          minWidth: "120px",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.15)"
                        }}
                      />
                    )}
                  </div>
                ) : (
                  <p className="text-gray-500 dark:text-gray-400 mt-32">Select a page to start editing</p>
                )}
              </div>

              {/* Instructions */}
              <div className="mt-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg">
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">How to Edit:</h4>
                <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-600 dark:text-gray-400">
                  <div>
                    <p className="font-medium text-violet-600 dark:text-violet-400 mb-1">Select Tool</p>
                    <p>Click to select annotations. Double-click text to edit. Press Delete to remove.</p>
                  </div>
                  <div>
                    <p className="font-medium text-violet-600 dark:text-violet-400 mb-1">Text Tool</p>
                    <p>Click anywhere to add text. Press Enter or click outside to confirm.</p>
                  </div>
                  <div>
                    <p className="font-medium text-violet-600 dark:text-violet-400 mb-1">Highlight Tool</p>
                    <p>Click and drag to create highlight rectangles over text.</p>
                  </div>
                  <div>
                    <p className="font-medium text-violet-600 dark:text-violet-400 mb-1">Draw Tool</p>
                    <p>Click and drag for freehand drawing. Adjust color and width.</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-500">Press <kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-700 rounded">Escape</kbd> to cancel, <kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-700 rounded">Delete</kbd> to remove selected</p>
              </div>

              {message && (
                <div className={`mt-4 p-4 rounded-lg ${
                  message.includes("Error") 
                    ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800" 
                    : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800"
                }`}>
                  {message}
                </div>
              )}

              {pdfUrl && (
                <div className="mt-4 bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg">
                  <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-4">Edited PDF Preview:</h4>
                  <iframe src={pdfUrl} className="w-full h-96 border rounded-lg mb-4" title="Edited PDF" />
                  <a
                    href={pdfUrl}
                    download="edited.pdf"
                    className="inline-block px-6 py-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg hover:from-violet-700 hover:to-purple-700 transition-all"
                  >
                    Download Edited PDF
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

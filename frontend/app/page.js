"use client"

import { useState, useRef } from "react"
import { ThemeToggle } from "../components/theme-toggle"
import { Footer } from "../components/footer"
import Link from "next/link"

const getColorClasses = (color) => {
  const colorMap = {
    blue: {
      card: "bg-gradient-to-br from-blue-50 to-blue-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900 dark:to-blue-800",
      text: "text-blue-600 dark:text-blue-300",
      hoverText: "group-hover:text-blue-600 dark:group-hover:text-blue-300",
      button: "from-blue-300 to-blue-400 hover:from-blue-400 hover:to-blue-500",
    },
    green: {
      card: "bg-gradient-to-br from-green-50 to-green-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900 dark:to-green-800",
      text: "text-green-600 dark:text-green-300",
      hoverText: "group-hover:text-green-600 dark:group-hover:text-green-300",
      button: "from-green-300 to-green-400 hover:from-green-400 hover:to-green-500",
    },
    purple: {
      card: "bg-gradient-to-br from-purple-50 to-purple-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900 dark:to-purple-800",
      text: "text-purple-600 dark:text-purple-300",
      hoverText: "group-hover:text-purple-600 dark:group-hover:text-purple-300",
      button: "from-purple-300 to-purple-400 hover:from-purple-400 hover:to-purple-500",
    },
    red: {
      card: "bg-gradient-to-br from-red-50 to-red-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-red-100 to-red-200 dark:from-red-900 dark:to-red-800",
      text: "text-red-600 dark:text-red-300",
      hoverText: "group-hover:text-red-600 dark:group-hover:text-red-300",
      button: "from-red-300 to-red-400 hover:from-red-400 hover:to-red-500",
    },
    orange: {
      card: "bg-gradient-to-br from-orange-50 to-orange-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-orange-100 to-orange-200 dark:from-orange-900 dark:to-orange-800",
      text: "text-orange-600 dark:text-orange-300",
      hoverText: "group-hover:text-orange-600 dark:group-hover:text-orange-300",
      button: "from-orange-300 to-orange-400 hover:from-orange-400 hover:to-orange-500",
    },
    teal: {
      card: "bg-gradient-to-br from-teal-50 to-teal-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-teal-100 to-teal-200 dark:from-teal-900 dark:to-teal-800",
      text: "text-teal-600 dark:text-teal-300",
      hoverText: "group-hover:text-teal-600 dark:group-hover:text-teal-300",
      button: "from-teal-300 to-teal-400 hover:from-teal-400 hover:to-teal-500",
    },
    indigo: {
      card: "bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-indigo-100 to-indigo-200 dark:from-indigo-900 dark:to-indigo-800",
      text: "text-indigo-600 dark:text-indigo-300",
      hoverText: "group-hover:text-indigo-600 dark:group-hover:text-indigo-300",
      button: "from-indigo-300 to-indigo-400 hover:from-indigo-400 hover:to-indigo-500",
    },
    pink: {
      card: "bg-gradient-to-br from-pink-50 to-pink-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-pink-100 to-pink-200 dark:from-pink-900 dark:to-pink-800",
      text: "text-pink-600 dark:text-pink-300",
      hoverText: "group-hover:text-pink-600 dark:group-hover:text-pink-300",
      button: "from-pink-300 to-pink-400 hover:from-pink-400 hover:to-pink-500",
    },
    cyan: {
      card: "bg-gradient-to-br from-cyan-50 to-cyan-100 dark:from-gray-800 dark:to-gray-900",
      bg: "bg-gradient-to-br from-cyan-100 to-cyan-200 dark:from-cyan-900 dark:to-cyan-800",
      text: "text-cyan-600 dark:text-cyan-300",
      hoverText: "group-hover:text-cyan-600 dark:group-hover:text-cyan-300",
      button: "from-cyan-300 to-cyan-400 hover:from-cyan-400 hover:to-cyan-500",
    },
    neon: {
      card: "bg-gradient-to-br from-gray-900 to-gray-800 dark:from-gray-900 dark:to-black border-2 border-cyan-500/50 shadow-[0_0_25px_rgba(34,211,238,0.4)]",
      bg: "bg-gradient-to-br from-cyan-500/20 to-purple-500/20 dark:from-cyan-900/50 dark:to-purple-900/50",
      text: "text-cyan-400 dark:text-cyan-300",
      hoverText: "group-hover:text-cyan-300 dark:group-hover:text-cyan-200",
      button: "from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-purple-400",
    },
  };
  return colorMap[color] || colorMap.blue
}

const tools = [
  {
    id: "merge",
    name: "Merge PDFs",
    description: "Combine multiple PDF files into one",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
    color: "blue",
  },
  {
    id: "split",
    name: "Split PDF",
    description: "Split a PDF into separate files",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
      </svg>
    ),
    color: "green",
  },
  {
    id: "compress",
    name: "Compress PDF",
    description: "Reduce PDF file size",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 0h10m-9 0V1m10 3V1m0 3l1 1v16a2 2 0 01-2 2H6a2 2 0 01-2-2V5l1-1z" />
      </svg>
    ),
    color: "purple",
  },
  {
    id: "word-to-pdf",
    name: "Word to PDF",
    description: "Convert Word documents to PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    color: "red",
  },
  {
    id: "pdf-to-word",
    name: "PDF to Word",
    description: "Convert PDF to Word documents",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    color: "orange",
  },
  {
    id: "excel-to-pdf",
    name: "Excel to PDF",
    description: "Convert Excel spreadsheets to PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
    color: "teal",
  },
  {
    id: "pdf-to-excel",
    name: "PDF to Excel",
    description: "Extract tables from PDF to Excel",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    color: "indigo",
  },
  {
    id: "images-to-pdf",
    name: "Images to PDF",
    description: "Convert multiple images into a single PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    color: "pink",
  },
  {
    id: "sign-pdf",
    name: "Sign PDF",
    description: "Add a signature to a PDF document",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    color: "cyan",
  },
  {
    id: "delete-pages",
    name: "Delete Pages",
    description: "Remove specific pages from your PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    ),
    color: "red",
  },
  {
    id: "edit-pdf",
    name: "Edit PDF",
    description: "Extract text with OCR and add annotations",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    ),
    color: "indigo",
  },
  {
    id: "reorganize-pages",
    name: "Reorganize Pages",
    description: "Drag and drop to reorder PDF pages",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
      </svg>
    ),
    color: "blue",
  },
  {
    id: "rotate-pages",
    name: "Rotate Pages",
    description: "Rotate PDF pages by 90° increments",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
    ),
    color: "purple",
  },
  {
    id: "watermark",
    name: "Add Watermark",
    description: "Add text watermark to your PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    color: "cyan",
  },
  {
    id: "protect-pdf",
    name: "Password Protect",
    description: "Encrypt PDF with password protection",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
    color: "orange",
  },
  {
    id: "remove-password",
    name: "Remove Password",
    description: "Unlock password-protected PDFs",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
      </svg>
    ),
    color: "green",
  },
  {
    id: "add-page-numbers",
    name: "Page Numbers",
    description: "Add customizable page numbers",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
      </svg>
    ),
    color: "indigo",
  },
  {
    id: "pdf-to-images",
    name: "PDF to Images",
    description: "Convert PDF pages to PNG/JPEG",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    color: "pink",
  },
  {
    id: "crop-pdf",
    name: "Crop PDF",
    description: "Crop margins from PDF pages",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5z" />
      </svg>
    ),
    color: "orange",
  },
  {
    id: "add-margin",
    name: "Add Margins",
    description: "Add margins around PDF pages",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
      </svg>
    ),
    color: "teal",
  },
  {
    id: "html-to-pdf",
    name: "HTML to PDF",
    description: "Convert HTML content to PDF",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    color: "blue",
  },
  {
    id: "pdf-to-html",
    name: "PDF to HTML",
    description: "Convert PDF to HTML format",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    color: "orange",
  },
  {
    id: "organize-pdfs",
    name: "Organize PDFs",
    description: "Combine and organize multiple PDFs with drag-drop reordering",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
      </svg>
    ),
    color: "teal",
  },
  {
    id: "change-font",
    name: "Change Font",
    description: "Change text font and style in PDF documents",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    ),
    color: "indigo",
  },

]

export function SplitTool() {
  const [file, setFile] = useState(null)
  const [isSplitting, setIsSplitting] = useState(false)
  const [message, setMessage] = useState("")
  const [progress, setProgress] = useState(0)
  const [mode, setMode] = useState("single")
  const [everyN, setEveryN] = useState(2)
  const [ranges, setRanges] = useState("")
  const [dragActive, setDragActive] = useState(false)
  const [manifest, setManifest] = useState(null)
  const [loadingManifest, setLoadingManifest] = useState(false)
  const [manifestError, setManifestError] = useState("")
  const [manifestProgress, setManifestProgress] = useState(0)
  const manifestAbortRef = useRef(null)

  const handleFileChange = (e) => {
    setFile(e.target.files[0])
  }

  const handleSplitDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const dt = e.dataTransfer
    if (dt && dt.files && dt.files.length) {
      const dropped = Array.from(dt.files).find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      if (dropped) setFile(dropped)
    }
  }

  const fetchManifest = async (fileToUse) => {
    setManifest(null)
    setManifestError("")
    if (!fileToUse) return
    setLoadingManifest(true)
    setManifestProgress(5)
    // cancel any previous manifest request
    if (manifestAbortRef.current) {
      try { manifestAbortRef.current.abort() } catch (e) {}
    }
    const controller = new AbortController()
    manifestAbortRef.current = controller

    // simulate progress while server prepares manifest
    let progress = 5
    const interval = setInterval(() => {
      progress = Math.min(90, progress + Math.floor(Math.random() * 8) + 2)
      setManifestProgress(progress)
    }, 400)
    try {
      const fd = new FormData()
      fd.append('file', fileToUse)
      fd.append('mode', mode)
      if (mode === 'every_n') fd.append('every_n', String(everyN))
      if (mode === 'ranges') fd.append('ranges', ranges)
      const res = await fetch('http://139.59.8.58/api/split/manifest', { method: 'POST', body: fd, signal: controller.signal })
      if (!res.ok) {
        const txt = await res.text()
        setManifestError(txt || 'Failed to get manifest')
      } else {
        const data = await res.json()
        setManifest(data)
        setManifestProgress(100)
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setManifestError('Request cancelled')
      } else {
        setManifestError(err.message)
      }
    } finally {
      setLoadingManifest(false)
      manifestAbortRef.current = null
      setTimeout(() => {
        setManifestProgress(0)
      }, 800)
      clearInterval(interval)
    }
  }

  const handleSplitDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleSplitDragEnter = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const handleSplitDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const handleSplit = async () => {
    if (!file) {
      setMessage("Please select a PDF file to split.")
      return
    }

    setIsSplitting(true)
    setMessage("")
    setProgress(10)

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("mode", mode)
      if (mode === "every_n") formData.append("every_n", String(everyN))
      if (mode === "ranges") formData.append("ranges", ranges)

      setProgress(30)
      const res = await fetch("http://139.59.8.58/api/split", {
        method: "POST",
        body: formData,
      })

      setProgress(70)

      if (res.ok) {
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        // try to get filename from headers
        const disposition = res.headers.get("content-disposition") || ''
        let filename = 'split_pages.zip'
        const match = disposition.match(/filename=([^;]+)/)
        if (match) filename = match[1].replace(/"/g, '')
        a.download = filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        setProgress(100)
        setMessage("Split completed. Download started.")
      } else {
        const text = await res.text()
        setMessage(`Error: ${text}`)
      }
    } catch (err) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setIsSplitting(false)
      setTimeout(() => setProgress(0), 1500)
    }
  }

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
      <div className="flex items-center mb-6">
        <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center mr-4">
          <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4" />
          </svg>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Split PDF</h2>
          <p className="text-gray-600 dark:text-gray-400">Choose how you'd like to split the PDF, then download the result as a ZIP.</p>
        </div>
      </div>

      <div
        className={`border-2 border-dashed ${dragActive ? 'border-green-400 dark:border-green-500 bg-green-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors mb-6`}
        onDrop={handleSplitDrop}
        onDragOver={handleSplitDragOver}
        onDragEnter={handleSplitDragEnter}
        onDragLeave={handleSplitDragLeave}
      >
        <input type="file" accept=".pdf" onChange={handleFileChange} id="split-file-upload" className="hidden" />
        <label htmlFor="split-file-upload" className="cursor-pointer">
          <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop a PDF here or click to browse</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Upload a PDF to see split options</p>
        </label>
      </div>

      {file && (
        <>
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Split options</label>
            <div className="space-y-3">
              <label className="flex items-center space-x-3">
                <input type="radio" name="mode" value="single" checked={mode === 'single'} onChange={() => setMode('single')} />
                <span className="text-sm">Single pages (one file per page)</span>
              </label>

              <label className="flex items-center space-x-3">
                <input type="radio" name="mode" value="every_n" checked={mode === 'every_n'} onChange={() => setMode('every_n')} />
                <span className="text-sm">Every N pages</span>
                {mode === 'every_n' && (
                  <input type="number" min="1" value={everyN} onChange={(e) => setEveryN(Number(e.target.value))} className="ml-3 w-20 rounded-md border px-2 py-1" />
                )}
              </label>

              <label className="flex items-start space-x-3">
                <div>
                  <input type="radio" name="mode" value="ranges" checked={mode === 'ranges'} onChange={() => setMode('ranges')} />
                </div>
                <div>
                  <div className="text-sm">Page ranges</div>
                  <input type="text" placeholder="e.g., 1-3,5,7-9" value={ranges} onChange={(e) => setRanges(e.target.value)} className="mt-1 w-full rounded-md border px-2 py-1" />
                  <p className="text-xs text-gray-500 mt-1">Use commas to separate ranges or pages (1-based).</p>
                </div>
              </label>
            </div>
          </div>
        </>
      )}

      {file && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Selected file</h3>
          <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-red-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</span>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
          </div>
        </div>
      )}

      {file && (
        <div className="mb-6">
          <div className="flex space-x-3">
            <button type="button" onClick={() => fetchManifest(file)} disabled={loadingManifest} className={`px-4 py-2 rounded bg-gradient-to-r ${getColorClasses('blue').button} text-white`} aria-disabled={loadingManifest}>Preview parts</button>
            <button onClick={handleSplit} disabled={isSplitting || !file} className={`px-4 py-2 rounded bg-gradient-to-r ${getColorClasses('green').button} text-white`}>Download ZIP</button>
          </div>
          {loadingManifest && (
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-gray-500">Generating preview...</span>
                <span className="text-sm text-gray-500">{manifestProgress}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div className="bg-green-600 h-2 rounded-full transition-all duration-300" style={{ width: `${manifestProgress}%` }} />
              </div>
            </div>
          )}
          {manifestError && <p className="text-sm text-red-600 mt-3">{manifestError}</p>}
          {manifest && (
            <div className="mt-4 bg-gray-50 dark:bg-gray-700 rounded-md p-3">
              <div className="text-sm font-medium mb-2">Parts ({manifest.count})</div>
              <ul className="space-y-2">
                {manifest.parts.map((p, idx) => (
                  <li key={idx} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">{p.name}</div>
                      <div className="text-xs text-gray-500">{p.pages} pages — {p.size} bytes</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button type="button" onClick={async () => {
                        const fd = new FormData()
                        fd.append('file', file)
                        fd.append('mode', mode)
                        if (mode === 'every_n') fd.append('every_n', String(everyN))
                        if (mode === 'ranges') fd.append('ranges', ranges)
                        fd.append('part_index', String(idx))
                        const res = await fetch('http://139.59.8.58/api/split/part', { method: 'POST', body: fd })
                        if (res.ok) {
                          const blob = await res.blob()
                          const url = window.URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = p.name
                          document.body.appendChild(a)
                          a.click()
                          window.URL.revokeObjectURL(url)
                          document.body.removeChild(a)
                        } else {
                          const txt = await res.text()
                          setMessage(`Error: ${txt}`)
                        }
                      }} className="px-3 py-1 rounded bg-indigo-600 text-white text-sm">Download</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {isSplitting && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Processing...</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div className="bg-green-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
          </div>
        </div>
      )}

      <button onClick={handleSplit} disabled={isSplitting || !file} className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl">
        {isSplitting ? 'Splitting...' : 'Split PDF'}
      </button>

      {message && (
        <div className={`mt-6 p-4 rounded-lg ${message.includes("Error") ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800" : "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"}`}>
          <p className={`text-center font-medium ${message.includes("Error") ? "text-red-800 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}>{message}</p>
        </div>
      )}
    </div>
  )
}

export function MergeTool() {
  const [files, setFiles] = useState([])
  const [isMerging, setIsMerging] = useState(false)
  const [message, setMessage] = useState("")
  const [progress, setProgress] = useState(0)
  const [dragActive, setDragActive] = useState(false)

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files))
  }

  const handleMergeDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const dt = e.dataTransfer
    if (dt && dt.files && dt.files.length) {
      const dropped = Array.from(dt.files).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      if (dropped.length) setFiles((prev) => [...prev, ...dropped])
    }
  }

  const handleMergeDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleMergeDragEnter = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const handleMergeDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const handleMerge = async () => {
    if (files.length < 2) {
      setMessage("Please select at least 2 PDF files to merge.")
      return
    }

    setIsMerging(true)
    setMessage("")
    setProgress(0)

    const formData = new FormData()
    files.forEach((file) => formData.append("files", file))

    try {
      setProgress(25)
      const response = await fetch("http://139.59.8.58/api/merge", {
        method: "POST",
        body: formData,
      })

      setProgress(75)

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "merged.pdf"
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        setProgress(100)
        setMessage("PDFs merged successfully!")
      } else {
        const errorText = await response.text()
        setMessage(`Error: ${errorText}`)
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`)
    } finally {
      setIsMerging(false)
      setTimeout(() => setProgress(0), 2000)
    }
  }

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
      <div className="flex items-center mb-6">
        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center mr-4">
          <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Merge PDFs</h2>
          <p className="text-gray-600 dark:text-gray-400">Combine multiple PDF files into one document</p>
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Select PDF files to merge</label>
        <div
          className={`border-2 border-dashed ${dragActive ? 'border-blue-400 dark:border-blue-500 bg-blue-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors`}
          onDrop={handleMergeDrop}
          onDragOver={handleMergeDragOver}
          onDragEnter={handleMergeDragEnter}
          onDragLeave={handleMergeDragLeave}
        >
          <input type="file" multiple accept=".pdf" onChange={handleFileChange} className="hidden" id="file-upload" />
          <label htmlFor="file-upload" className="cursor-pointer">
            <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop PDF files here or click to browse</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Select multiple PDF files to merge them together</p>
          </label>
        </div>
      </div>

      {files.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Selected files ({files.length})</h3>
            <button
              onClick={() => setFiles([])}
              className="text-xs text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              Clear all
            </button>
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {files.map((file, index) => (
              <div key={index} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3 group">
                <div className="flex items-center flex-1 min-w-0">
                  <svg className="w-5 h-5 text-red-500 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</span>
                </div>
                <div className="flex items-center space-x-2 ml-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button
                    onClick={() => setFiles(files.filter((_, i) => i !== index))}
                    className="p-1 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                    title="Remove file"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isMerging && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Processing...</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
          </div>
        </div>
      )}

      <button onClick={handleMerge} disabled={isMerging || files.length < 2} className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl">
        {isMerging ? (
          <div className="flex items-center justify-center">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Merging PDFs...
          </div>
        ) : (
          "Merge PDFs"
        )}
      </button>

      {message && (
        <div className={`mt-6 p-4 rounded-lg ${message.includes("Error") ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800" : "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"}`}>
          <p className={`text-center font-medium ${message.includes("Error") ? "text-red-800 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}>{message}</p>
        </div>
      )}
    </div>
  )
}

export default function Home() {
  const [selectedTool, setSelectedTool] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleToolSelect = (toolId) => {
    setSelectedTool(toolId)
  }

  // Filter tools based on search query
  const filteredTools = tools.filter(tool => 
    tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.description.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const renderTool = () => {
    switch (selectedTool) {
      case "split":
        return <SplitTool />
      case "merge":
        return <MergeTool />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50 animate-fade-in-down">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3 group">
            <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 shadow-lg group-hover:shadow-blue-500/50">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold gradient-text-animated">PDF Workspace</h1>
          </div>
          <div className="flex items-center space-x-4 md:space-x-6">
            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-6 items-center">
              <Link href="/" className="text-blue-600 dark:text-blue-400 font-medium">Home</Link>
              <Link href="/about" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">About</Link>
              <Link href="/contact" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">Contact</Link>
              <Link 
                href="/file-encryption" 
                className="relative px-3 py-1 text-cyan-400 font-medium rounded-lg border border-cyan-500/50 hover:border-cyan-400 transition-all duration-300 animate-pulse hover:animate-none hover:bg-cyan-500/10"
                style={{ 
                  textShadow: '0 0 10px rgba(34, 211, 238, 0.5), 0 0 20px rgba(34, 211, 238, 0.3)', 
                  boxShadow: '0 0 10px rgba(34, 211, 238, 0.3), inset 0 0 10px rgba(34, 211, 238, 0.1)' 
                }}
              >
                🔐 Encryption
              </Link>
            </nav>
            
            {/* Mobile Encryption Link - Always visible */}
            <Link 
              href="/file-encryption" 
              className="md:hidden relative px-2 py-1 text-cyan-400 text-sm font-medium rounded-lg border border-cyan-500/50"
              style={{ 
                textShadow: '0 0 10px rgba(34, 211, 238, 0.5)', 
                boxShadow: '0 0 8px rgba(34, 211, 238, 0.3)' 
              }}
            >
              🔐
            </Link>
            
            <ThemeToggle />
            
            {/* Mobile Menu Button */}
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
        
        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-4 px-4 animate-fade-in">
            <nav className="flex flex-col space-y-3">
              <Link href="/" className="text-blue-600 dark:text-blue-400 font-medium py-2">Home</Link>
              <Link href="/about" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors py-2">About</Link>
              <Link href="/contact" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors py-2">Contact</Link>
              <Link 
                href="/file-encryption" 
                className="relative px-3 py-2 text-cyan-400 font-medium rounded-lg border border-cyan-500/50 text-center"
                style={{ 
                  textShadow: '0 0 10px rgba(34, 211, 238, 0.5), 0 0 20px rgba(34, 211, 238, 0.3)', 
                  boxShadow: '0 0 10px rgba(34, 211, 238, 0.3), inset 0 0 10px rgba(34, 211, 238, 0.1)' 
                }}
              >
                🔐 File Encryption
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="container mx-auto px-4 py-12">
        {!selectedTool ? (
          <div>
            <div className="text-center mb-12 animate-fade-in-down">
              <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4 gradient-text-animated">Professional PDF Tools</h2>
              <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">Powerful PDF editing tools for business and individuals. Merge, split, compress, and convert PDFs with ease.</p>
            </div>

            {/* Search Bar */}
            <div className="max-w-2xl mx-auto mb-10 animate-fade-in">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search tools... (e.g., merge, convert, compress)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-all duration-300"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              {searchQuery && (
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400 text-center">
                  Found {filteredTools.length} tool{filteredTools.length !== 1 ? 's' : ''} matching "{searchQuery}"
                </p>
              )}
            </div>

            {filteredTools.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredTools.map((tool) => (
                  <a key={tool.id} href={`/${tool.id}`} className={`tool-card ${getColorClasses(tool.color).card} rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 p-6 cursor-pointer transform hover:scale-105 hover:-translate-y-1 border border-gray-100 dark:border-gray-700 group block btn-press`}>
                    <div className="flex items-center mb-4">
                      <div className={`${getColorClasses(tool.color).bg} w-12 h-12 rounded-xl flex items-center justify-center mr-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300`}>
                        <div className={`${getColorClasses(tool.color).text} icon-spin-hover`}>{tool.icon}</div>
                      </div>
                      <h3 className={`text-lg font-bold text-gray-900 dark:text-white transition-colors ${getColorClasses(tool.color).hoverText}`}>{tool.name}</h3>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 mb-6 leading-relaxed">{tool.description}</p>
                    <span className={`w-full inline-block text-center bg-gradient-to-r ${getColorClasses(tool.color).button} text-white font-semibold py-3 px-4 rounded-lg transition-all duration-300 shadow-md hover:shadow-lg transform group-hover:scale-105 ripple`}>Use Tool</span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 animate-fade-in">
                <svg className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-2">No tools found</h3>
                <p className="text-gray-500 dark:text-gray-400">Try a different search term like "merge", "convert", or "compress"</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="mt-4 px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
                >
                  Show all tools
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="animate-fade-in">
            <button onClick={() => setSelectedTool(null)} className="mb-6 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-medium py-2 px-4 rounded-md transition-all duration-300 btn-press hover:-translate-y-0.5">← Back to Tools</button>
            {renderTool()}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

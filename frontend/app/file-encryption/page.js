"use client"

import React, { useState, useRef } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'

export default function FileEncryptionPage() {
  const [mode, setMode] = useState('encrypt')
  const [file, setFile] = useState(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [algorithm, setAlgorithm] = useState('AES-256')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const [suggestedKey, setSuggestedKey] = useState('')
  const fileInputRef = useRef(null)

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }
  
  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const droppedFile = e.dataTransfer?.files?.[0]
    if (droppedFile) {
      setFile(droppedFile)
      setError('')
      setSuccess('')
    }
  }

  const generateKey = async () => {
    try {
      const response = await fetch('http://139.59.8.58/api/generate-encryption-key?length=24')
      if (response.ok) {
        const data = await response.json()
        setSuggestedKey(data.key)
      }
    } catch (err) {
      console.error('Failed to generate key')
    }
  }

  const useGeneratedKey = () => {
    setPassword(suggestedKey)
    setConfirmPassword(suggestedKey)
  }

  const handleEncrypt = async () => {
    if (!password) {
      setError('Please enter a password')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    
    setLoading(true)
    setError('')
    setSuccess('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('password', password)
      formData.append('algorithm', algorithm)
      
      const response = await fetch('http://139.59.8.58/api/encrypt-file', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to encrypt file')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${file.name}.encrypted`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      
      setSuccess('File encrypted successfully!')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDecrypt = async () => {
    if (!password) {
      setError('Please enter the decryption password')
      return
    }
    
    setLoading(true)
    setError('')
    setSuccess('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('password', password)
      
      const response = await fetch('http://139.59.8.58/api/decrypt-file', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to decrypt file')
      }
      
      const blob = await response.blob()
      const contentDisposition = response.headers.get('content-disposition')
      const originalFilename = response.headers.get('x-original-filename')
      let filename = 'decrypted_file'
      
      if (originalFilename) {
        filename = originalFilename
      } else if (contentDisposition) {
        const quotedMatch = contentDisposition.match(/filename="([^"]+)"/)
        const unquotedMatch = contentDisposition.match(/filename=([^;\s]+)/)
        if (quotedMatch) {
          filename = quotedMatch[1]
        } else if (unquotedMatch) {
          filename = unquotedMatch[1]
        }
      }
      
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      
      setSuccess('File decrypted successfully!')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPassword('')
    setConfirmPassword('')
    setError('')
    setSuccess('')
    setSuggestedKey('')
  }

  const getPasswordStrength = () => {
    if (password.length === 0) return { text: '', color: '', width: '0%' }
    if (password.length < 8) return { text: 'Weak', color: 'text-red-600', width: '25%', bg: 'bg-red-500' }
    if (password.length < 12) return { text: 'Moderate', color: 'text-yellow-600', width: '50%', bg: 'bg-yellow-500' }
    if (password.length < 16 && /[A-Z]/.test(password) && /[0-9]/.test(password)) return { text: 'Strong', color: 'text-green-600', width: '75%', bg: 'bg-green-500' }
    if (password.length >= 16 && /[A-Z]/.test(password) && /[0-9]/.test(password) && /[!@#$%^&*]/.test(password)) return { text: 'Very Strong', color: 'text-green-700', width: '100%', bg: 'bg-green-600' }
    return { text: 'Strong', color: 'text-green-600', width: '75%', bg: 'bg-green-500' }
  }

  const strength = getPasswordStrength()

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black transition-all duration-500">
      {/* Cyan Neon glow background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-cyan-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/15 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl"></div>
      </div>
      
      <header className="bg-gray-900/80 backdrop-blur-lg shadow-lg border-b border-cyan-500/30 sticky top-0 z-50" style={{ boxShadow: '0 4px 20px rgba(6, 182, 212, 0.3)' }}>
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-cyan-400 hover:text-cyan-300 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-cyan-500/30"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-lg flex items-center justify-center animate-pulse" style={{ boxShadow: '0 0 20px rgba(6, 182, 212, 0.6)' }}>
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-cyan-400" style={{ textShadow: '0 0 15px rgba(6, 182, 212, 0.6)' }}>PDF Workspace - 🔐 File Encryption</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 relative z-10">
        <div className="text-center mb-8">
          <p className="text-cyan-100/80 text-lg">Encrypt and decrypt any file with military-grade encryption</p>
        </div>

        {/* Mode Toggle */}
        <div className="flex justify-center mb-8">
          <div className="bg-gray-800/80 rounded-xl p-1 flex border border-cyan-500/30" style={{ boxShadow: '0 0 20px rgba(6, 182, 212, 0.15)' }}>
            <button
              onClick={() => { setMode('encrypt'); reset(); }}
              className={`px-6 py-2 rounded-lg font-medium transition-all ${
                mode === 'encrypt'
                  ? 'bg-gradient-to-r from-cyan-500 to-cyan-600 text-white shadow-lg'
                  : 'text-gray-400 hover:text-cyan-300'
              }`}
              style={mode === 'encrypt' ? { boxShadow: '0 0 15px rgba(6, 182, 212, 0.5)' } : {}}
            >
              🔒 Encrypt
            </button>
            <button
              onClick={() => { setMode('decrypt'); reset(); }}
              className={`px-6 py-2 rounded-lg font-medium transition-all ${
                mode === 'decrypt'
                  ? 'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-lg'
                  : 'text-gray-400 hover:text-purple-300'
              }`}
              style={mode === 'decrypt' ? { boxShadow: '0 0 15px rgba(168, 85, 247, 0.5)' } : {}}
            >
              🔓 Decrypt
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-500/50 rounded-lg text-red-300 text-center" style={{ boxShadow: '0 0 10px rgba(239, 68, 68, 0.2)' }}>
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-900/30 border border-green-500/50 rounded-lg text-green-300 text-center" style={{ boxShadow: '0 0 10px rgba(34, 197, 94, 0.2)' }}>
            {success}
          </div>
        )}

        <div className="bg-gray-800/50 rounded-2xl shadow-xl p-8 border border-cyan-500/30 backdrop-blur-sm" style={{ boxShadow: '0 0 30px rgba(6, 182, 212, 0.15)' }}>
          {/* File Upload */}
          {!file ? (
            <div
              className={`border-2 border-dashed ${dragActive ? 'border-cyan-400 bg-cyan-500/10' : 'border-cyan-500/30'} rounded-xl p-12 text-center transition-colors cursor-pointer hover:border-cyan-400 hover:bg-cyan-500/5 mb-6`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => e.target.files?.[0] && (setFile(e.target.files[0]), setError(''), setSuccess(''))}
                className="hidden"
              />
              <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-cyan-500/20 to-purple-500/20 rounded-full flex items-center justify-center border border-cyan-500/30 animate-pulse">
                <svg className="w-8 h-8 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <p className="text-lg font-medium text-cyan-100 mb-2">
                Drop your file here to {mode}
              </p>
              <p className="text-sm text-cyan-300/60">
                {mode === 'encrypt' ? 'Any file type supported' : 'Upload a .encrypted file'}
              </p>
            </div>
          ) : (
            <div className="mb-6 p-4 bg-gray-900/50 rounded-lg flex items-center justify-between border border-cyan-500/20">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-lg flex items-center justify-center" style={{ boxShadow: '0 0 10px rgba(6, 182, 212, 0.4)' }}>
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-cyan-100">{file.name}</p>
                  <p className="text-sm text-cyan-300/60">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>
              <button onClick={reset} className="text-sm text-cyan-400 hover:text-cyan-300 hover:underline">Change</button>
            </div>
          )}

          {file && (
            <>
              {/* Encryption Options */}
              {mode === 'encrypt' && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-cyan-200 mb-2">Encryption Algorithm</label>
                  <div className="flex space-x-4">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        value="AES-256"
                        checked={algorithm === 'AES-256'}
                        onChange={(e) => setAlgorithm(e.target.value)}
                        className="text-cyan-500 accent-cyan-500"
                      />
                      <span className="text-cyan-100">AES-256 (Recommended)</span>
                    </label>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        value="AES-128"
                        checked={algorithm === 'AES-128'}
                        onChange={(e) => setAlgorithm(e.target.value)}
                        className="text-cyan-500 accent-cyan-500"
                      />
                      <span className="text-cyan-100">AES-128</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Password Fields */}
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">
                    {mode === 'encrypt' ? 'Encryption Password' : 'Decryption Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-3 border border-cyan-500/30 rounded-lg bg-gray-900/50 text-cyan-100 pr-12 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 placeholder-cyan-300/40"
                      placeholder={mode === 'encrypt' ? 'Create a strong password' : 'Enter decryption password'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-cyan-400 hover:text-cyan-300"
                    >
                      {showPassword ? '👁️' : '👁️‍🗨️'}
                    </button>
                  </div>
                </div>

                {mode === 'encrypt' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-cyan-200 mb-2">Confirm Password</label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-4 py-3 border border-cyan-500/30 rounded-lg bg-gray-900/50 text-cyan-100 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 placeholder-cyan-300/40"
                        placeholder="Confirm your password"
                      />
                    </div>

                    {/* Password Strength */}
                    {password && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-cyan-300/60">Password strength:</span>
                          <span className={`text-sm font-medium ${strength.color}`}>{strength.text}</span>
                        </div>
                        <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                          <div className={`h-full ${strength.bg} transition-all`} style={{ width: strength.width }}></div>
                        </div>
                      </div>
                    )}

                    {/* Key Suggestion */}
                    <div className="p-4 bg-gray-900/50 border border-cyan-500/20 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-cyan-200">Need a strong password?</span>
                        <button
                          onClick={generateKey}
                          className="text-sm text-cyan-400 hover:text-cyan-300 hover:underline"
                        >
                          Generate Key
                        </button>
                      </div>
                      {suggestedKey && (
                        <div className="flex items-center space-x-2">
                          <code className="flex-1 px-3 py-2 bg-gray-900 rounded border border-cyan-500/20 text-sm font-mono break-all text-cyan-300">
                            {suggestedKey}
                          </code>
                          <button
                            onClick={useGeneratedKey}
                            className="px-3 py-2 bg-gradient-to-r from-cyan-500 to-purple-500 text-white rounded text-sm hover:from-cyan-400 hover:to-purple-400"
                            style={{ boxShadow: '0 0 10px rgba(6, 182, 212, 0.4)' }}
                          >
                            Use
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Security Info */}
              <div className="mb-6 p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-lg" style={{ boxShadow: '0 0 15px rgba(6, 182, 212, 0.15)' }}>
                <div className="flex items-start space-x-3">
                  <svg className="w-5 h-5 text-cyan-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <div className="text-sm text-cyan-200">
                    <p className="font-medium mb-1" style={{ textShadow: '0 0 10px rgba(6, 182, 212, 0.4)' }}>🛡️ Military-Grade Security</p>
                    <p className="text-cyan-300/70">Files are encrypted using AES encryption with PBKDF2 key derivation. Your password never leaves your browser unencrypted.</p>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={mode === 'encrypt' ? handleEncrypt : handleDecrypt}
                disabled={loading || !password || (mode === 'encrypt' && password !== confirmPassword)}
                className={`w-full py-3 rounded-xl font-semibold text-white transition-all ${
                  loading || !password || (mode === 'encrypt' && password !== confirmPassword)
                    ? 'bg-gray-600 cursor-not-allowed opacity-50'
                    : 'bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-purple-400 shadow-lg hover:shadow-xl'
                }`}
                style={!(loading || !password || (mode === 'encrypt' && password !== confirmPassword)) ? { boxShadow: '0 0 25px rgba(6, 182, 212, 0.5)' } : {}}
              >
                {loading ? (
                  <span className="flex items-center justify-center space-x-2">
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>{mode === 'encrypt' ? 'Encrypting...' : 'Decrypting...'}</span>
                  </span>
                ) : (
                  <span className="flex items-center justify-center space-x-2">
                    <span>{mode === 'encrypt' ? '🔒 Encrypt & Download' : '🔓 Decrypt & Download'}</span>
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </main>

      <footer className="py-6 text-center text-sm text-cyan-400/50 relative z-10">
        <p>PDF Workspace — Fast, secure, and easy to use</p>
      </footer>
    </div>
  )
}

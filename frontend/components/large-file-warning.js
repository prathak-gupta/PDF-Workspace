"use client"

import React from 'react'

/**
 * Large File Warning Component
 * Shows a warning notification when a file is larger than the specified threshold
 * 
 * @param {Object} props
 * @param {File} props.file - The file object to check
 * @param {number} props.thresholdMB - Size threshold in MB (default: 5)
 * @param {string} props.className - Additional CSS classes
 */
export function LargeFileWarning({ file, thresholdMB = 5, className = "" }) {
  if (!file) return null
  
  const fileSizeMB = file.size / 1024 / 1024
  
  if (fileSizeMB < thresholdMB) return null
  
  return (
    <div className={`p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg ${className}`}>
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0">
          <svg className="w-5 h-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-200">Large File Detected</h4>
          <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
            This file is <span className="font-medium">{fileSizeMB.toFixed(1)} MB</span>. Processing may take longer than usual. Please be patient.
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * Upload Progress Component
 * Shows upload progress indicator
 * 
 * @param {Object} props
 * @param {number} props.progress - Progress percentage (0-100)
 * @param {boolean} props.isUploading - Whether upload is in progress
 * @param {string} props.label - Custom label text
 * @param {string} props.color - Color theme (blue, green, red, amber, violet)
 */
export function UploadProgress({ progress, isUploading, label = "Uploading...", color = "blue" }) {
  if (!isUploading) return null
  
  const colorClasses = {
    blue: "bg-blue-600",
    green: "bg-green-600",
    red: "bg-red-600",
    amber: "bg-amber-600",
    violet: "bg-violet-600",
    cyan: "bg-cyan-600",
    indigo: "bg-indigo-600"
  }
  
  const bgColor = colorClasses[color] || colorClasses.blue
  
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
        <span className="text-sm text-gray-500 dark:text-gray-400">{Math.round(progress)}%</span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
        <div 
          className={`${bgColor} h-2 rounded-full transition-all duration-300 ease-out`} 
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}

export default LargeFileWarning

import React from 'react'
import '../styles/Toast.css'

export const ToastContainer = ({ children }) => {
  return (
    <div className="toast-container">
      {children}
    </div>
  )
}

const Toast = ({ message, type = 'info' }) => {
  const getIcon = () => {
    switch (type) {
      case 'success':
        return '✅'
      case 'error':
        return '❌'
      case 'warning':
        return '⚠️'
      case 'info':
      default:
        return 'ℹ️'
    }
  }

  return (
    <div className={`toast ${type}`}>
      <span className="toast-icon">{getIcon()}</span>
      <span className="toast-message">{message}</span>
    </div>
  )
}

export default Toast

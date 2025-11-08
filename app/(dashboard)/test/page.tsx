'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function TestPage() {
  const router = useRouter()
  const [message, setMessage] = useState('Testing redirect behavior...')

  useEffect(() => {
    setMessage('Current path: ' + window.location.pathname)
  }, [])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center p-8 bg-card rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold mb-4">Test Page</h1>
        <p className="mb-4">{message}</p>
        <button 
          onClick={() => router.push('/import')}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          Go to Import Page
        </button>
      </div>
    </div>
  )
}
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { domain, token } = await request.json()

    if (!domain || !token) {
      return NextResponse.json(
        { error: 'Domain and token are required' },
        { status: 400 }
      )
    }

    const baseUrl = domain.startsWith('http') ? domain : `https://${domain}`
    
    // Fetch courses from Canvas API
    const coursesResponse = await fetch(`${baseUrl}/api/v1/courses`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    if (!coursesResponse.ok) {
      const errorText = await coursesResponse.text()
      return NextResponse.json(
        { error: `Failed to fetch courses: ${coursesResponse.status} ${coursesResponse.statusText}`, details: errorText },
        { status: coursesResponse.status }
      )
    }

    const courses = await coursesResponse.json()
    return NextResponse.json({ courses })

  } catch (error) {
    console.error('Canvas API Error:', error)
    return NextResponse.json(
      { error: `Canvas API Error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    )
  }
}

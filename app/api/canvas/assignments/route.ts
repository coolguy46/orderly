import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { domain, token, courseId } = await request.json()

    if (!domain || !token || !courseId) {
      return NextResponse.json(
        { error: 'Domain, token, and courseId are required' },
        { status: 400 }
      )
    }

    const baseUrl = domain.startsWith('http') ? domain : `https://${domain}`
    
    // Fetch assignments for a specific course from Canvas API
    const assignmentsResponse = await fetch(`${baseUrl}/api/v1/courses/${courseId}/assignments`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    if (!assignmentsResponse.ok) {
      const errorText = await assignmentsResponse.text()
      return NextResponse.json(
        { error: `Failed to fetch assignments: ${assignmentsResponse.status} ${assignmentsResponse.statusText}`, details: errorText },
        { status: assignmentsResponse.status }
      )
    }

    const assignments = await assignmentsResponse.json()
    return NextResponse.json({ assignments })

  } catch (error) {
    console.error('Canvas API Error:', error)
    return NextResponse.json(
      { error: `Canvas API Error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    )
  }
}

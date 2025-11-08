import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    
    // Get auth token from Authorization header (preferred method)
    let authToken = request.headers.get('Authorization')?.replace('Bearer ', '')
    
    // If no auth header, try cookies as fallback
    if (!authToken) {
      authToken = cookieStore.get('sb-xonixtubwwaafidflazs-auth-token')?.value
    }
    
    if (!authToken) {
      return NextResponse.json(
        { error: 'No authentication token provided' },
        { status: 401 }
      )
    }
    
    // Create Supabase client with auth token
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${authToken}`
          }
        }
      }
    )
    
    // Verify user authentication using the token directly
    const { data: { user }, error: authError } = await supabase.auth.getUser(authToken)
    
    if (authError || !user) {
      return NextResponse.json(
        { error: `Unauthorized: ${authError?.message || 'No user found'}` },
        { status: 401 }
      )
    }

    // Parse and validate request body
    let requestBody
    try {
      requestBody = await request.json()
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      )
    }

    const { 
      assignmentId, 
      title, 
      description, 
      dueDate, 
      courseName, 
      pointsPossible, 
      submissionTypes 
    } = requestBody

    if (!assignmentId || !title) {
      return NextResponse.json(
        { error: 'Assignment ID and title are required' },
        { status: 400 }
      )
    }

    // Calculate days until due (handle null due dates)
    let daysUntilDue = null
    let dueDateText = "No due date specified"
    
    if (dueDate) {
      const dueDateTime = new Date(dueDate)
      const now = new Date()
      daysUntilDue = Math.ceil((dueDateTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      dueDateText = `Due in ${daysUntilDue} days (${dueDateTime.toLocaleDateString()})`
    }

    // Create time-focused prompt for Gemini
    const timeContext = daysUntilDue ? `${daysUntilDue} days remaining` : 'flexible timeline'
    const startDate = new Date()
    const endDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Default 7 days if no due date
    
    const prompt = `Create a detailed, actionable task schedule for this assignment. Focus on breaking down the work into specific, manageable tasks with realistic time estimates.

ASSIGNMENT DETAILS:
- Title: ${title}
- Course: ${courseName || 'Not specified'}
- Due Date: ${dueDateText}
- Points: ${pointsPossible || 'Not specified'}
- Submission Types: ${submissionTypes?.join(', ') || 'Not specified'}
- Description: ${description || 'No description provided'}
- Time Available: ${timeContext}
- Start Date: ${startDate.toISOString().split('T')[0]}
- End Date: ${endDate.toISOString().split('T')[0]}

IMPORTANT REQUIREMENTS:
- All dates must be between ${startDate.toISOString().split('T')[0]} and ${endDate.toISOString().split('T')[0]}
- Tasks should be specific and actionable (e.g., "Research topic X" rather than "Do research")
- Include realistic time estimates for each task (0.5-3 hours)
- Assign appropriate priorities (low, medium, high, critical)
- Ensure the schedule is achievable within the time constraints

REQUIRED OUTPUT FORMAT (JSON):
{
  "tasks": [
    {
      "title": "Specific actionable task",
      "description": "Detailed description of what needs to be done",
      "due_date": "YYYY-MM-DD (must be between start and end date)",
      "priority": "low|medium|high|critical",
      "estimated_hours": number (0.5-3 hours),
      "completed": false
    }
  ]
}

Generate a realistic, actionable task schedule with 5-10 tasks. Make dates logical and progressive, hours realistic, and priorities appropriate to the due date.

Return ONLY the JSON object with the tasks array. Do not include any other text or formatting.`

    // Call Google Gemini API
    const geminiApiKey = process.env.GEMINI_API_KEY
    if (!geminiApiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured' },
        { status: 500 }
      )
    }

    const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
        }
      })
    })

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text()
      console.error('Gemini API Error:', errorText)
      return NextResponse.json(
        { error: 'Failed to generate schedule from AI service' },
        { status: 500 }
      )
    }

    const geminiData = await geminiResponse.json()
    
    if (!geminiData.candidates || geminiData.candidates.length === 0) {
      return NextResponse.json(
        { error: 'No schedule generated by AI service' },
        { status: 500 }
      )
    }

    const rawSchedule = geminiData.candidates[0].content.parts[0].text
    
    // Try to parse the JSON response from Gemini
    let parsedSchedule
    try {
      // Clean up the response - remove any markdown formatting
      const cleanedResponse = rawSchedule
        .replace(/\`\`\`json\\n?/g, '')
        .replace(/\`\`\`\\n?/g, '')
        .trim()
      
      parsedSchedule = JSON.parse(cleanedResponse)
      
      return NextResponse.json({ 
        schedule: JSON.stringify(parsedSchedule), // Store as string for database
        parsedData: parsedSchedule, // Send parsed data for immediate use
        assignmentId,
        generatedAt: new Date().toISOString()
      })
      
    } catch (parseError) {
      // If parsing fails, return as plain text
      return NextResponse.json({ 
        schedule: rawSchedule,
        assignmentId,
        generatedAt: new Date().toISOString()
      })
    }

  } catch (error) {
    console.error('Schedule Generation Error:', error)
    return NextResponse.json(
      { error: `Schedule Generation Error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    )
  }
}
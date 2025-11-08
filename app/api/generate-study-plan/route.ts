import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    
    // Debug: Log all cookies to find the correct auth token name
    console.log('Available cookies:', Array.from(cookieStore.getAll()).map(c => c.name))
    
    // Get auth token from Authorization header (preferred method)
    let authToken = request.headers.get('Authorization')?.replace('Bearer ', '')
    
    // If no auth header, try cookies as fallback
    if (!authToken) {
      // Look for any cookie that ends with '-auth-token'
      const cookiesArray = Array.from(cookieStore.getAll());
      const authCookie = cookiesArray.find(cookie => cookie.name.endsWith('-auth-token'));
      authToken = authCookie?.value;
    }
    
    console.log('Auth token found:', !!authToken)
    
    if (!authToken) {
      return NextResponse.json(
        { error: 'No authentication token provided' },
        { status: 401 }
      )
    }
    
    // Parse and validate request body FIRST
    let requestBody
    try {
      requestBody = await request.json()
      console.log('Request body received:', requestBody)
    } catch (error) {
      console.log('Failed to parse request body:', error)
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

    console.log('Parsed fields:', { assignmentId, title, dueDate })

    if (!assignmentId || !title) {
      console.log('Missing required fields:', { assignmentId, title })
      return NextResponse.json(
        { error: 'Assignment ID and title are required' },
        { status: 400 }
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
    
    console.log('Auth check result:', { user: !!user, error: authError?.message })
    
    if (authError || !user) {
      return NextResponse.json(
        { error: `Unauthorized: ${authError?.message || 'No user found'}` },
        { status: 401 }
      )
    }

    // Verify the assignment exists and belongs to the user
    const { data: assignmentData, error: assignmentError } = await supabase
      .from('assignments')
      .select('*')
      .eq('id', assignmentId)
      .eq('user_id', user.id)
      .single()

    if (assignmentError || !assignmentData) {
      console.log('Assignment not found or access denied:', { assignmentId, userId: user.id, error: assignmentError?.message })
      return NextResponse.json(
        { error: 'Assignment not found or access denied' },
        { status: 404 }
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
    
    const prompt = `Create a detailed, time-specific study plan for this assignment. Focus on exact scheduling and time management.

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
- Milestones should have realistic completion percentages (25%, 50%, 75%, 100%)
- Progress should be cumulative and logical
- Daily schedules should have realistic 1-3 hour study sessions
- Phase hours should add up to total estimated hours

REQUIRED OUTPUT FORMAT (JSON):
{
  "overview": {
    "totalEstimatedHours": number (realistic 3-20 hours based on assignment complexity),
    "difficulty": "Easy|Medium|Hard",
    "priority": "Low|Medium|High|Critical"
  },
  "phases": [
    {
      "name": "Phase name (e.g., Research, Planning, Writing, Review)",
      "description": "What to accomplish in this phase",
      "estimatedHours": number,
      "daysFromStart": number (0-based, realistic spacing),
      "tasks": [
        {
          "task": "Specific actionable task",
          "duration": "1-3 hours",
          "timeOfDay": "Morning|Afternoon|Evening",
          "priority": "Low|Medium|High",
          "completed": false
        }
      ]
    }
  ],
  "dailySchedule": [
    {
      "day": number (1-based),
      "date": "YYYY-MM-DD (must be between start and end date)",
      "totalHours": number (1-4 hours max per day),
      "sessions": [
        {
          "time": "9:00 AM|2:00 PM|7:00 PM (realistic study times)",
          "duration": "1-2 hours",
          "activity": "Specific study activity",
          "phase": "Phase name from above",
          "focus": "What to focus on during this session"
        }
      ]
    }
  ],
  "milestones": [
    {
      "name": "Milestone name (e.g., Research Complete, First Draft, Final Review)",
      "dueDate": "YYYY-MM-DD (realistic dates between start and end)",
      "description": "What should be completed by this milestone",
      "percentage": number (25, 50, 75, or 100 - cumulative progress)
    }
  ],
  "tips": [
    "Practical time management tip",
    "Study strategy specific to this assignment type"
  ]
}

Generate a realistic, actionable study plan. Make dates logical and progressive, hours realistic, and milestones meaningful.

Format the response in a clear, organized manner with bullet points and sections. Make it actionable and specific to this assignment.`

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
        { error: `Failed to generate study plan from AI service: ${errorText}` },
        { status: 500 }
      )
    }

    const geminiData = await geminiResponse.json()
    
    if (!geminiData.candidates || geminiData.candidates.length === 0) {
      return NextResponse.json(
        { error: 'No study plan generated by AI service' },
        { status: 500 }
      )
    }

    // Check if we have valid content
    if (!geminiData.candidates[0].content || !geminiData.candidates[0].content.parts || geminiData.candidates[0].content.parts.length === 0) {
      return NextResponse.json(
        { error: 'Invalid response format from AI service' },
        { status: 500 }
      )
    }

    const rawStudyPlan = geminiData.candidates[0].content.parts[0].text
    
    console.log('Raw Gemini response:', rawStudyPlan.substring(0, 200) + '...')
    
    // Try to parse the JSON response from Gemini
    let parsedStudyPlan
    try {
      // Clean up the response - remove any markdown formatting and extract JSON
      let cleanedResponse = rawStudyPlan
        .replace(/```json\\n?/g, '')
        .replace(/```\\n?/g, '')
        .trim()
      
      // Handle case where Gemini might wrap JSON in other text
      const jsonStart = cleanedResponse.indexOf('{')
      const jsonEnd = cleanedResponse.lastIndexOf('}')
      
      if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
        cleanedResponse = cleanedResponse.substring(jsonStart, jsonEnd + 1)
      }
      
      parsedStudyPlan = JSON.parse(cleanedResponse)
      console.log('Successfully parsed structured study plan')
      
      return NextResponse.json({ 
        studyPlan: JSON.stringify(parsedStudyPlan), // Store as string for database
        parsedData: parsedStudyPlan, // Send parsed data for immediate use
        assignmentId,
        generatedAt: new Date().toISOString()
      })
      
    } catch (parseError) {
      console.log('Failed to parse as JSON, returning as plain text:', parseError)
      
      // If parsing fails, return as plain text with error info
      return NextResponse.json({ 
        studyPlan: rawStudyPlan,
        assignmentId,
        generatedAt: new Date().toISOString(),
        parseError: parseError instanceof Error ? parseError.message : 'Unknown parsing error'
      })
    }

  } catch (error) {
    console.error('Study Plan Generation Error:', error)
    return NextResponse.json(
      { error: `Study Plan Generation Error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    )
  }
}

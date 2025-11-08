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

    const { assignments } = requestBody

    if (!assignments || !Array.isArray(assignments) || assignments.length === 0) {
      return NextResponse.json(
        { error: 'Assignments array is required' },
        { status: 400 }
      )
    }

    // Create a summary of assignments for the prompt
    const assignmentsSummary = assignments.map((assignment: any) => ({
      title: assignment.title,
      course: assignment.course_name || 'Not specified',
      dueDate: assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : 'No due date',
      daysUntilDue: assignment.due_date ? 
        Math.ceil((new Date(assignment.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : 
        null,
      points: assignment.points_possible || 'Not specified'
    }))

    // Determine the overall time frame
    const startDate = new Date()
    const endDate = new Date()
    endDate.setDate(startDate.getDate() + 30) // Default to 30 days lookahead

    const prompt = `Create a comprehensive task schedule that optimizes time across all assignments. Prioritize tasks based on due dates, points, and complexity.

ASSIGNMENTS:
${assignmentsSummary.map((a: any, i: number) => 
  `${i+1}. ${a.title} (${a.course}) - ${a.daysUntilDue !== null ? 
    (a.daysUntilDue < 0 ? `${Math.abs(a.daysUntilDue)} days overdue` : 
     a.daysUntilDue === 0 ? 'Due today' : 
     `${a.daysUntilDue} days left`) : 
    'No due date'} - ${a.points} points`
).join('\n')}

IMPORTANT REQUIREMENTS:
- All dates must be between ${startDate.toISOString().split('T')[0]} and ${endDate.toISOString().split('T')[0]}
- Prioritize assignments with closer due dates and higher point values
- Break down complex assignments into smaller tasks
- Distribute workload evenly across days to avoid burnout
- Include buffer time for unexpected delays
- Assign appropriate priorities (low, medium, high, critical)

REQUIRED OUTPUT FORMAT (JSON):
{
  "tasks": [
    {
      "title": "Specific actionable task",
      "description": "Detailed description of what needs to be done",
      "due_date": "YYYY-MM-DD (must be between start and end date)",
      "assignment_title": "Title of the assignment this task belongs to",
      "priority": "low|medium|high|critical",
      "estimated_hours": number (0.5-3 hours),
      "completed": false
    }
  ]
}

Generate a realistic, actionable task schedule with 10-20 tasks that optimizes time across all assignments. Make dates logical and progressive, hours realistic, and priorities appropriate to the due dates and point values.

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
          maxOutputTokens: 4096, // Increased for longer response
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
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim()
      
      parsedSchedule = JSON.parse(cleanedResponse)
      
      // Save the schedule to the database
      const { error: saveError } = await supabase
        .from('assignment_schedules')
        .insert({
          user_id: user.id,
          title: 'AI Generated Schedule',
          content: JSON.stringify(parsedSchedule),
          generated_at: new Date().toISOString()
        });
      
      if (saveError) {
        console.error('Error saving schedule to database:', saveError);
      }
      
      return NextResponse.json({ 
        schedule: JSON.stringify(parsedSchedule), // Store as string for database
        parsedData: parsedSchedule, // Send parsed data for immediate use
        generatedAt: new Date().toISOString()
      })
      
    } catch (parseError) {
      // If parsing fails, return as plain text
      return NextResponse.json({ 
        schedule: rawSchedule,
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
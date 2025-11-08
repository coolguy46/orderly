'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import type { User } from '@supabase/supabase-js'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ScrollArea } from '@/components/ui/scroll-area'
import { 
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  AlertTriangle,
  Target,
  Users,
  Home,
  ArrowLeft,
  Settings,
  RefreshCw
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface CanvasAssignment {
  id: number
  name: string
  description: string
  due_at: string | null
  points_possible: number
  course_id: number
  submission_types: string[]
  course_name?: string
}

interface CourseWithAssignments {
  course: CanvasCourse
  assignments: CanvasAssignment[]
  error?: string
  hasPermission: boolean
}

interface CanvasCourse {
  id: number
  name: string
  course_code: string
}

interface CanvasToken {
  canvas_domain: string
  access_token: string
}

export default function ImportPage() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [canvasToken, setCanvasToken] = useState<CanvasToken | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [importProgress, setImportProgress] = useState('')
  const [progressValue, setProgressValue] = useState(0)
  const router = useRouter()
  const supabase = createClientComponentClient()
  const headerCheckboxRef = useRef<HTMLInputElement>(null)

  const [view, setView] = useState('loading') // 'loading', 'selection', 'importing', 'complete'
  const [assignments, setAssignments] = useState<CanvasAssignment[]>([])
  const [coursesWithAssignments, setCoursesWithAssignments] = useState<CourseWithAssignments[]>([])
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<number[]>([])
  const [expandedCourses, setExpandedCourses] = useState<string[]>([])

  const fetchCanvasToken = async (user: User) => {
    console.log('Getting canvas token for user:', user.id)
    const { data: tokenData, error: tokenError } = await supabase
      .from('canvas_tokens')
      .select('canvas_domain, access_token, created_at, updated_at')
      .eq('user_id', user.id)
      .single()
    
    console.log('Token data with timestamps:', tokenData, 'Token error:', tokenError)
    
    if (tokenError || !tokenData) {
      // If no token, show a message to set up Canvas connection
      console.log('No token found, showing no_token view')
      setView('no_token')
      setLoading(false)
      return
    }
    
    console.log('Token found, last updated:', tokenData.updated_at, 'Token preview:', tokenData.access_token?.substring(0, 10) + '...')
    setCanvasToken(tokenData)
    await fetchAssignments(tokenData.canvas_domain, tokenData.access_token)
  }

  useEffect(() => {
    console.log('Import page loaded')
    const getUser = async () => {
      console.log('Getting user')
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      console.log('User:', user, 'User error:', userError)
      
      // Since we're wrapped by AuthWrapper, user should always exist
      // But we still need to handle the case where it might not be ready yet
      if (!user) {
        console.log('User not ready yet, waiting...')
        return
      }
      
      setUser(user)
      await fetchCanvasToken(user)
    }

    getUser()
  }, [router, supabase])

  // Listen for changes to canvas_tokens table
  useEffect(() => {
    if (!user) return;

    console.log('Setting up real-time subscription for user:', user.id)

    const handleTokenChange = (payload: any) => {
      console.log('🔄 Canvas token changed via real-time:', payload)
      if (user) {
        fetchCanvasToken(user)
      }
    }

    const channel = supabase
      .channel('canvas-token-changes')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'canvas_tokens',
          filter: `user_id=eq.${user.id}`
        },
        handleTokenChange
      )
      .subscribe((status) => {
        console.log('Real-time subscription status:', status)
      })

    return () => {
      console.log('Cleaning up real-time subscription')
      supabase.removeChannel(channel)
    }
  }, [user, supabase])

  const fetchAssignments = async (domain: string, token: string) => {
    setImportProgress('Connecting to Canvas...')
    setProgressValue(10)
    setError('')
    
    try {
      const coursesResponse = await fetch('/api/canvas/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain, token })
      })

      if (!coursesResponse.ok) {
        const errorData = await coursesResponse.json()
        throw new Error(errorData.error || `Failed to fetch courses: ${coursesResponse.statusText}`)
      }

      const { courses }: { courses: CanvasCourse[] } = await coursesResponse.json()
      setImportProgress(`Found ${courses.length} courses. Fetching assignments...`)
      setProgressValue(25)
      
      const allAssignments: CanvasAssignment[] = []
      const coursesWithAssignmentsData: CourseWithAssignments[] = []
      let processedCourses = 0

      for (const course of courses) {
        setImportProgress(`Fetching assignments from ${course.name} (${processedCourses + 1}/${courses.length})...`)
        setProgressValue(25 + (processedCourses / courses.length) * 60)
        
        let courseData: CourseWithAssignments = {
          course,
          assignments: [],
          hasPermission: true
        }

        try {
          const assignmentsResponse = await fetch('/api/canvas/assignments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ domain, token, courseId: course.id })
          })

          if (assignmentsResponse.ok) {
            const { assignments: courseAssignments }: { assignments: CanvasAssignment[] } = await assignmentsResponse.json()
            const assignmentsWithCourseName = courseAssignments.map(assignment => ({ 
              ...assignment, 
              course_name: course.name 
            }))
            
            courseData.assignments = assignmentsWithCourseName
            allAssignments.push(...assignmentsWithCourseName)
          } else if (assignmentsResponse.status === 403) {
            courseData.hasPermission = false
            courseData.error = 'Access denied - you may not have permission to view assignments in this course'
            console.warn(`403 error for course ${course.name}: No permission to access assignments`)
          } else {
            const errorData = await assignmentsResponse.json().catch(() => ({}))
            courseData.error = errorData.error || `Failed to fetch assignments (${assignmentsResponse.status})`
            console.error(`Error fetching assignments for course ${course.name}:`, courseData.error)
          }
        } catch (err: any) {
          courseData.error = err.message || 'Network error occurred'
          console.error(`Error fetching assignments for course ${course.name}:`, err)
        }

        coursesWithAssignmentsData.push(courseData)
        processedCourses++
      }
      
      setAssignments(allAssignments)
      setCoursesWithAssignments(coursesWithAssignmentsData)
      setSelectedAssignmentIds(allAssignments.map(a => a.id))
      // Expand all courses by default, including those without assignments
      setExpandedCourses(coursesWithAssignmentsData.map(c => c.course.name))
      setProgressValue(100)
      setView('selection')

    } catch (err: any) {
      setError(`Failed to connect to Canvas. Please check your token and domain in settings. Error: ${err.message}`)
      setView('selection')
    } finally {
      setLoading(false)
    }
  }

  const saveToSupabase = async (assignmentsToSave: CanvasAssignment[]) => {
    if (!user) return

    // Parse HTML descriptions and clean them
    const parseDescription = (html: string) => {
      if (!html) return ''
      // Remove HTML tags and decode entities
      return html
        .replace(/<[^>]*>/g, ' ') // Remove HTML tags
        .replace(/&nbsp;/g, ' ') // Replace &nbsp; with space
        .replace(/&amp;/g, '&') // Decode &
        .replace(/&lt;/g, '<') // Decode <
        .replace(/&gt;/g, '>') // Decode >
        .replace(/&quot;/g, '"') // Decode "
        .replace(/\s+/g, ' ') // Collapse multiple spaces
        .trim()
    }

    const assignments = assignmentsToSave.map(assignment => ({
      user_id: user.id,
      title: assignment.name,
      description: parseDescription(assignment.description) || '',
      due_date: assignment.due_at,
      canvas_assignment_id: assignment.id.toString(),
      course_name: assignment.course_name,
      points_possible: assignment.points_possible,
      submission_types: assignment.submission_types
    }))

    const { error } = await supabase.from('assignments').upsert(assignments, {
      onConflict: 'user_id, canvas_assignment_id',
      ignoreDuplicates: false
    })

    if (error) {
      throw new Error(`Failed to save assignments: ${error.message}`)
    }
  }

  const handleImportSelected = async () => {
    setView('importing')
    setSubmitting(true)
    setError('')
    setSuccess('')
    setProgressValue(0)

    const assignmentsToImport = assignments.filter(a => selectedAssignmentIds.includes(a.id))

    try {
      setImportProgress(`Saving ${assignmentsToImport.length} assignments to your database...`)
      setProgressValue(50)
      await saveToSupabase(assignmentsToImport)
      setProgressValue(100)
      setSuccess(`Successfully imported ${assignmentsToImport.length} assignments!`)
      setView('complete')

      setTimeout(() => router.push('/assignments'), 3000)

    } catch (err: any) {
      setError(err.message)
      setView('selection')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleAssignment = (id: number) => {
    setSelectedAssignmentIds(prev => 
      prev.includes(id) ? prev.filter(aid => aid !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    if (selectedAssignmentIds.length === assignments.length) {
      setSelectedAssignmentIds([])
    } else {
      setSelectedAssignmentIds(assignments.map(a => a.id))
    }
  }

  const toggleCourseSelection = (courseName: string, courseAssignments: CanvasAssignment[]) => {
    const courseAssignmentIds = courseAssignments.map(a => a.id)
    const allSelected = courseAssignmentIds.every(id => selectedAssignmentIds.includes(id))
    
    if (allSelected) {
      setSelectedAssignmentIds(prev => prev.filter(id => !courseAssignmentIds.includes(id)))
    } else {
      setSelectedAssignmentIds(prev => [...new Set([...prev, ...courseAssignmentIds])])
    }
  }

  const toggleCourseExpanded = (courseName: string) => {
    setExpandedCourses(prev => 
      prev.includes(courseName) 
        ? prev.filter(name => name !== courseName)
        : [...prev, courseName]
    )
  }

  const groupAssignmentsByCourse = (assignments: CanvasAssignment[]) => {
    return assignments.reduce((acc, assignment) => {
      const courseName = assignment.course_name || 'Unknown Course'
      if (!acc[courseName]) {
        acc[courseName] = []
      }
      acc[courseName].push(assignment)
      return acc
    }, {} as Record<string, CanvasAssignment[]>)
  }

  const groupedAssignments = useMemo(() => groupAssignmentsByCourse(assignments), [assignments])
  
  const getAssignmentsForCourse = (courseName: string) => {
    return assignments.filter(a => a.course_name === courseName)
  }

  const getAssignmentStats = () => {
    const total = assignments.length
    const selected = selectedAssignmentIds.length
    const withDueDates = assignments.filter(a => a.due_at).length
    const courses = coursesWithAssignments.length
    const coursesWithPermissionIssues = coursesWithAssignments.filter(c => !c.hasPermission).length
    return { total, selected, withDueDates, courses, coursesWithPermissionIssues }
  }

  const stats = getAssignmentStats()

  if (loading && view === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <h2 className="text-xl font-semibold mb-2">Loading Canvas Data</h2>
            <p className="text-muted-foreground text-center mb-4">
              {importProgress || 'Connecting to your Canvas account...'}
            </p>
            {progressValue > 0 && (
              <div className="w-full space-y-2">
                <Progress value={progressValue} className="w-full" />
                <p className="text-xs text-center text-muted-foreground">
                  {Math.round(progressValue)}% complete
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderContent = () => {
    switch (view) {
      case 'no_token':
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <div className="flex items-center space-x-2">
                <BookOpen className="h-8 w-8 text-primary" />
                <div>
                  <CardTitle>Connect to Canvas</CardTitle>
                  <CardDescription>
                    You need to connect your Canvas account to import assignments
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                To import assignments from Canvas, you'll need to connect your Canvas account first.
                This requires a Canvas access token that you can generate from your Canvas settings.
              </p>
              
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  You haven't set up your Canvas connection yet. Please go to Settings to connect your Canvas account.
                  If you've recently updated your Canvas token, you may need to refresh this page.
                </AlertDescription>
              </Alert>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => router.push('/assignments')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Assignments
              </Button>
              <Button onClick={() => router.push('/settings')}>
                <Settings className="h-4 w-4 mr-2" />
                Go to Settings
              </Button>
            </CardFooter>
          </Card>
        )

      case 'selection':
        return (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-blue-600" />
                    <div>
                      <p className="text-sm font-medium">Total</p>
                      <p className="text-2xl font-bold">{stats.total}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <div>
                      <p className="text-sm font-medium">Selected</p>
                      <p className="text-2xl font-bold">{stats.selected}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-orange-600" />
                    <div>
                      <p className="text-sm font-medium">With Dates</p>
                      <p className="text-2xl font-bold">{stats.withDueDates}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <BookOpen className="h-4 w-4 text-purple-600" />
                    <div>
                      <p className="text-sm font-medium">Courses</p>
                      <p className="text-2xl font-bold">{stats.courses}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center space-x-2">
                      <Download className="h-5 w-5" />
                      <span>Available Assignments</span>
                    </CardTitle>
                    <CardDescription>
                      Select assignments to import into your dashboard
                    </CardDescription>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={async () => {
                        if (user) {
                          setLoading(true);
                          setView('loading');
                          await fetchCanvasToken(user);
                        }
                      }}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Refresh Token
                    </Button>
                    <Badge variant="secondary">
                      {stats.selected} of {stats.total} selected
                    </Badge>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="select-all"
                        checked={selectedAssignmentIds.length === assignments.length && assignments.length > 0}
                        onCheckedChange={toggleSelectAll}
                      />
                      <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
                        Select All
                      </label>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {error && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                
                <ScrollArea className="h-[500px] w-full">
                  <div className="space-y-4">
                    {coursesWithAssignments.map((courseData) => {
                      const courseName = courseData.course.name
                      const courseAssignments = courseData.assignments
                      const isExpanded = expandedCourses.includes(courseName)
                      const courseAssignmentIds = courseAssignments.map(a => a.id)
                      const selectedInCourse = courseAssignmentIds.filter(id => selectedAssignmentIds.includes(id)).length
                      const allSelected = selectedInCourse === courseAssignmentIds.length && courseAssignmentIds.length > 0
                      const someSelected = selectedInCourse > 0 && selectedInCourse < courseAssignmentIds.length

                      return (
                        <Card key={courseData.course.id} className="border">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-3">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => toggleCourseExpanded(courseName)}
                                  className="p-0 h-auto"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="h-4 w-4" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </Button>
                                <div>
                                  <h3 className="font-semibold text-base">{courseName}</h3>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm text-muted-foreground">
                                      {courseAssignments.length} assignments
                                    </p>
                                    {!courseData.hasPermission && (
                                      <Badge variant="destructive" className="text-xs">
                                        <AlertTriangle className="h-3 w-3 mr-1" />
                                        No Access
                                      </Badge>
                                    )}
                                    {courseData.error && courseData.hasPermission && (
                                      <Badge variant="secondary" className="text-xs">
                                        <AlertTriangle className="h-3 w-3 mr-1" />
                                        Error
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center space-x-2">
                                {courseAssignments.length > 0 && (
                                  <>
                                    <Badge variant={selectedInCourse === 0 ? "outline" : "default"}>
                                      {selectedInCourse}/{courseAssignments.length}
                                    </Badge>
                                    <Checkbox
                                      checked={allSelected}
                                      onCheckedChange={() => toggleCourseSelection(courseName, courseAssignments)}
                                    />
                                  </>
                                )}
                              </div>
                            </div>
                          </CardHeader>
                          
                          <Collapsible open={isExpanded}>
                            <CollapsibleContent>
                              <CardContent className="pt-0">
                                {courseData.error && (
                                  <Alert variant={courseData.hasPermission ? "default" : "destructive"} className="mb-4">
                                    <AlertTriangle className="h-4 w-4" />
                                    <AlertDescription>
                                      {courseData.error}
                                    </AlertDescription>
                                  </Alert>
                                )}
                                
                                {courseAssignments.length === 0 && !courseData.error && (
                                  <div className="text-center py-8 text-muted-foreground">
                                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                    <p>No assignments found in this course</p>
                                  </div>
                                )}
                                
                                {courseAssignments.length > 0 && (
                                  <div className="space-y-2">
                                    {courseAssignments.map(assignment => (
                                      <Card 
                                        key={assignment.id} 
                                        className={cn(
                                          "cursor-pointer transition-all hover:shadow-sm",
                                          selectedAssignmentIds.includes(assignment.id) 
                                            ? "border-primary bg-primary/5" 
                                            : "hover:border-muted-foreground/20"
                                        )}
                                        onClick={() => toggleAssignment(assignment.id)}
                                      >
                                        <CardContent className="p-4">
                                          <div className="flex items-start space-x-3">
                                            <Checkbox 
                                              checked={selectedAssignmentIds.includes(assignment.id)}
                                              className="mt-1"
                                              onChange={() => {}} // Handled by card click
                                            />
                                            <div className="flex-1 min-w-0">
                                              <h4 className="font-medium text-sm leading-tight">
                                                {assignment.name}
                                              </h4>
                                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                                {assignment.due_at && (
                                                  <Badge variant="outline" className="text-xs">
                                                    <Calendar className="h-3 w-3 mr-1" />
                                                    Due {new Date(assignment.due_at).toLocaleDateString()}
                                                  </Badge>
                                                )}
                                                {assignment.points_possible > 0 && (
                                                  <Badge variant="outline" className="text-xs">
                                                    <Target className="h-3 w-3 mr-1" />
                                                    {assignment.points_possible} pts
                                                  </Badge>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    ))}
                                  </div>
                                )}
                              </CardContent>
                            </CollapsibleContent>
                          </Collapsible>
                        </Card>
                      )
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
              <Separator />
              <CardFooter className="flex justify-between">
                <Button variant="outline" onClick={() => router.push('/assignments')}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button 
                  onClick={handleImportSelected} 
                  disabled={selectedAssignmentIds.length === 0 || submitting}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Import {selectedAssignmentIds.length} Assignment{selectedAssignmentIds.length !== 1 ? 's' : ''}
                </Button>
              </CardFooter>
            </Card>
          </div>
        )

      case 'importing':
        return (
          <Card className="w-full max-w-md mx-auto">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
              <h2 className="text-xl font-semibold mb-2">Importing Assignments</h2>
              <p className="text-muted-foreground text-center mb-4">
                {importProgress || 'Please wait while we save your assignments...'}
              </p>
              {progressValue > 0 && (
                <div className="w-full space-y-2">
                  <Progress value={progressValue} className="w-full" />
                  <p className="text-xs text-center text-muted-foreground">
                    {Math.round(progressValue)}% complete
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )

      case 'complete':
        return (
          <Card className="w-full max-w-md mx-auto">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Import Complete!</h2>
              <p className="text-muted-foreground text-center mb-4">{success}</p>
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Redirecting to your assignments...</span>
              </div>
            </CardContent>
          </Card>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <BookOpen className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Import from Canvas</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Select assignments from your Canvas courses to add to your Orderly dashboard. 
            We'll automatically sync due dates and course information.
          </p>
          {canvasToken && (
            <Badge variant="outline" className="mt-2">
              Connected to: {canvasToken.canvas_domain}
            </Badge>
          )}
        </div>

        {renderContent()}
      </div>
    </div>
  )
}
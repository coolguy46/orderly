'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { 
  InfoIcon, 
  CheckCircle, 
  AlertTriangle, 
  BookOpen,
  Link as LinkIcon,
  Shield,
  ArrowRight,
  Loader2,
  User as UserIcon,
  RefreshCw
} from 'lucide-react'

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

interface CanvasCourse {
  id: number
  name: string
  course_code: string
}

export default function SetupPage() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [canvasDomain, setCanvasDomain] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [importProgress, setImportProgress] = useState('')
  const [progressValue, setProgressValue] = useState(0)
  const [totalCourses, setTotalCourses] = useState(0)
  const [processedCourses, setProcessedCourses] = useState(0)
  const [hasExistingConnection, setHasExistingConnection] = useState(false)
  const router = useRouter()

  useEffect(() => {
    console.log('Setup page loaded')
    const getUser = async () => {
      console.log('Getting user in setup page')
      const { data: { user } } = await supabase.auth.getUser()
      console.log('User in setup page:', user)
      if (!user) {
        console.log('No user in setup page, redirecting to login')
        router.push('/login')
        return
      }
      
      setUser(user)
      
      console.log('Checking if user already has Canvas setup')
      // Check if user already has Canvas setup
      const { data: tokenData, error } = await supabase
        .from('canvas_tokens')
        .select('canvas_domain')
        .eq('user_id', user.id)
        .single()
      
      console.log('Token data in setup page:', tokenData, 'Error:', error)
      
      if (tokenData) {
        console.log('User already has Canvas setup, not redirecting anymore')
        // User already has Canvas setup
        setHasExistingConnection(true)
        setCanvasDomain(tokenData.canvas_domain)
      }
      
      setLoading(false)
    }

    getUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          router.push('/login')
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [router])

  const fetchCanvasData = async (domain: string, token: string) => {
    setImportProgress('Connecting to Canvas...')
    setProgressValue(10)
    
    try {
      // Fetch courses using our API route
      const coursesResponse = await fetch('/api/canvas/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ domain, token })
      })

      if (!coursesResponse.ok) {
        const errorData = await coursesResponse.json()
        throw new Error(errorData.error || `Failed to fetch courses: ${coursesResponse.statusText}`)
      }

      const { courses }: { courses: CanvasCourse[] } = await coursesResponse.json()
      setTotalCourses(courses.length)
      setImportProgress(`Found ${courses.length} courses. Fetching assignments...`)
      setProgressValue(25)
      
      const assignments: CanvasAssignment[] = []
      let processedCoursesCount = 0

      // Fetch assignments for each course using our API route
      for (const course of courses) {
        try {
          setProcessedCourses(processedCoursesCount + 1)
          setImportProgress(`Fetching assignments from ${course.name} (${processedCoursesCount + 1}/${courses.length})...`)
          setProgressValue(25 + (processedCoursesCount / courses.length) * 50)
          
          const assignmentsResponse = await fetch('/api/canvas/assignments', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ domain, token, courseId: course.id })
          })

          if (assignmentsResponse.ok) {
            const { assignments: courseAssignments }: { assignments: CanvasAssignment[] } = await assignmentsResponse.json()
            assignments.push(...courseAssignments.map(assignment => ({
              ...assignment,
              course_name: course.name
            })))
          }
        } catch (err) {
          console.warn(`Failed to fetch assignments for course ${course.name}:`, err)
        }
        processedCoursesCount++
      }

      setImportProgress(`Found ${assignments.length} assignments. Saving to your account...`)
      setProgressValue(80)
      return { courses, assignments }
    } catch (error) {
      throw new Error(`Canvas API Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const saveToSupabase = async (domain: string, token: string, assignments: CanvasAssignment[]) => {
    if (!user) throw new Error('User not authenticated')

    // Save Canvas token
    const { error: tokenError } = await supabase
      .from('canvas_tokens')
      .upsert({
        user_id: user.id,
        canvas_domain: domain,
        access_token: token
      }, {
        onConflict: 'user_id'
      })

    if (tokenError) {
      throw new Error(`Failed to save Canvas token: ${tokenError.message}`)
    }

    // Save assignments
    if (assignments.length > 0) {
      const assignmentsToSave = assignments.map(assignment => ({
        user_id: user.id,
        title: assignment.name,
        description: assignment.description || '',
        due_date: assignment.due_at ? new Date(assignment.due_at).toISOString() : null,
        canvas_assignment_id: assignment.id.toString(),
        course_name: assignment.course_name,
        points_possible: assignment.points_possible,
        submission_types: assignment.submission_types || []
      }))

      const { error: assignmentsError } = await supabase
        .from('assignments')
        .upsert(assignmentsToSave, {
          onConflict: 'user_id,canvas_assignment_id'
        })

      if (assignmentsError) {
        throw new Error(`Failed to save assignments: ${assignmentsError.message}`)
      }
    }

    return assignments.length
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canvasDomain || !accessToken) {
      setError('Please provide both a Canvas domain and an access token.')
      return
    }

    setSubmitting(true)
    setError('')
    setSuccess('')
    setImportProgress('')
    setProgressValue(0)

    try {
      const { assignments } = await fetchCanvasData(canvasDomain, accessToken)
      await saveToSupabase(canvasDomain, accessToken, assignments)
      setProgressValue(100)
      setSuccess(`Setup complete! Imported ${assignments.length} assignments from ${totalCourses} courses.`)
      setTimeout(() => router.push('/assignments'), 2000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.'
      setError(`Setup failed: ${errorMessage}`)
      console.error(err)
    } finally {
      setSubmitting(false)
      setImportProgress('')
      setProgressValue(0)
      setProcessedCourses(0)
      setTotalCourses(0)
    }
  }

  const handleReimport = async () => {
    if (!canvasDomain || !accessToken) {
      setError('Canvas connection details are missing. Please re-enter your access token.')
      return
    }

    setSubmitting(true)
    setError('')
    setSuccess('')
    setImportProgress('Re-importing assignments...')
    setProgressValue(0)

    try {
      const { assignments } = await fetchCanvasData(canvasDomain, accessToken)
      await saveToSupabase(canvasDomain, accessToken, assignments)
      setProgressValue(100)
      setSuccess(`Re-import complete! Imported ${assignments.length} assignments from ${totalCourses} courses.`)
      setTimeout(() => router.push('/assignments'), 2000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.'
      setError(`Re-import failed: ${errorMessage}`)
      console.error(err)
    } finally {
      setSubmitting(false)
      setImportProgress('')
      setProgressValue(0)
      setProcessedCourses(0)
      setTotalCourses(0)
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <BookOpen className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Orderly</h1>
          </div>
          <p className="text-muted-foreground">
            {hasExistingConnection 
              ? "Re-import your assignments from Canvas" 
              : "Connect your Canvas account to get started"}
          </p>
        </div>

        <Card className="shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="flex items-center space-x-2 text-xl">
              <LinkIcon className="h-5 w-5" />
              <span>
                {hasExistingConnection 
                  ? "Re-import from Canvas" 
                  : "Connect to Canvas"}
              </span>
            </CardTitle>
            <CardDescription>
              {hasExistingConnection
                ? "Import your latest assignments from Canvas LMS"
                : "Import your assignments automatically from Canvas LMS"}
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="domain">Canvas Domain</Label>
                <Input
                  id="domain"
                  type="text"
                  placeholder="yourinstitution.instructure.com"
                  value={canvasDomain}
                  onChange={(e) => setCanvasDomain(e.target.value)}
                  disabled={submitting || (hasExistingConnection && !accessToken)}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Enter your institution's Canvas domain (without https://)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="token">Canvas Access Token</Label>
                <Input
                  id="token"
                  type="password"
                  placeholder={hasExistingConnection ? "Enter your access token to re-import" : "Your Canvas API token"}
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  disabled={submitting}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  {hasExistingConnection
                    ? "You need to re-enter your token for security reasons"
                    : "Generate this from Canvas → Account → Settings → Approved Integrations"}
                </p>
              </div>

              {/* Progress Section */}
              {(importProgress || submitting) && (
                <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm font-medium">{importProgress}</span>
                  </div>
                  {totalCourses > 0 && (
                    <div className="space-y-2">
                      <Progress value={progressValue} className="w-full" />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Processing courses: {processedCourses}/{totalCourses}</span>
                        <span>{Math.round(progressValue)}%</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Error Alert */}
              {error && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Success Alert */}
              {success && (
                <Alert className="border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200">
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col space-y-2 pt-2">
                {hasExistingConnection ? (
                  <>
                    <Button
                      type="button"
                      onClick={handleReimport}
                      disabled={submitting || !accessToken}
                      className="w-full"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Re-importing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Re-import Assignments
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => router.push('/assignments')}
                      disabled={submitting}
                      className="w-full"
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="submit"
                      disabled={submitting || !canvasDomain || !accessToken}
                      className="w-full"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Connecting...
                        </>
                      ) : (
                        <>
                          Connect & Import
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => router.push('/home')}
                      disabled={submitting}
                      className="w-full"
                    >
                      Skip for Now
                    </Button>
                  </>
                )}
              </div>
            </form>
          </CardContent>

          <Separator />
          
          <CardFooter className="flex flex-col space-y-4 pt-6">
            {/* User Info */}
            <div className="flex items-center space-x-2 w-full">
              <UserIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Logged in as: <Badge variant="secondary">{user?.email}</Badge>
              </span>
            </div>

            {/* Security Info */}
            <div className="space-y-3 w-full">
              <div className="flex items-start space-x-2">
                <Shield className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <p className="text-xs font-medium">Why do we need an access token?</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    We use your Canvas token to securely fetch your assignments and course information. 
                    Your token is encrypted and stored securely, and is only used to sync your Canvas data.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start space-x-2">
                <InfoIcon className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <p className="text-xs font-medium">How to get your Canvas token:</p>
                  <ol className="text-xs text-muted-foreground space-y-1 ml-2">
                    <li>1. Go to your Canvas account settings</li>
                    <li>2. Click "Approved Integrations"</li>
                    <li>3. Click "+ New Access Token"</li>
                    <li>4. Enter "Orderly" as the purpose</li>
                    <li>5. Copy the generated token</li>
                  </ol>
                </div>
              </div>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
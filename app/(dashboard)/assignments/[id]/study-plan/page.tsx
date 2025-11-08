"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Loader2, BookOpen, Clock, Target, Lightbulb, Calendar, CheckCircle2, Timer, TrendingUp, AlertCircle, ArrowLeft, Sparkles, RefreshCw, Download, Share2, Play, Pause, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ErrorBoundary from "@/components/error-boundary";

interface Assignment {
  id: string;
  title: string;
  description: string;
  due_date: string | null;
  course_name: string;
  points_possible: number;
  submission_types: string[];
}

interface StudyPlan {
  id: string;
  assignment_id: string;
  content: string;
  created_at: string;
}

interface StudyPlanData {
  overview: {
    totalEstimatedHours: number;
    difficulty: "Easy" | "Medium" | "Hard";
    priority: "Low" | "Medium" | "High" | "Critical";
  };
  phases: Array<{
    name: string;
    description: string;
    estimatedHours: number;
    daysFromStart: number;
    tasks: Array<{
      task: string;
      duration: string;
      timeOfDay: "Morning" | "Afternoon" | "Evening";
      priority: "Low" | "Medium" | "High";
      completed: boolean;
    }>;
  }>;
  dailySchedule: Array<{
    day: number;
    date: string;
    totalHours: number;
    sessions: Array<{
      time: string;
      duration: string;
      activity: string;
      phase: string;
      focus: string;
    }>;
  }>;
  milestones: Array<{
    name: string;
    dueDate: string;
    description: string;
    percentage: number;
  }>;
  tips: string[];
}

interface AdvancedStudyPlanViewProps {
  data: StudyPlanData
  completedTasks: Set<string>
  onTaskToggle: (taskId: string) => void
}

interface TimerState {
  isRunning: boolean;
  elapsedTime: number;
  startTime: number | null;
}

function AdvancedStudyPlanView({ data, completedTasks, onTaskToggle }: AdvancedStudyPlanViewProps) {
  const getProgressPercentage = () => {
    const totalTasks = data.phases.reduce((acc, phase) => acc + phase.tasks.length, 0)
    const completedCount = data.phases.reduce((acc, phase) => 
      acc + phase.tasks.filter(task => completedTasks.has(`${phase.name}-${task.task}`)).length, 0
    )
    return totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High': case 'Critical': return 'text-red-600 bg-red-50'
      case 'Medium': return 'text-yellow-600 bg-yellow-50'
      case 'Low': return 'text-green-600 bg-green-50'
      default: return 'text-gray-600 bg-gray-50'
    }
  }

  const getTimeOfDayIcon = (timeOfDay: string) => {
    switch (timeOfDay) {
      case 'Morning': return '🌅'
      case 'Afternoon': return '☀️'
      case 'Evening': return '🌙'
      default: return '⏰'
    }
  }

  // Format date with better error handling
  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', { 
        weekday: 'long', month: 'short', day: 'numeric' 
      })
    } catch {
      return dateString
    }
  }

  return (
    <div className="space-y-6">
      {/* Overview Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium">Total Time</p>
                <p className="text-2xl font-bold">{data.overview.totalEstimatedHours}h</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm font-medium">Difficulty</p>
                <Badge variant={data.overview.difficulty === 'Hard' ? 'destructive' : 
                              data.overview.difficulty === 'Medium' ? 'default' : 'secondary'}>
                  {data.overview.difficulty}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Progress</p>
                <p className="text-2xl font-bold">{getProgressPercentage()}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Progress value={getProgressPercentage()} className="w-full" />

      {/* Tabs for different views */}
      <Tabs defaultValue="schedule" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="schedule">Daily Schedule</TabsTrigger>
          <TabsTrigger value="phases">Study Phases</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
          <TabsTrigger value="tips">Tips</TabsTrigger>
        </TabsList>

        {/* Daily Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <div className="grid gap-4">
            {data.dailySchedule && data.dailySchedule.length > 0 ? (
              data.dailySchedule.map((day, index) => (
                <Card key={index}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        Day {day.day} - {formatDate(day.date)}
                      </CardTitle>
                      <Badge variant="outline">
                        <Clock className="h-3 w-3 mr-1" />
                        {day.totalHours}h total
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {day.sessions && day.sessions.length > 0 ? (
                        day.sessions.map((session, sessionIndex) => (
                          <div key={sessionIndex} className="flex items-center gap-4 p-4 border rounded-lg bg-card hover:bg-accent/50 transition-colors">
                            <div className="text-sm font-mono bg-primary/10 text-primary px-3 py-2 rounded-md border">
                              {session.time}
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">{session.activity}</p>
                              <p className="text-sm text-muted-foreground">{session.focus}</p>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {session.duration}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {session.phase}
                            </Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-muted-foreground text-center py-4">No sessions scheduled for this day</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Daily Schedule</h3>
                  <p className="text-muted-foreground">This study plan doesn't include a daily schedule.</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Study Phases Tab */}
        <TabsContent value="phases" className="space-y-4">
          {data.phases && data.phases.length > 0 ? (
            data.phases.map((phase, phaseIndex) => (
              <Card key={phaseIndex}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>{phase.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        <Timer className="h-3 w-3 mr-1" />
                        {phase.estimatedHours}h
                      </Badge>
                      <Badge variant="secondary">
                        Day {phase.daysFromStart}
                      </Badge>
                    </div>
                  </CardTitle>
                  <CardDescription>{phase.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {phase.tasks && phase.tasks.length > 0 ? (
                      phase.tasks.map((task, taskIndex) => {
                        const taskId = `${phase.name}-${task.task}`
                        const isCompleted = completedTasks.has(taskId)
                        
                        return (
                          <div key={taskIndex} className="flex items-center gap-3 p-4 border rounded-lg bg-card hover:bg-accent/30 transition-colors">
                            <Checkbox
                              checked={isCompleted}
                              onCheckedChange={() => onTaskToggle(taskId)}
                            />
                            <div className="flex-1">
                              <p className={`font-medium ${isCompleted ? 'line-through text-muted-foreground' : ''}`}>
                                {task.task}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="text-xs bg-secondary/50 px-2 py-1 rounded">{getTimeOfDayIcon(task.timeOfDay)} {task.timeOfDay}</span>
                                <Badge variant="outline" className="text-xs">
                                  {task.duration}
                                </Badge>
                                <Badge variant={task.priority === 'High' ? 'destructive' : task.priority === 'Medium' ? 'default' : 'secondary'} className="text-xs">
                                  {task.priority}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        )
                      })
                    ) : (
                      <p className="text-muted-foreground text-center py-4">No tasks defined for this phase</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Study Phases</h3>
                <p className="text-muted-foreground">This study plan doesn't include study phases.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Milestones Tab */}
        <TabsContent value="milestones" className="space-y-4">
          {data.milestones && data.milestones.length > 0 ? (
            data.milestones.map((milestone, index) => {
              const isCompleted = milestone.percentage === 100
              const isUpcoming = new Date(milestone.dueDate) > new Date()
              
              return (
                <Card key={index} className={isCompleted ? 'border-green-200 bg-green-50/50' : ''}>
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-lg">{milestone.name}</h3>
                          {isCompleted && <CheckCircle2 className="h-5 w-5 text-green-600" />}
                        </div>
                        <p className="text-muted-foreground mb-3">{milestone.description}</p>
                        <div className="flex items-center gap-4 text-sm">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            Due: {new Date(milestone.dueDate).toLocaleDateString('en-US', { 
                              weekday: 'short', month: 'short', day: 'numeric' 
                            })}
                          </span>
                          <Badge variant={isUpcoming ? 'default' : 'secondary'} className="text-xs">
                            {isUpcoming ? 'Upcoming' : 'Past Due'}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-right ml-6">
                        <div className="text-3xl font-bold mb-2">{milestone.percentage}%</div>
                        <Progress value={milestone.percentage} className="w-24" />
                        <p className="text-xs text-muted-foreground mt-1">Target Progress</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Milestones</h3>
                <p className="text-muted-foreground">This study plan doesn't include milestones.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tips Tab */}
        <TabsContent value="tips" className="space-y-4">
          {data.tips && data.tips.length > 0 ? (
            <div className="grid gap-3">
              {data.tips.map((tip, index) => (
                <Card key={index}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Lightbulb className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                      <p className="text-sm">{tip}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <Lightbulb className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Tips</h3>
                <p className="text-muted-foreground">This study plan doesn't include any tips.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default function StudyPlanPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);
  const [studyPlanData, setStudyPlanData] = useState<StudyPlanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [timer, setTimer] = useState<{ isRunning: boolean; elapsedTime: number; startTime: number | null }>({
    isRunning: false,
    elapsedTime: 0,
    startTime: null,
  });
  const supabase = createClientComponentClient();

  useEffect(() => {
    fetchAssignmentAndPlan();
  }, [params.id]);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    
    if (timer.isRunning) {
      interval = setInterval(() => {
        setTimer(prev => ({
          ...prev,
          elapsedTime: prev.startTime ? prev.elapsedTime + (Date.now() - prev.startTime) : prev.elapsedTime,
          startTime: Date.now()
        }));
      }, 1000);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timer.isRunning, timer.startTime]);

  const fetchAssignmentAndPlan = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      // Fetch assignment
      const { data: assignmentData, error: assignmentError } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', params.id)
        .eq('user_id', user.id)
        .single();

      if (assignmentError || !assignmentData) {
        toast({
          title: "Assignment Not Found",
          description: "The assignment you're looking for doesn't exist or you don't have access to it.",
          variant: "destructive",
        });
        router.push('/assignments');
        return;
      }

      setAssignment(assignmentData);

      // Check if study plan already exists
      const { data: planData, error: planError } = await supabase
        .from('study_plans')
        .select('*')
        .eq('assignment_id', params.id)
        .eq('user_id', user.id)
        .single();

      if (planData && !planError) {
        setStudyPlan(planData);
        
        // Try to parse the stored content as structured JSON
        try {
          // Handle case where content might be wrapped in markdown or other text
          let content = planData.content.trim();
          const jsonStart = content.indexOf('{');
          const jsonEnd = content.lastIndexOf('}');
          
          if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
            content = content.substring(jsonStart, jsonEnd + 1);
          }
          
          const parsedData = JSON.parse(content);
          setStudyPlanData(parsedData);
          console.log('Loaded structured study plan data from database');
        } catch (error) {
          console.log('Study plan content is not structured JSON, displaying as plain text:', error);
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching the assignment.",
        variant: "destructive",
      });
      router.push('/assignments');
    } finally {
      setLoading(false);
    }
  };

  const generateStudyPlan = async () => {
    if (!assignment) return;

    setGenerating(true);
    try {
      // Get the current session to include auth token
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch('/api/generate-study-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token && {
            'Authorization': `Bearer ${session.access_token}`
          })
        },
        body: JSON.stringify({
          assignmentId: assignment.id,
          title: assignment.title,
          description: assignment.description,
          dueDate: assignment.due_date,
          courseName: assignment.course_name,
          pointsPossible: assignment.points_possible,
          submissionTypes: assignment.submission_types,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate study plan');
      }

      const data = await response.json();
      
      // If we have parsed data, set it immediately
      if (data.parsedData) {
        setStudyPlanData(data.parsedData);
      } else if (data.parseError) {
        // Handle parsing errors from the backend
        toast({
          title: "Study Plan Generated",
          description: "The study plan was generated but couldn't be parsed. You can view the raw content below.",
          variant: "default",
        });
      }
      
      // Save the generated plan
      await saveStudyPlan(data.studyPlan);
      
      toast({
        title: "Success",
        description: "Study plan generated successfully!",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to generate study plan. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const saveStudyPlan = async (content: string) => {
    if (!assignment) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Try to parse the structured JSON response
      let parsedData: StudyPlanData | null = null;
      try {
        // Handle case where content might be wrapped in markdown or other text
        let cleanContent = content.trim();
        const jsonStart = cleanContent.indexOf('{');
        const jsonEnd = cleanContent.lastIndexOf('}');
        
        if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
          cleanContent = cleanContent.substring(jsonStart, jsonEnd + 1);
        }
        
        parsedData = JSON.parse(cleanContent);
        setStudyPlanData(parsedData);
      } catch (error) {
        // If parsing fails, treat as plain text
        console.log('Could not parse study plan as JSON, treating as plain text:', error);
      }

      const planData = {
        user_id: user.id,
        assignment_id: assignment.id,
        title: `Study Plan for ${assignment.title}`,
        content: content,
      };

      const { data, error } = await supabase
        .from('study_plans')
        .upsert(planData)
        .select()
        .single();

      if (error) {
        throw error;
      }

      setStudyPlan(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save study plan.",
        variant: "destructive",
      });
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return "Date not available";
    }
  };

  const getDaysUntilDue = (dateString: string) => {
    try {
      const dueDate = new Date(dateString);
      const now = new Date();
      const diffTime = dueDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    } catch {
      return null;
    }
  };

  const startTimer = () => {
    setTimer({
      isRunning: true,
      elapsedTime: timer.elapsedTime,
      startTime: Date.now()
    });
  };

  const pauseTimer = () => {
    setTimer({
      isRunning: false,
      elapsedTime: timer.startTime ? timer.elapsedTime + (Date.now() - timer.startTime) : timer.elapsedTime,
      startTime: null
    });
  };

  const resetTimer = () => {
    setTimer({
      isRunning: false,
      elapsedTime: 0,
      startTime: null
    });
  };

  const formatTime = (milliseconds: number) => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <h2 className="text-2xl font-bold text-muted-foreground">Assignment Not Found</h2>
        <p className="text-muted-foreground">The assignment you're looking for doesn't exist or you don't have access to it.</p>
        <Button onClick={() => router.push('/assignments')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Assignments
        </Button>
      </div>
    );
  }

  const daysUntilDue = assignment.due_date ? getDaysUntilDue(assignment.due_date) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => router.push(`/assignments/${assignment.id}`)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Assignment
        </Button>
      </div>

      {/* Assignment Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            {assignment.title}
          </CardTitle>
          <CardDescription>
            {assignment.course_name && `${assignment.course_name} • `}
            {assignment.due_date ? `Due ${formatDate(assignment.due_date)}` : 'No due date'}
            {daysUntilDue !== null && (
              <Badge 
                variant={daysUntilDue <= 3 ? "destructive" : daysUntilDue <= 7 ? "default" : "secondary"}
                className="ml-2"
              >
                <Clock className="mr-1 h-3 w-3" />
                {daysUntilDue > 0 ? `${daysUntilDue} days left` : 
                 daysUntilDue === 0 ? "Due today" : 
                 `${Math.abs(daysUntilDue)} days overdue`}
              </Badge>
            )}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Timer Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-5 w-5 text-primary" />
            Study Timer
          </CardTitle>
          <CardDescription>
            Track your study time for this assignment
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-4">
            <div className="text-4xl font-mono font-bold">
              {formatTime(timer.elapsedTime + (timer.isRunning && timer.startTime ? Date.now() - timer.startTime : 0))}
            </div>
            <div className="flex gap-2">
              {!timer.isRunning ? (
                <Button onClick={startTimer}>
                  <Play className="mr-2 h-4 w-4" />
                  Start
                </Button>
              ) : (
                <Button onClick={pauseTimer} variant="secondary">
                  <Pause className="mr-2 h-4 w-4" />
                  Pause
                </Button>
              )}
              <Button onClick={resetTimer} variant="outline">
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Study Plan Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                AI-Generated Study Plan
              </CardTitle>
              <CardDescription>
                Personalized study schedule created using Gemini 2.5 Flash
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {studyPlan && studyPlanData && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(studyPlanData, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `study-plan-${assignment?.title.replace(/\s+/g, '-').toLowerCase()}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Export JSON
                  </Button>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(JSON.stringify(studyPlanData, null, 2));
                        toast({
                          title: "Copied to clipboard",
                          description: "Study plan copied to clipboard successfully!",
                        });
                      } catch (error) {
                        toast({
                          title: "Error",
                          description: "Failed to copy study plan to clipboard.",
                          variant: "destructive",
                        });
                      }
                    }}
                  >
                    <Share2 className="mr-2 h-4 w-4" />
                    Copy Plan
                  </Button>
                </>
              )}
              {studyPlan && (
                <Button
                  variant="outline"
                  onClick={generateStudyPlan}
                  disabled={generating}
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
                  Regenerate
                </Button>
              )}
              {!studyPlan && (
                <Button
                  onClick={generateStudyPlan}
                  disabled={generating}
                >
                  {generating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Generate Plan
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent>
          {studyPlan ? (
            studyPlanData ? (
              <AdvancedStudyPlanView 
                data={studyPlanData} 
                completedTasks={completedTasks}
                onTaskToggle={(taskId) => {
                  const newCompleted = new Set(completedTasks);
                  if (newCompleted.has(taskId)) {
                    newCompleted.delete(taskId);
                  } else {
                    newCompleted.add(taskId);
                  }
                  setCompletedTasks(newCompleted);
                }}
              />
            ) : (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Generated on {new Date(studyPlan.created_at).toLocaleDateString()}
                </div>
                <Separator />
                <div className="prose prose-sm max-w-none">
                  <div 
                    className="whitespace-pre-wrap text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: studyPlan.content.replace(/\n/g, '<br>') }}
                  />
                </div>
              </div>
            )
          ) : (
            <div className="text-center py-12 space-y-4">
              <Sparkles className="h-12 w-12 text-muted-foreground mx-auto" />
              <div>
                <h3 className="text-lg font-semibold mb-2">No Study Plan Generated Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Click the "Generate Plan" button to create a personalized study schedule for this assignment.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
    
  );
}

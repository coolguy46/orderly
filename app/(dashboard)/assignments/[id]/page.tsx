"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { 
  CalendarDays, 
  Clock, 
  BookOpen, 
  Sparkles, 
  ArrowLeft, 
  Target, 
  Calendar,
  Flame,
  AlertTriangle,
  TrendingUp,
  Brain,
  CheckCircle,
  Plus,
  ListTodo,
  Zap
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import ErrorBoundary from "@/components/error-boundary";

interface Assignment {
  id: string;
  title: string;
  description: string;
  due_date: string;
  course_name: string;
  points_possible: number;
  submission_types: string[];
  created_at: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  assignment_id: string;
}

export default function AssignmentPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState({ title: '', description: '' });

  useEffect(() => {
    fetchAssignment();
    fetchTasks();
  }, [params.id]);

  const fetchAssignment = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', params.id)
        .eq('user_id', user.id)
        .single();

      if (error) {
        toast({
          title: "Error",
          description: "Failed to fetch assignment details.",
          variant: "destructive",
        });
        router.push('/home');
        return;
      }

      setAssignment(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('assignment_id', params.id)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error) {
        setTasks(data || []);
      }
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const handleGenerateStudyPlan = async () => {
    if (!assignment) return;
    
    setGeneratingPlan(true);
    try {
      // Navigate to study plan generation page
      router.push(`/assignments/${assignment.id}/study-plan`);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to navigate to study plan generation.",
        variant: "destructive",
      });
    } finally {
      setGeneratingPlan(false);
    }
  };

  const createTask = async () => {
    if (!assignment || !newTask.title.trim()) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('tasks')
        .insert({
          user_id: user.id,
          assignment_id: assignment.id,
          title: newTask.title.trim(),
          description: newTask.description.trim() || null,
          due_date: assignment.due_date || null,
          completed: false
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      setTasks(prev => [data, ...prev]);
      setNewTask({ title: '', description: '' });
      toast({
        title: "Success",
        description: "Task created successfully!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create task.",
        variant: "destructive",
      });
    }
  };

  const toggleTask = async (taskId: string, completed: boolean) => {
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ completed, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      if (error) {
        throw error;
      }

      setTasks(prev => prev.map(task => 
        task.id === taskId ? { ...task, completed } : task
      ));
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update task.",
        variant: "destructive",
      });
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId);

      if (error) {
        throw error;
      }

      setTasks(prev => prev.filter(task => task.id !== taskId));
      toast({
        title: "Success",
        description: "Task deleted successfully!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete task.",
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
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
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

  const getPriorityLevel = () => {
    const daysUntilDue = getDaysUntilDue(assignment?.due_date || "");
    
    if (daysUntilDue === null) return "low";
    if (daysUntilDue < 0) return "critical";
    if (daysUntilDue === 0) return "high";
    if (daysUntilDue <= 3) return "high";
    if (daysUntilDue <= 7) return "medium";
    return "low";
  };

  const getPriorityColor = (level: string) => {
    switch (level) {
      case "critical": return "bg-red-500";
      case "high": return "bg-orange-500";
      case "medium": return "bg-yellow-500";
      case "low": return "bg-green-500";
      default: return "bg-gray-500";
    }
  };

  const getPriorityLabel = (level: string) => {
    switch (level) {
      case "critical": return "Critical";
      case "high": return "High";
      case "medium": return "Medium";
      case "low": return "Low";
      default: return "None";
    }
  };

  const completedTasks = tasks.filter(task => task.completed).length;
  const totalTasks = tasks.length;
  const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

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
        <p className="text-muted-foreground">The assignment you're looking for doesn't exist.</p>
        <Button onClick={() => router.push('/home')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const daysUntilDue = getDaysUntilDue(assignment.due_date);
  const priority = getPriorityLevel();

  return (
    <ErrorBoundary>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => router.push('/assignments')}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Assignments
        </Button>
      </div>

      {/* Assignment Details Card */}
      <Card className="w-full">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-2xl font-bold">{assignment.title}</CardTitle>
                <Badge 
                  variant={priority === "critical" ? "destructive" : 
                          priority === "high" ? "default" : 
                          priority === "medium" ? "secondary" : "outline"}
                >
                  {priority === "critical" && <AlertTriangle className="h-3 w-3 mr-1" />}
                  {priority === "high" && <Flame className="h-3 w-3 mr-1" />}
                  {priority === "medium" && <Zap className="h-3 w-3 mr-1" />}
                  {getPriorityLabel(priority)}
                </Badge>
              </div>
              {assignment.course_name && (
                <CardDescription className="text-lg flex items-center">
                  <BookOpen className="inline mr-2 h-4 w-4" />
                  {assignment.course_name}
                </CardDescription>
              )}
            </div>
            <div className="flex flex-col items-end gap-2">
              {assignment.points_possible && (
                <Badge variant="secondary" className="text-lg px-3 py-1">
                  {assignment.points_possible} points
                </Badge>
              )}
              {daysUntilDue !== null && (
                <Badge 
                  variant={daysUntilDue <= 3 ? "destructive" : daysUntilDue <= 7 ? "default" : "secondary"}
                  className="flex items-center gap-1"
                >
                  <Clock className="h-3 w-3" />
                  {daysUntilDue > 0 ? `${daysUntilDue} days left` : 
                   daysUntilDue === 0 ? "Due today" : 
                   `${Math.abs(daysUntilDue)} days overdue`}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Due Date Section */}
          <div className="flex items-center space-x-4 p-4 bg-muted/50 rounded-lg">
            <CalendarDays className="h-5 w-5 text-primary" />
            <div>
              <p className="font-medium">Due Date</p>
              <p className="text-sm text-muted-foreground">
                {formatDate(assignment.due_date)}
              </p>
            </div>
          </div>

          <Separator />

          {/* Tabs for different sections */}
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="studyplan">Study Plan</TabsTrigger>
            </TabsList>
            
            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              {/* Progress Section */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Progress
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Task Completion</span>
                      <span className="text-sm text-muted-foreground">{completedTasks}/{totalTasks} tasks</span>
                    </div>
                    <Progress value={progressPercentage} className="w-full" />
                    <p className="text-sm text-muted-foreground">{progressPercentage}% complete</p>
                  </div>
                </CardContent>
              </Card>

              {/* Description Section */}
              {assignment.description && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5" />
                      Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="prose prose-sm max-w-none">
                      <p className="text-muted-foreground leading-relaxed">
                        {assignment.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Submission Types */}
              {assignment.submission_types && assignment.submission_types.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ListTodo className="h-5 w-5" />
                      Submission Types
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {assignment.submission_types.map((type, index) => (
                        <Badge key={index} variant="outline">
                          {type}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
            
            {/* Tasks Tab */}
            <TabsContent value="tasks" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5" />
                      Assignment Tasks
                    </span>
                    <Badge variant="secondary">
                      {completedTasks}/{totalTasks} completed
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    Break down your assignment into manageable tasks
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Add Task Form */}
                  <div className="space-y-3 p-4 border rounded-lg bg-muted/30">
                    <h3 className="font-medium">Add New Task</h3>
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Task title"
                        value={newTask.title}
                        onChange={(e) => setNewTask({...newTask, title: e.target.value})}
                        className="w-full px-3 py-2 text-sm border rounded-md bg-background"
                      />
                      <Textarea
                        placeholder="Task description (optional)"
                        value={newTask.description}
                        onChange={(e) => setNewTask({...newTask, description: e.target.value})}
                        className="text-sm"
                      />
                      <Button 
                        size="sm" 
                        onClick={createTask}
                        disabled={!newTask.title.trim()}
                        className="w-full"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add Task
                      </Button>
                    </div>
                  </div>
                  
                  {/* Tasks List */}
                  {tasks.length === 0 ? (
                    <div className="text-center py-8">
                      <ListTodo className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No tasks created yet</p>
                      <p className="text-sm text-muted-foreground mt-1">Add tasks to break down your assignment</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {tasks.map((task) => (
                        <div 
                          key={task.id} 
                          className="flex items-start gap-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          <Checkbox
                            id={`task-${task.id}`}
                            checked={task.completed}
                            onCheckedChange={(checked) => toggleTask(task.id, checked as boolean)}
                            className="mt-1"
                          />
                          <div className="flex-1">
                            <label
                              htmlFor={`task-${task.id}`}
                              className={cn(
                                "font-medium cursor-pointer block",
                                task.completed && "line-through text-muted-foreground"
                              )}
                            >
                              {task.title}
                            </label>
                            {task.description && (
                              <p className={cn(
                                "text-sm mt-1",
                                task.completed ? "text-muted-foreground" : "text-muted-foreground"
                              )}>
                                {task.description}
                              </p>
                            )}
                            <div className="flex items-center mt-2 text-xs text-muted-foreground">
                              <Calendar className="mr-1 h-3 w-3" />
                              Created {new Date(task.created_at).toLocaleDateString()}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteTask(task.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            
            {/* Study Plan Tab */}
            <TabsContent value="studyplan" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-primary" />
                        AI Study Plan
                      </CardTitle>
                      <CardDescription>
                        Personalized study plan to help you succeed with this assignment
                      </CardDescription>
                    </div>
                    <Button 
                      onClick={handleGenerateStudyPlan} 
                      disabled={generatingPlan}
                      className="flex items-center gap-2"
                    >
                      {generatingPlan ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Generate Plan
                        </>
                      )}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col items-center justify-center py-12">
                    <TrendingUp className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Create Your Study Plan</h3>
                    <p className="text-muted-foreground text-center mb-6 max-w-md">
                      Generate a personalized study plan that breaks down your assignment into phases with milestones, daily schedules, and actionable tips.
                    </p>
                    <Button 
                      size="lg" 
                      onClick={handleGenerateStudyPlan} 
                      disabled={generatingPlan}
                      className="flex items-center gap-2"
                    >
                      {generatingPlan ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Generating Study Plan...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Generate Study Plan
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
    </ErrorBoundary>
  );
}
    
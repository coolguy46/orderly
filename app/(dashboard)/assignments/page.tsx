"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { 
  CalendarDays, 
  Clock, 
  BookOpen, 
  Search, 
  Plus, 
  ArrowRight, 
  Sparkles, 
  Brain, 
  TrendingUp, 
  Target, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  Filter,
  ChevronDown,
  SortDesc,
  Flame,
  Zap,
  CheckCircle,
  Trash2,
  BookOpen as BookIcon
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface Assignment {
  id: string;
  title: string;
  description: string;
  due_date: string;
  course_name: string;
  points_possible: number;
  submission_types: string[];
  created_at: string;
  canvas_assignment_id?: string;
}

interface ScheduleTask {
  title: string;
  description: string;
  due_date: string;
  assignment_title: string;
  priority: "low" | "medium" | "high" | "critical";
  estimated_hours: number;
  completed: boolean;
}

export default function AssignmentsPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"due_date" | "priority" | "points">("due_date");
  const [filterBy, setFilterBy] = useState<"all" | "upcoming" | "overdue" | "today">("all");
  const [scheduleTasks, setScheduleTasks] = useState<ScheduleTask[]>([]);
  const [generatingSchedule, setGeneratingSchedule] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchAssignments();
  }, []);

  useEffect(() => {
    // Filter assignments based on search query
    let filtered = assignments;
    
    if (searchQuery.trim() !== "") {
      filtered = filtered.filter(assignment =>
        assignment.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        assignment.course_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        assignment.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    // Apply date filter
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    
    if (filterBy === "today") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate.getTime() === now.getTime();
      });
    } else if (filterBy === "overdue") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < now;
      });
    } else if (filterBy === "upcoming") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= now;
      });
    }
    
    setFilteredAssignments(filtered);
  }, [searchQuery, assignments, filterBy]);

  useEffect(() => {
    // Sort assignments
    const sorted = [...filteredAssignments].sort((a, b) => {
      if (sortBy === "due_date") {
        // Sort by due date (soonest first)
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return dateA - dateB;
      } else if (sortBy === "points") {
        // Sort by points (highest first)
        return (b.points_possible || 0) - (a.points_possible || 0);
      } else if (sortBy === "priority") {
        // Sort by priority (overdue > today > upcoming)
        const getPriorityScore = (assignment: Assignment) => {
          if (!assignment.due_date) return 0;
          const dueDate = new Date(assignment.due_date);
          dueDate.setHours(0, 0, 0, 0);
          
          const today = new Date().setHours(0, 0, 0, 0);
          if (dueDate.getTime() < today) return 3; // overdue
          if (dueDate.getTime() === today) return 2; // today
          return 1; // upcoming
        };
        
        return getPriorityScore(b) - getPriorityScore(a);
      }
      return 0;
    });
    
    setFilteredAssignments(sorted);
  }, [sortBy]);

  useEffect(() => {
    fetchAssignments();
  }, []);

  useEffect(() => {
    // Filter assignments based on search query
    let filtered = assignments;
    
    if (searchQuery.trim() !== "") {
      filtered = filtered.filter(assignment =>
        assignment.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        assignment.course_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        assignment.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    // Apply date filter
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    
    if (filterBy === "today") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate.getTime() === now.getTime();
      });
    } else if (filterBy === "overdue") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < now;
      });
    } else if (filterBy === "upcoming") {
      filtered = filtered.filter(assignment => {
        if (!assignment.due_date) return false;
        const dueDate = new Date(assignment.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= now;
      });
    }
    
    setFilteredAssignments(filtered);
  }, [searchQuery, assignments, filterBy]);

  useEffect(() => {
    // Sort assignments
    const sorted = [...filteredAssignments].sort((a, b) => {
      if (sortBy === "due_date") {
        // Sort by due date (soonest first)
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return dateA - dateB;
      } else if (sortBy === "points") {
        // Sort by points (highest first)
        return (b.points_possible || 0) - (a.points_possible || 0);
      } else if (sortBy === "priority") {
        // Sort by priority (overdue > today > upcoming)
        const getPriorityScore = (assignment: Assignment) => {
          if (!assignment.due_date) return 0;
          const dueDate = new Date(assignment.due_date);
          dueDate.setHours(0, 0, 0, 0);
          
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          if (dueDate.getTime() < today.getTime()) return 3; // overdue
          if (dueDate.getTime() === today.getTime()) return 2; // today
          return 1; // upcoming
        };
        
        return getPriorityScore(b) - getPriorityScore(a);
      }
      return 0;
    });
    
    setFilteredAssignments(sorted);
  }, [sortBy]);

  const fetchAssignments = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return; // AuthWrapper handles auth, this is just a safety check

      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('user_id', user.id)
        .order('due_date', { ascending: true });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to fetch assignments.",
          variant: "destructive",
        });
        return;
      }

      setAssignments(data || []);
      setFilteredAssignments(data || []);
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

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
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

  const getPriorityLevel = (assignment: Assignment) => {
    const daysUntilDue = getDaysUntilDue(assignment.due_date);
    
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

  // Function to generate AI-powered scheduling suggestions for all assignments
  const generateScheduleSuggestions = async () => {
    try {
      setGeneratingSchedule(true);
      
      // Get the current session to include auth token
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch('/api/generate-assignments-schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token && {
            'Authorization': `Bearer ${session.access_token}`
          })
        },
        body: JSON.stringify({
          assignments: filteredAssignments
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate schedule suggestions');
      }

      const data = await response.json();
      
      // Try to parse the structured JSON response
      try {
        const parsedData = JSON.parse(data.schedule);
        setScheduleTasks(parsedData.tasks || []);
        toast({
          title: "Success",
          description: "Schedule suggestions generated successfully! Check the Schedule tab for details.",
        });
      } catch {
        toast({
          title: "Success",
          description: "Schedule generated. Check the Schedule tab for details.",
        });
      }
      
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate schedule suggestions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGeneratingSchedule(false);
    }
  };

  const handleDeleteAssignment = (assignment: Assignment) => {
    setAssignmentToDelete(assignment);
  };

  const confirmDeleteAssignment = async () => {
    if (!assignmentToDelete) return;
    
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('assignments')
        .delete()
        .eq('id', assignmentToDelete.id);

      if (error) {
        throw error;
      }

      // Remove from local state
      setAssignments(prev => prev.filter(a => a.id !== assignmentToDelete.id));
      setFilteredAssignments(prev => prev.filter(a => a.id !== assignmentToDelete.id));
      
      toast({
        title: "Success",
        description: "Assignment deleted successfully!",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete assignment.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
      setAssignmentToDelete(null);
    }
  };

  const cancelDelete = () => {
    setAssignmentToDelete(null);
  };

    if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Assignments</h1>
          <p className="text-muted-foreground">
            Manage your assignments and generate study plans
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={generateScheduleSuggestions} variant="outline" disabled={generatingSchedule}>
            <Sparkles className="mr-2 h-4 w-4" />
            {generatingSchedule ? "Generating..." : "AI Schedule"}
          </Button>
          <Button onClick={() => router.push('/assignments/create')}>
            <Plus className="mr-2 h-4 w-4" />
            Create
          </Button>
          <Button onClick={() => router.push('/import')}>
            <BookOpen className="mr-2 h-4 w-4" />
            Import from Canvas
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search assignments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filter
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Filter by Date</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => setFilterBy("all")}
                className={filterBy === "all" ? "bg-accent" : ""}
              >
                All Assignments
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setFilterBy("today")}
                className={filterBy === "today" ? "bg-accent" : ""}
              >
                <Calendar className="mr-2 h-4 w-4" />
                Due Today
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setFilterBy("overdue")}
                className={filterBy === "overdue" ? "bg-accent" : ""}
              >
                <AlertTriangle className="mr-2 h-4 w-4" />
                Overdue
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setFilterBy("upcoming")}
                className={filterBy === "upcoming" ? "bg-accent" : ""}
              >
                <Clock className="mr-2 h-4 w-4" />
                Upcoming
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <SortDesc className="h-4 w-4" />
                Sort
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Sort by</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => setSortBy("due_date")}
                className={sortBy === "due_date" ? "bg-accent" : ""}
              >
                <Calendar className="mr-2 h-4 w-4" />
                Due Date
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setSortBy("priority")}
                className={sortBy === "priority" ? "bg-accent" : ""}
              >
                <Flame className="mr-2 h-4 w-4" />
                Priority
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setSortBy("points")}
                className={sortBy === "points" ? "bg-accent" : ""}
              >
                <Target className="mr-2 h-4 w-4" />
                Points
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Tabs for different views */}
      <Tabs defaultValue="assignments" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="schedule">AI Schedule</TabsTrigger>
        </TabsList>
        
        <TabsContent value="assignments" className="space-y-4">
          {/* Assignments List */}
          {filteredAssignments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Assignments Found</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {searchQuery ? "No assignments match your search." : "You haven't imported any assignments yet."}
                </p>
                {!searchQuery && (
                  <div className="flex gap-2">
                    <Button onClick={() => router.push('/assignments/create')}>
                      <Plus className="mr-2 h-4 w-4" />
                      Create Assignment
                    </Button>
                    <Button onClick={() => router.push('/import')}>
                      <BookOpen className="mr-2 h-4 w-4" />
                      Import from Canvas
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredAssignments.map((assignment) => {
                const daysUntilDue = getDaysUntilDue(assignment.due_date);
                const priority = getPriorityLevel(assignment);
                
                return (
                  <Card 
                    key={assignment.id} 
                    className={cn(
                      "hover:shadow-md transition-all cursor-pointer border-l-4",
                      priority === "critical" && "border-l-red-500",
                      priority === "high" && "border-l-orange-500",
                      priority === "medium" && "border-l-yellow-500",
                      priority === "low" && "border-l-green-500"
                    )}
                    onClick={() => router.push(`/assignments/${assignment.id}`)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-xl">{assignment.title}</CardTitle>
                            {assignment.canvas_assignment_id && (
                              <Badge variant="outline" className="text-xs">
                                <BookIcon className="h-3 w-3 mr-1" />
                                Imported
                              </Badge>
                            )}
                          </div>
                          {assignment.course_name && (
                            <CardDescription className="flex items-center">
                              <BookOpen className="mr-1 h-4 w-4" />
                              {assignment.course_name}
                            </CardDescription>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className="flex items-center gap-2">
                            {assignment.points_possible && (
                              <Badge variant="secondary">
                                {assignment.points_possible} pts
                              </Badge>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteAssignment(assignment);
                              }}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          {daysUntilDue !== null && (
                            <Badge 
                              variant={daysUntilDue < 0 ? "destructive" : 
                                      daysUntilDue === 0 ? "default" : 
                                      daysUntilDue <= 7 ? "secondary" : "outline"}
                            >
                              <Clock className="mr-1 h-3 w-3" />
                              {daysUntilDue > 0 ? `${daysUntilDue}d left` : 
                               daysUntilDue === 0 ? "Due today" : 
                               `${Math.abs(daysUntilDue)}d overdue`}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="pt-0">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center text-sm text-muted-foreground">
                          <CalendarDays className="mr-1 h-4 w-4" />
                          Due {formatDate(assignment.due_date)}
                        </div>
                        <Button variant="ghost" size="sm">
                          View Details
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </Button>
                      </div>
                      
                      {assignment.description && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                          {assignment.description}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-primary" />
                    AI-Powered Schedule
                  </CardTitle>
                  <CardDescription>
                    Intelligent task management and scheduling powered by Gemini
                  </CardDescription>
                </div>
                <Button onClick={generateScheduleSuggestions} disabled={generatingSchedule}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {generatingSchedule ? "Generating..." : "Regenerate Schedule"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {scheduleTasks.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid gap-3">
                    {scheduleTasks.map((task, index) => (
                      <div 
                        key={index} 
                        className={cn(
                          "flex items-start gap-3 p-4 border rounded-lg",
                          task.completed && "bg-muted/50",
                          task.priority === "critical" && "border-red-200 bg-red-50/30",
                          task.priority === "high" && "border-orange-200 bg-orange-50/30",
                          task.priority === "medium" && "border-yellow-200 bg-yellow-50/30"
                        )}
                      >
                        <div className="flex flex-col items-center mt-1">
                          <div className={cn(
                            "w-5 h-5 rounded-full border flex items-center justify-center",
                            task.completed ? "bg-primary border-primary" : "border-muted-foreground"
                          )}>
                            {task.completed && <CheckCircle className="h-3 w-3 text-white" />}
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between">
                            <h3
                              className={cn(
                                "font-medium",
                                task.completed && "line-through text-muted-foreground"
                              )}
                            >
                              {task.title}
                            </h3>
                            <Badge 
                              variant={task.priority === "critical" ? "destructive" : 
                                      task.priority === "high" ? "default" : 
                                      task.priority === "medium" ? "secondary" : "outline"}
                              className="text-xs"
                            >
                              {task.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {task.description}
                          </p>
                          <div className="flex items-center mt-2 text-xs text-muted-foreground">
                            <BookOpen className="mr-1 h-3 w-3" />
                            {task.assignment_title}
                          </div>
                          <div className="flex items-center mt-1 text-xs text-muted-foreground">
                            <Calendar className="mr-1 h-3 w-3" />
                            Due {new Date(task.due_date).toLocaleDateString()}
                            <Clock className="ml-3 mr-1 h-3 w-3" />
                            {task.estimated_hours} hours
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12">
                  <Brain className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Generate Your Schedule</h3>
                  <p className="text-muted-foreground text-center mb-6 max-w-md">
                    Click the "Generate Schedule" button to create a personalized task schedule that optimizes your time across all assignments based on due dates and priorities.
                  </p>
                  <Button 
                    onClick={generateScheduleSuggestions} 
                    disabled={generatingSchedule}
                    className="flex items-center gap-2"
                  >
                    {generatingSchedule ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Generating Schedule...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate Schedule
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!assignmentToDelete} onOpenChange={(open) => !open && cancelDelete()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the assignment "{assignmentToDelete?.title}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDelete}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteAssignment} 
              className="bg-destructive hover:bg-destructive/90"
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}


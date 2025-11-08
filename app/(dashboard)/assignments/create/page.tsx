"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Calendar, Target, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface Assignment {
  title: string;
  description: string;
  due_date: string;
  course_name: string;
  points_possible: number | null;
  submission_types: string[];
}

export default function CreateAssignmentPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [loading, setLoading] = useState(false);
  const [assignment, setAssignment] = useState({
    title: "",
    description: "",
    due_date: "",
    course_name: "",
    points_possible: "",
    submission_types: "",
  });

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to create assignments.",
          variant: "destructive",
        });
        return;
      }

      // Parse submission types
      const submissionTypes = assignment.submission_types
        .split(",")
        .map(type => type.trim())
        .filter(type => type.length > 0);

      // Parse points
      const pointsPossible = assignment.points_possible 
        ? parseFloat(assignment.points_possible as unknown as string) 
        : null;

      const newAssignment = {
        user_id: user.id,
        title: assignment.title,
        description: assignment.description,
        due_date: assignment.due_date || null,
        course_name: assignment.course_name || null,
        points_possible: pointsPossible,
        submission_types: submissionTypes,
      };

      const { error } = await supabase
        .from('assignments')
        .insert(newAssignment);

      if (error) {
        throw error;
      }

      toast({
        title: "Success",
        description: "Assignment created successfully!",
      });

      router.push('/assignments');
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to create assignment.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        onClick={() => router.push('/assignments')}
        className="mb-4"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Assignments
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Create New Assignment
          </CardTitle>
          <CardDescription>
            Manually add an assignment to your dashboard
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleCreateAssignment}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={assignment.title}
                onChange={(e) => setAssignment({...assignment, title: e.target.value})}
                placeholder="Assignment title"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={assignment.description}
                onChange={(e) => setAssignment({...assignment, description: e.target.value})}
                placeholder="Assignment description"
                rows={4}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="due_date">Due Date</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="due_date"
                    type="datetime-local"
                    value={assignment.due_date}
                    onChange={(e) => setAssignment({...assignment, due_date: e.target.value})}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="course_name">Course Name</Label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="course_name"
                    value={assignment.course_name}
                    onChange={(e) => setAssignment({...assignment, course_name: e.target.value})}
                    placeholder="Course name"
                    className="pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="points_possible">Points Possible</Label>
                <div className="relative">
                  <Target className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="points_possible"
                    type="number"
                    value={assignment.points_possible}
                    onChange={(e) => setAssignment({...assignment, points_possible: e.target.value})}
                    placeholder="Points"
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="submission_types">Submission Types</Label>
                <Input
                  id="submission_types"
                  value={assignment.submission_types}
                  onChange={(e) => setAssignment({...assignment, submission_types: e.target.value})}
                  placeholder="Comma separated (e.g. online_text_entry, file_upload)"
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => router.push('/assignments')}
              type="button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !assignment.title}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Assignment
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
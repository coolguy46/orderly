"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle, 
  AlertDialogTrigger 
} from "@/components/ui/alert-dialog";
import { 
  LogOut, 
  Trash2, 
  User, 
  Palette, 
  Link, 
  Shield, 
  Bell, 
  Key,
  Sun,
  Moon,
  Monitor,
  Eye,
  EyeOff,
  Save,
  Check,
  X
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTheme } from "next-themes";

const FormSchema = z.object({
  canvasUrl: z.string().min(1, {
    message: "Canvas URL is required.",
  }).refine((url) => {
    // Allow both with and without protocol
    return url.startsWith('http://') || url.startsWith('https://') || !url.includes('://');
  }, {
    message: "Please enter a valid URL or domain.",
  }),
  canvasToken: z.string().min(1, {
    message: "Canvas token is required.",
  }),
});

const ProfileFormSchema = z.object({
  fullName: z.string().min(1, {
    message: "Full name is required.",
  }),
  email: z.string().email({
    message: "Please enter a valid   email.",
  }),
});

const NotificationFormSchema = z.object({
  emailNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  assignmentReminders: z.boolean(),
  studyPlanUpdates: z.boolean(),
});

export default function SettingsPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const { theme, setTheme } = useTheme();
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showToken, setShowToken] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [preferences, setPreferences] = useState({
    emailNotifications: true,
    pushNotifications: true,
    assignmentReminders: true,
    studyPlanUpdates: true,
  });

  const canvasForm = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      canvasUrl: "",
      canvasToken: "",
    },
  });

  const profileForm = useForm<z.infer<typeof ProfileFormSchema>>({
    resolver: zodResolver(ProfileFormSchema),
    defaultValues: {
      fullName: "",
      email: "",
    },
  });

  const notificationForm = useForm<z.infer<typeof NotificationFormSchema>>({
    resolver: zodResolver(NotificationFormSchema),
    defaultValues: {
      emailNotifications: true,
      pushNotifications: true,
      assignmentReminders: true,
      studyPlanUpdates: true,
    },
  });

  useEffect(() => {
    fetchUserData();
    fetchPreferences();
  }, []);

  const fetchUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        profileForm.setValue("fullName", user.user_metadata?.full_name || "");
        profileForm.setValue("email", user.email || "");
        
        // Fetch Canvas token if exists
        const { data: canvasData, error } = await supabase
          .from('canvas_tokens')
          .select('*')
          .eq('user_id', user.id)
          .single();
        
        if (canvasData && !error) {
          canvasForm.setValue("canvasUrl", canvasData.canvas_domain);
          // We don't fetch the token for security reasons
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const fetchPreferences = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (data && !error) {
        setPreferences({
          emailNotifications: data.email_notifications ?? true,
          pushNotifications: data.push_notifications ?? true,
          assignmentReminders: data.assignment_reminders ?? true,
          studyPlanUpdates: data.study_plan_updates ?? true,
        });
        
        notificationForm.setValue("emailNotifications", data.email_notifications ?? true);
        notificationForm.setValue("pushNotifications", data.push_notifications ?? true);
        notificationForm.setValue("assignmentReminders", data.assignment_reminders ?? true);
        notificationForm.setValue("studyPlanUpdates", data.study_plan_updates ?? true);
      }
    } catch (error) {
      console.error("Error fetching preferences:", error);
    }
  };

  async function onCanvasSubmit(data: z.infer<typeof FormSchema>) {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to connect Canvas.",
          variant: "destructive",
        });
        return;
      }

      // Save Canvas credentials to Supabase
      const { error } = await supabase
        .from('canvas_tokens')
        .upsert({
          user_id: user.id,
          canvas_domain: data.canvasUrl,
          access_token: data.canvasToken,
        }, {
          onConflict: 'user_id'
        });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to save Canvas credentials.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Canvas credentials saved successfully! If you're on the import page, you may need to refresh to use the new token.",
      });
      
      // Reset the token field for security, but keep the URL
      canvasForm.setValue("canvasToken", "");
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function onProfileSubmit(data: z.infer<typeof ProfileFormSchema>) {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to update profile.",
          variant: "destructive",
        });
        return;
      }

      // Update user metadata
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: data.fullName,
        }
      });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to update profile.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Profile updated successfully!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function onNotificationSubmit(data: z.infer<typeof NotificationFormSchema>) {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to update preferences.",
          variant: "destructive",
        });
        return;
      }

      // Save preferences to Supabase
      const { error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: user.id,
          email_notifications: data.emailNotifications,
          push_notifications: data.pushNotifications,
          assignment_reminders: data.assignmentReminders,
          study_plan_updates: data.studyPlanUpdates,
        });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to save preferences.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Notification preferences saved successfully!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      router.push('/login');
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign out.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteCanvasConnection = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('canvas_tokens')
        .delete()
        .eq('user_id', user.id);

      if (error) {
        toast({
          title: "Error",
          description: "Failed to delete Canvas connection.",
          variant: "destructive",
        });
        return;
      }

      canvasForm.reset({
        canvasUrl: "",
        canvasToken: "",
      });

      toast({
        title: "Success",
        description: "Canvas connection deleted successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Delete user data
      const { error: assignmentsError } = await supabase
        .from('assignments')
        .delete()
        .eq('user_id', user.id);

      const { error: tasksError } = await supabase
        .from('tasks')
        .delete()
        .eq('user_id', user.id);

      const { error: studyPlansError } = await supabase
        .from('study_plans')
        .delete()
        .eq('user_id', user.id);

      const { error: canvasTokensError } = await supabase
        .from('canvas_tokens')
        .delete()
        .eq('user_id', user.id);

      // Delete user account
      const { error: userError } = await supabase.auth.admin.deleteUser(user.id);

      if (assignmentsError || tasksError || studyPlansError || canvasTokensError || userError) {
        toast({
          title: "Error",
          description: "Failed to delete account. Please contact support.",
          variant: "destructive",
        });
        return;
      }

      router.push('/login');
      toast({
        title: "Success",
        description: "Account deleted successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Settings</h3>
        <p className="text-sm text-muted-foreground">
          Manage your account settings and preferences.
        </p>
      </div>
      <Tabs defaultValue="profile" className="flex flex-col md:flex-row gap-6">
        <TabsList className="flex flex-col h-full w-full md:w-1/4">
          <TabsTrigger value="profile" className="flex items-center justify-start gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center justify-start gap-2">
            <Palette className="h-4 w-4" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center justify-start gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="connect" className="flex items-center justify-start gap-2">
            <Link className="h-4 w-4" />
            Connect
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center justify-start gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
        </TabsList>
        <div className="w-full">
          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Profile</CardTitle>
                <CardDescription>
                  Update your personal information and profile details.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...profileForm}>
                  <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-6">
                    <FormField
                      control={profileForm.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Your full name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="your.email@example.com" {...field} readOnly />
                          </FormControl>
                          <FormDescription>
                            Your email address is managed by your authentication provider.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end">
                      <Button type="submit" disabled={isSaving}>
                        {isSaving ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Save Changes
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
                <div className="pt-6 mt-6 border-t">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Sign Out</h4>
                      <p className="text-sm text-muted-foreground">
                        Sign out of your current session.
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline">
                          <LogOut className="mr-2 h-4 w-4" />
                          Sign Out
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            You will be signed out of your account and redirected to the login page.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleLogout}>
                            Sign Out
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="appearance">
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                  Customize the appearance of the app. Automatically switch between day
                  and night themes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium">Theme</h4>
                    <p className="text-sm text-muted-foreground">
                      Select the theme for the application.
                    </p>
                  </div>
                  <Select value={theme} onValueChange={setTheme}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">
                        <div className="flex items-center gap-2">
                          <Sun className="h-4 w-4" />
                          Light
                        </div>
                      </SelectItem>
                      <SelectItem value="dark">
                        <div className="flex items-center gap-2">
                          <Moon className="h-4 w-4" />
                          Dark
                        </div>
                      </SelectItem>
                      <SelectItem value="system">
                        <div className="flex items-center gap-2">
                          <Monitor className="h-4 w-4" />
                          System
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>
                  Configure how you receive notifications.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...notificationForm}>
                  <form onSubmit={notificationForm.handleSubmit(onNotificationSubmit)} className="space-y-6">
                    <div className="space-y-4">
                      <FormField
                        control={notificationForm.control}
                        name="emailNotifications"
                        render={({ field }) => (
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium">Email Notifications</h4>
                              <p className="text-sm text-muted-foreground">
                                Receive notifications via email.
                              </p>
                            </div>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </div>
                        )}
                      />
                      <FormField
                        control={notificationForm.control}
                        name="pushNotifications"
                        render={({ field }) => (
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium">Push Notifications</h4>
                              <p className="text-sm text-muted-foreground">
                                Receive push notifications on your device.
                              </p>
                            </div>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </div>
                        )}
                      />
                      <FormField
                        control={notificationForm.control}
                        name="assignmentReminders"
                        render={({ field }) => (
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium">Assignment Reminders</h4>
                              <p className="text-sm text-muted-foreground">
                                Get reminders about upcoming assignments.
                              </p>
                            </div>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </div>
                        )}
                      />
                      <FormField
                        control={notificationForm.control}
                        name="studyPlanUpdates"
                        render={({ field }) => (
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-medium">Study Plan Updates</h4>
                              <p className="text-sm text-muted-foreground">
                                Receive updates about your study plans.
                              </p>
                            </div>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </div>
                        )}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" disabled={isSaving}>
                        {isSaving ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Save Preferences
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="connect">
            <Card>
              <CardHeader>
                <CardTitle>Connect to Canvas</CardTitle>
                <CardDescription>
                  Connect your Canvas account to import your assignments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...canvasForm}>
                  <form onSubmit={canvasForm.handleSubmit(onCanvasSubmit)} className="space-y-6">
                    <FormField
                      control={canvasForm.control}
                      name="canvasUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Canvas URL</FormLabel>
                          <FormControl>
                            <Input placeholder="https://canvas.instructure.com" {...field} />
                          </FormControl>
                          <FormDescription>
                            This is your institution's Canvas URL.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={canvasForm.control}
                      name="canvasToken"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Canvas Access Token</FormLabel>
                          <div className="relative">
                            <FormControl>
                              <Input 
                                type={showToken ? "text" : "password"} 
                                placeholder="Your token" 
                                {...field} 
                              />
                            </FormControl>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                              onClick={() => setShowToken(!showToken)}
                            >
                              {showToken ? (
                                <EyeOff className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <Eye className="h-4 w-4 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                                              <FormDescription>
                      Enter your Canvas domain (e.g., school.instructure.com) and a valid access token.
                      After saving, you'll need to refresh the import page to use the new token.
                    </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex gap-2">
                      <Button type="submit" disabled={isLoading}>
                        {isLoading ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Connecting...
                          </>
                        ) : (
                          <>
                            <Link className="mr-2 h-4 w-4" />
                            Connect
                          </>
                        )}
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" type="button" disabled={!canvasForm.watch("canvasUrl")}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Connection
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Canvas Connection</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete your Canvas connection and credentials. You'll need to reconnect to import assignments.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDeleteCanvasConnection}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="security">
            <Card>
              <CardHeader>
                <CardTitle>Security</CardTitle>
                <CardDescription>
                  Manage your account security settings.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Two-Factor Authentication</h4>
                      <p className="text-sm text-muted-foreground">
                        Add an extra layer of security to your account.
                      </p>
                    </div>
                    <Button variant="outline" disabled>
                      Enable
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Active Sessions</h4>
                      <p className="text-sm text-muted-foreground">
                        See and manage devices where you're logged in.
                      </p>
                    </div>
                    <Button variant="outline" disabled>
                      Manage
                    </Button>
                  </div>
                  <div className="pt-4 border-t">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-destructive">Delete Account</h4>
                        <p className="text-sm text-muted-foreground">
                          Permanently delete your account and all associated data.
                        </p>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Account
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently delete your account
                              and remove all your data from our servers.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDeleteAccount} className="bg-destructive hover:bg-destructive/90">
                              Delete Account
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

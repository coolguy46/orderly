-- Create assignment_schedules table
CREATE TABLE IF NOT EXISTS public.assignment_schedules (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on assignment_schedules
ALTER TABLE public.assignment_schedules ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only access their own assignment schedules
CREATE POLICY "Users can view own assignment schedules" ON public.assignment_schedules
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own assignment schedules" ON public.assignment_schedules
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own assignment schedules" ON public.assignment_schedules
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own assignment schedules" ON public.assignment_schedules
  FOR DELETE USING (auth.uid() = user_id);

-- Add updated_at trigger
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.assignment_schedules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
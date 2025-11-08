'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  FileUp,
  Settings,
  BookCheck,
  ChevronLeft,
  ChevronRight,
  User,
  LogOut,
  HelpCircle,
  Calendar,
  BarChart3,
} from 'lucide-react'

export default function Sidebar() {
  const router = useRouter()
  const pathname = usePathname()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [user, setUser] = useState<any>(null)
  const supabase = createClientComponentClient()

  // Fetch user data
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)
    }

    fetchUser()
  }, [supabase])

  // Auto-collapse sidebar on mobile
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setIsCollapsed(true)
      } else {
        setIsCollapsed(false)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const menuItems = [
    { href: '/home', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/assignments', label: 'Assignments', icon: BookCheck },
    { href: '/calendar', label: 'Calendar', icon: Calendar },
    { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/import', label: 'Import Assignments', icon: FileUp },
  ]

  const bottomMenuItems = [
    { href: '/settings', label: 'Settings', icon: Settings },
    { href: '/help', label: 'Help & Support', icon: HelpCircle },
  ]

  const SidebarButton = ({ item, isActive }: { item: any, isActive: boolean }) => {
    const button = (
      <Button
        variant={isActive ? 'secondary' : 'ghost'}
        className={cn(
          'w-full justify-start h-12 transition-all duration-300 group relative',
          isCollapsed ? 'px-2' : 'px-4',
          isActive 
            ? 'bg-primary/15 text-primary border-r-2 border-primary shadow-md' 
            : 'hover:bg-accent/70 hover:text-accent-foreground hover:shadow-sm'
        )}
        onClick={() => router.push(item.href)}
      >
        <item.icon className={cn(
          'h-5 w-5 transition-all duration-300',
          isCollapsed ? 'mr-0' : 'mr-3'
        )} />
        {!isCollapsed && (
          <span className="text-sm font-medium transition-opacity duration-300">
            {item.label}
          </span>
        )}
        {isActive && !isCollapsed && (
          <div className="absolute right-2 w-2 h-2 bg-primary rounded-full animate-pulse" />
        )}
      </Button>
    )

    if (isCollapsed) {
      return (
        <TooltipProvider delayDuration={100}>
          <Tooltip>
            <TooltipTrigger asChild>
              {button}
            </TooltipTrigger>
            <TooltipContent side="right" className="ml-2">
              <p>{item.label}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )
    }

    return button
  }

  return (
    <Card className={cn(
      'h-full flex flex-col border-r shadow-lg bg-gradient-to-b from-background to-muted/20 transition-all duration-300',
      isCollapsed ? 'w-16' : 'w-64'
    )}>
      {/* Header */}
      <div className={cn(
        'flex items-center p-4 border-b bg-gradient-to-r from-primary/5 to-primary/10 transition-all duration-300',
        isCollapsed ? 'justify-center' : 'justify-between'
      )}>
        <div className={cn(
          'flex items-center transition-all duration-300',
          isCollapsed && 'justify-center'
        )}>
          <div className="bg-primary p-2 rounded-lg">
            <BookCheck className="h-6 w-6 text-primary-foreground flex-shrink-0" />
          </div>
          {!isCollapsed && (
            <div className="ml-3">
              <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                Orderly
              </h1>
              <p className="text-xs text-muted-foreground">Assignment Manager</p>
            </div>
          )}
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'h-8 w-8 p-0 hover:bg-accent transition-all duration-300',
            isCollapsed && 'mt-4'
          )}
          onClick={() => setIsCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {!isCollapsed && (
          <div className="px-3 py-2">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Navigation
            </h2>
          </div>
        )}
        {menuItems.map((item) => (
          <SidebarButton
            key={item.href}
            item={item}
            isActive={pathname === item.href || (item.href !== '/home' && pathname.startsWith(item.href))}
          />
        ))}
      </nav>

      {/* Bottom Section */}
      <div className="p-3 border-t bg-gradient-to-r from-muted/20 to-muted/10">
        {/* Bottom Menu Items */}
        <div className="space-y-1 mb-3">
          {bottomMenuItems.map((item) => (
            <SidebarButton
              key={item.href}
              item={item}
              isActive={pathname === item.href || pathname.startsWith(item.href)}
            />
          ))}
        </div>

        <Separator className="my-3" />

        {/* User Profile */}
        <div className={cn(
          'flex items-center transition-all duration-300',
          isCollapsed ? 'justify-center' : 'space-x-3'
        )}>
          <Avatar className="h-10 w-10 border-2 border-primary/20">
            <AvatarImage src={user?.user_metadata?.avatar_url || ""} alt="User" />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              <User className="h-5 w-5" />
            </AvatarFallback>
          </Avatar>
          
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">
                {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student User'}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          )}
          
          {!isCollapsed && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                    onClick={async () => {
                      await supabase.auth.signOut()
                      router.push('/')
                    }}
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Sign Out</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>
    </Card>
  )
}
"use client"

import Sidebar from '@/app/components/Sidebar';
import AuthWrapper from './auth-wrapper';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ChevronRight, Home } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  
  // Generate breadcrumb from pathname
  const breadcrumbs = pathname.split('/').filter(Boolean).map((path, index, arr) => {
    const href = '/' + arr.slice(0, index + 1).join('/');
    const label = path.charAt(0).toUpperCase() + path.slice(1).replace(/-/g, ' ');
    return { href, label };
  });

  return (
    <AuthWrapper>
      <div className="flex h-screen">
        <div className="w-64 flex-shrink-0 transition-all duration-300">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto bg-muted/10">
          {/* Breadcrumb Navigation */}
          <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-sm border-b p-4">
            <div className="max-w-7xl mx-auto flex items-center">
              <nav className="flex items-center space-x-1 text-sm text-muted-foreground">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 px-2"
                  onClick={() => window.location.href = '/home'}
                >
                  <Home className="h-4 w-4" />
                </Button>
                <ChevronRight className="h-4 w-4" />
                {breadcrumbs.map((crumb, index) => (
                  <div key={crumb.href} className="flex items-center">
                    <Button
                      variant={index === breadcrumbs.length - 1 ? "default" : "ghost"}
                      size="sm"
                      className={`h-8 px-2 ${index === breadcrumbs.length - 1 ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}`}
                      onClick={() => window.location.href = crumb.href}
                    >
                      {crumb.label}
                    </Button>
                    {index < breadcrumbs.length - 1 && (
                      <ChevronRight className="h-4 w-4 mx-1" />
                    )}
                  </div>
                ))}
              </nav>
            </div>
          </div>
          
          {/* Main Content */}
          <div className="p-6">
            <div className="max-w-7xl mx-auto">
              {children}
            </div>
          </div>
        </main>
      </div>
    </AuthWrapper>
  );
}
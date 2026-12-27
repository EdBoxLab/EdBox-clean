'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { BookOpen, Clock, Trophy, Plus, Loader2, TrendingUp, Trash2 } from 'lucide-react';
import ShareButton from '@/components/ShareButton';
import ShareModal, { useShareModal } from '@/components/ShareModal';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import posthog from 'posthog-js';

interface SkillGraph {
  id: string;
  goal: string;
  nodes: any[];
  created_at: string;
}



export default function CoursesPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const { isOpen, content, openShareModal, closeShareModal } = useShareModal();
  const [courses, setCourses] = useState<SkillGraph[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetchCourses();
    getUser();
  }, []);

  const getUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
  };

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/skill-graph/list');
      const data = await response.json();

      if (data.success) {
        setCourses(data.courses || []);
        setProgress(data.progress || {});
      }
    } catch (err) {
      console.error('Failed to fetch courses:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCourse = async (e: React.MouseEvent, courseId: string) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this course? This action cannot be undone.')) return;

    try {
      // Get course info before deletion for tracking
      const deletedCourse = courses.find(c => c.id === courseId);

      const response = await fetch(`/api/skill-graph/${courseId}`, {
        method: 'DELETE',
      });
      const data = await response.json();

      if (data.success) {
        setCourses(courses.filter(c => c.id !== courseId));

        // Track course deletion event
        posthog.capture('course_deleted', {
          course_id: courseId,
          course_title: deletedCourse?.goal,
          skills_count: deletedCourse?.nodes?.length || 0,
        });
      } else {
        alert(data.error || 'Failed to delete course');
      }
    } catch (err) {
      console.error('Error deleting course:', err);
      alert('Failed to delete course');
    }
  };

  const getProgressPercentage = (courseId: string) => {
    return Math.round((progress[courseId] || 0) * 100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-card flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        >
          <Loader2 className="w-12 h-12 text-primary0" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-card text-foreground p-4 sm:p-6 md:p-8">
      <div className="max-w-7xl mx-auto">

          {/* Header */}
          <div className="mb-8 md:mb-12">
            <h1 className="text-3xl md:text-4xl font-bold mb-2">My Learning Paths</h1>
            <p className="text-muted-foreground">Continue your journey or start a new one</p>
          </div>

        {/* Courses Grid */}
        {courses.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <div className="inline-flex p-6 bg-primary/10 rounded-full mb-6">
              <BookOpen className="w-16 h-16 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-4">No courses yet</h2>
            <p className="text-muted-foreground mb-8">Start your first learning path to begin your journey</p>
            <button
              onClick={() => router.push('/creator')}
              className="px-6 py-3 bg-primary hover:bg-primary text-white rounded-xl transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Create New Course
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course, index) => {
              const progressPct = getProgressPercentage(course.id);
              const totalMinutes = course.nodes.reduce((sum: number, n: any) => sum + (n.estimatedMinutes || 0), 0);
              const totalXP = course.nodes.reduce((sum: number, n: any) => sum + (n.xpReward || 0), 0);

              return (
                <motion.div
                  key={course.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  onClick={() => router.push(`/learning-path/${course.id}`)}
                  className="group cursor-pointer"
                >
                  <div className="relative bg-muted rounded-2xl p-6 border border-border hover:border-primary transition-all hover:shadow-xl ">
                    {/* Progress Badge */}
                    {progressPct > 0 && (
                      <div className="absolute top-4 right-4 flex items-center gap-1 px-2 py-1 bg-primary/20 rounded-full text-xs font-bold text-primary">
                        <TrendingUp className="w-3 h-3" />
                        {progressPct}%
                      </div>
                    )}

                        {/* Share & Delete Buttons */}
                          <div 
                            className="absolute bottom-2 right-2 z-10 flex items-center gap-3"
                            onClick={(e: React.MouseEvent) => {
                              e.stopPropagation();
                            }}
                          >
                            <button
                              onClick={(e) => handleDeleteCourse(e, course.id)}
                              className="p-2.5 bg-card hover:bg-red-500 text-muted-foreground hover:text-foreground rounded-xl border border-border hover:border-red-500 transition-all active:scale-95 shadow-lg"
                              title="Delete Course"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          <ShareButton
                            content={{
                              type: 'learning-path',
                              id: course.id,
                              title: course.goal,
                              description: `Master ${course.goal} with this personalized learning path containing ${course.nodes.length} skills`,
                              creatorName: user?.user_metadata?.full_name || user?.email || 'EdBox User'
                            }}
                            userId={user?.id}
                            variant="icon"
                            size="md"
                            className="bg-card hover:bg-muted text-foreground border border-border shadow-xl rounded-xl p-2.5"
                          />
                        </div>


                    {/* Icon */}
                    <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform text-white">
                      <BookOpen className="w-6 h-6 text-foreground" />
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-bold mb-2 line-clamp-2">{course.goal}</h3>

                    {/* Stats */}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                      <div className="flex items-center gap-1">
                        <BookOpen className="w-4 h-4" />
                        <span>{course.nodes.length} skills</span>
                      </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>{totalMinutes}m</span>
                        </div>
                      </div>

                    {/* Progress Bar */}
                    <div className="h-2 bg-accent rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-primary "
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 1, delay: index * 0.1 + 0.3 }}
                      />
                    </div>

                    {/* Date */}
                    <p className="text-xs text-muted-foreground mt-4">
                      Started {new Date(course.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </motion.div>
              );
            })}

            {/* Add New Course Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: courses.length * 0.1 }}
              onClick={() => router.push('/creator')}
              className="cursor-pointer"
            >
              <div className="bg-muted border-2 border-dashed border-border hover:border-primary rounded-2xl p-6 h-full flex flex-col items-center justify-center text-center transition-all hover:bg-muted">
                <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center mb-4">
                  <Plus className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-bold mb-2">New Learning Path</h3>
                <p className="text-sm text-muted-foreground">Start a new journey</p>
              </div>
            </motion.div>
          </div>
        )}

      </div>
      
      {/* Share Modal */}
      <ShareModal
        isOpen={isOpen}
        onClose={closeShareModal}
        content={content || {
          type: 'learning-path',
          id: '',
          title: 'Learning Path',
          description: 'Discover amazing learning content on EdBox'
        }}
        userId={user?.id}
      />
    </div>
  );
}

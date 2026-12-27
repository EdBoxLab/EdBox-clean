'use client';

import { useState, useEffect, useMemo } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import posthog from 'posthog-js';
import { motion, AnimatePresence } from 'framer-motion';
import { User, GraduationCap, MapPin, Calendar, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import Select from 'react-select';
import countryList from 'react-select-country-list';

export default function OnboardingForm({ onComplete }: { onComplete?: (profile: any) => void }) {
  const supabase = createSupabaseBrowserClient();
  const router = useRouter();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Added full_name to state
  const [formData, setFormData] = useState({
    full_name: '',
    country: '',
    education: '',
    age: '',
    interests: [] as string[],
    goal: ''
  });

  const countryOptions = useMemo(() => countryList().getData(), []);

  const educationLevels = [
    'High School',
    'Undergraduate',
    'Graduate',
    'Professional',
    'Self-Learner'
  ];

  const interestOptions = [
    'Mathematics',
    'Science',
    'Technology',
    'Languages',
    'Arts',
    'Business',
    'History',
    'Literature'
  ];

  const goalOptions = [
    'Prepare for exams',
    'Learn new skills',
    'Career advancement',
    'Personal growth',
    'Academic research'
  ];

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);

      // 2. Pre-fill name if it exists in metadata (e.g. from Google)
      if (user) {
        const metaName = user.user_metadata?.full_name || user.user_metadata?.name;
        if (metaName) {
          setFormData(prev => ({ ...prev, full_name: metaName }));
        }
      }
    };
    fetchUser();
  }, [supabase]);

  const handleInterestToggle = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleEducationSelect = (level: string) => {
    setFormData({ ...formData, education: level });
    setTimeout(() => {
      setStep(3);
    }, 300);
  };

  const handleGoalSelect = (selectedGoal: string) => {
    setFormData(prev => ({ ...prev, goal: selectedGoal }));
  };

  const handleNext = () => {
    if (step < 4) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = async () => {
    if (!user || isSubmitting || !formData.goal) return;

    setIsSubmitting(true);

    try {
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      // 3. Prepare data INCLUDING full_name and last_activity_date
      const profileData = {
        full_name: formData.full_name, // Fixes the NOT NULL constraint
        country: formData.country,
        education: formData.education,
        age: parseInt(formData.age, 10),
        interests: formData.interests,
        goal: formData.goal,
        onboarding_completed: true,
        last_activity_date: new Date().toISOString(), // Fixes the NOT NULL constraint for last_activity_date
      };

      let result;

      if (existingProfile) {
        result = await supabase
          .from('profiles')
          .update(profileData)
          .eq('id', user.id)
          .select();
      } else {
        // Safe insert handling
        result = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            email: user.email, // Good practice to include email
            ...profileData
          })
          .select();
      }

      if (result.error) {
        console.error('Database error:', result.error);
        alert(`Failed to save profile: ${result.error.message}`);
        setIsSubmitting(false);
      } else {
        await supabase
          .from('user_preferences')
          .upsert({
            id: user.id,
            interests: formData.interests,
            learning_style: 'visual',
            onboarded: true,
            updated_at: new Date().toISOString()
          }, { onConflict: 'id' });

        posthog.capture('onboarding_completed', {
          full_name: formData.full_name,
          country: formData.country,
          education: formData.education,
          age: parseInt(formData.age, 10),
          interests: formData.interests,
          goal: formData.goal,
        });

        posthog.identify(user.id, {
          name: formData.full_name, // Update PostHog profile too
          country: formData.country,
          education: formData.education,
          interests: formData.interests,
          goal: formData.goal,
        });

        if (onComplete) {
          onComplete({ ...profileData, id: user.id });
        } else {
          router.push('/');
          router.refresh();
          setTimeout(() => {
            window.location.href = '/';
          }, 500);
        }
      }
    } catch (err) {
      console.error('Unexpected error:', err);
      alert('An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  };

  const isStepValid = () => {
    switch (step) {
      case 1:
        // 4. Validate name is present and sane length
        return (
          formData.full_name.trim().length > 1 &&
          formData.country.trim() !== '' &&
          formData.age !== '' &&
          parseInt(formData.age) >= 10 &&
          parseInt(formData.age) <= 100
        );
      case 2:
        return formData.education !== '';
      case 3:
        return formData.interests.length > 0;
      case 4:
        return formData.goal !== '';
      default:
        return false;
    }
  };

  return (
    <div className="fixed inset-0 bg-card flex flex-col items-center p-4 overflow-y-auto overscroll-contain scroll-smooth z-[100]">
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-purple-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-2xl bg-card rounded-3xl shadow-2xl border border-border flex flex-col my-auto shrink-0 mb-8"
      >
        <div className="h-1.5 bg-muted flex-shrink-0">
          <motion.div
            className="h-full bg-primary "
            initial={{ width: '25%' }}
            animate={{ width: `${(step / 4) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <div className="overflow-y-auto flex-1 overscroll-contain">
          <div className="p-6 sm:p-8 md:p-12">
            <div className="text-center mb-8">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg  text-white"
              >
                <Sparkles className="w-8 h-8 text-foreground" />
              </motion.div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-2 text-foreground">
                Welcome to EdBox
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base">
                Let's personalize your learning experience
              </p>
            </div>

            <div className="flex justify-center gap-2 mb-8">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`h-2 rounded-full transition-all ${s === step ? 'w-8 bg-primary' :
                      s < step ? 'w-2 bg-primary/50' :
                        'w-2 bg-accent'
                    }`}
                />
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {step === 1 && (
                  <div className="space-y-6">
                    {/* 5. NEW: Full Name Input Field */}
                    <div>
                      <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
                        <User className="w-4 h-4 text-primary" />
                        What should we call you?
                      </label>
                      <input
                        type="text"
                        value={formData.full_name}
                        onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                        placeholder="Your full name"
                        className="w-full bg-muted border border-border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
                        <MapPin className="w-4 h-4 text-primary" />
                        Where are you from?
                      </label>
                      <Select
                        options={countryOptions}
                        value={countryOptions.find((option: { label: string; value: string }) => option.label === formData.country)}
                        onChange={(value) => setFormData({ ...formData, country: value?.label || '' })}
                        placeholder="Select your country"
                        classNamePrefix="react-select"
                        styles={{
                          control: (base) => ({
                            ...base,
                            backgroundColor: 'rgba(39, 39, 42, 0.5)',
                            borderColor: '#3f3f46',
                            borderRadius: '0.75rem',
                            padding: '2px',
                            color: 'white',
                            boxShadow: 'none',
                            '&:hover': { borderColor: '#52525b' }
                          }),
                          menu: (base) => ({
                            ...base,
                            backgroundColor: '#18181b',
                            border: '1px solid #3f3f46',
                            borderRadius: '0.75rem',
                            zIndex: 100
                          }),
                          option: (base, state) => ({
                            ...base,
                            backgroundColor: state.isFocused ? '#27272a' : 'transparent',
                            color: 'white',
                            cursor: 'pointer',
                            '&:active': { backgroundColor: '#3f3f46' }
                          }),
                          singleValue: (base) => ({ ...base, color: 'white' }),
                          input: (base) => ({ ...base, color: 'white' }),
                          placeholder: (base) => ({ ...base, color: '#71717a' })
                        }}
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
                        <Calendar className="w-4 h-4 text-primary" />
                        How old are you?
                      </label>
                      <input
                        type="number"
                        value={formData.age}
                        onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                        placeholder="Your age"
                        min="10"
                        max="100"
                        className="w-full bg-muted border border-border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && isStepValid()) {
                            handleNext();
                          }
                        }}
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-4">
                      <GraduationCap className="w-4 h-4 text-primary" />
                      What's your education level?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {educationLevels.map((level) => (
                        <motion.button
                          key={level}
                          onClick={() => handleEducationSelect(level)}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className={`p-4 rounded-xl border-2 transition-all text-left ${formData.education === level
                              ? 'border-primary bg-primary/10 text-foreground'
                              : 'border-border bg-muted text-muted-foreground hover:border-border'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{level}</span>
                            {formData.education === level && (
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            )}
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-4">
                      <Sparkles className="w-4 h-4 text-primary" />
                      What interests you? (Select at least one)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {interestOptions.map((interest) => (
                        <motion.button
                          key={interest}
                          onClick={() => handleInterestToggle(interest)}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className={`p-3 rounded-xl border-2 transition-all ${formData.interests.includes(interest)
                              ? 'border-primary bg-primary/10 text-foreground'
                              : 'border-border bg-muted text-muted-foreground hover:border-border'
                            }`}
                        >
                          <span className="text-sm font-medium">{interest}</span>
                        </motion.button>
                      ))}
                    </div>
                    <p className="text-muted-foreground text-xs mt-3 text-center">
                      Selected: {formData.interests.length} {formData.interests.length === 1 ? 'interest' : 'interests'}
                    </p>
                  </div>
                )}

                {step === 4 && (
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-4">
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                      What's your primary goal?
                    </label>
                    <div className="space-y-3">
                      {goalOptions.map((goal) => (
                        <motion.button
                          key={goal}
                          onClick={() => handleGoalSelect(goal)}
                          disabled={isSubmitting}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          className={`w-full p-4 rounded-xl border-2 transition-all text-left ${formData.goal === goal
                              ? 'border-primary bg-primary/10 text-foreground'
                              : 'border-border bg-muted text-muted-foreground hover:border-border'
                            } ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{goal}</span>
                            {formData.goal === goal && (
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            )}
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="border-t border-border p-4 sm:p-6 bg-card flex-shrink-0">
          <div className="flex gap-3">
            {step > 1 && (
              <button
                onClick={handleBack}
                disabled={isSubmitting}
                className="px-6 py-3 bg-muted hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed text-foreground rounded-xl font-medium transition"
              >
                Back
              </button>
            )}
            {step < 4 && (
              <button
                onClick={handleNext}
                disabled={!isStepValid()}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary disabled:cursor-not-allowed text-white rounded-xl font-semibold transition shadow-lg "
              >
                Next
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
            {step === 4 && (
              <button
                onClick={handleSubmit}
                disabled={!isStepValid() || isSubmitting}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary disabled:cursor-not-allowed text-white rounded-xl font-semibold transition shadow-lg shadow-green-500/30"
              >
                {isSubmitting ? (
                  <>
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                      <Sparkles className="w-5 h-5" />
                    </motion.span>
                    Setting up...
                  </>
                ) : (
                  <>
                    Complete Setup
                    <CheckCircle2 className="w-5 h-5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

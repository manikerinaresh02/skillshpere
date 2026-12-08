import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { SkillGlobe } from '@/components/three-d/SkillGlobe';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { User, Mail, Building, Edit, Save, Camera, Settings, Bell, Shield, Briefcase, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { UserPreferences, DEFAULT_PREFERENCES } from '@/types';
import { EXPERIENCE_OPTIONS, experienceLabel, parseList } from '@/components/profile/options';
import { PasswordCard } from '@/components/profile/PasswordCard';
import { EmailCard } from '@/components/profile/EmailCard';
import { TwoFactorCard } from '@/components/profile/TwoFactorCard';
import { DeleteAccountCard } from '@/components/profile/DeleteAccountCard';

const TABS = ['profile', 'settings', 'notifications', 'security'] as const;
type Tab = typeof TABS[number];

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const emptyForm = {
  firstName: '',
  lastName: '',
  username: '',
  jobTitle: '',
  company: '',
  experience: '',
  interests: '',
  bio: '',
};

// Only the on/off preferences (marketCountry is a string).
type ToggleKey = Exclude<keyof UserPreferences, 'marketCountry'>;

const NOTIFICATION_TOPICS: { key: ToggleKey; title: string; description: string }[] = [
  { key: 'jobMatches', title: 'Job Matches', description: 'Get notified about new job opportunities' },
  { key: 'skillUpdates', title: 'Skill Updates', description: 'Receive updates about skill demand changes' },
  { key: 'learningReminders', title: 'Learning Reminders', description: 'Get reminded about your learning goals' },
  { key: 'marketInsights', title: 'Market Insights', description: 'Receive weekly market trend reports' },
];

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab') as Tab | null;
  const activeTab: Tab = requestedTab && TABS.includes(requestedTab) ? requestedTab : 'profile';
  const setActiveTab = (tab: string) => setSearchParams(tab === 'profile' ? {} : { tab }, { replace: true });

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preferences = user?.preferences ?? DEFAULT_PREFERENCES;

  // Fill the form from the saved profile whenever editing starts.
  const resetForm = () => {
    if (!user) return;
    setForm({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      username: user.username ?? '',
      jobTitle: user.role === 'User' ? '' : user.role,
      company: user.company ?? '',
      experience: user.experience ?? '',
      interests: (user.interests ?? []).join(', '),
      bio: user.bio ?? '',
    });
  };

  useEffect(() => {
    if (!isEditing) resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isEditing]);

  if (!user) return null; // ProtectedRoute guarantees a user; this keeps TypeScript happy.

  const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const field = (key: keyof typeof emptyForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(prev => ({ ...prev, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.firstName.trim()) {
      toast.error('First name is required.');
      return;
    }
    if (form.username && !/^[a-zA-Z0-9_.-]{3,30}$/.test(form.username.trim())) {
      toast.error('Usernames must be 3-30 characters: letters, numbers, dots, dashes or underscores.');
      return;
    }
    setIsSaving(true);
    try {
      await updateProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        username: form.username,
        jobTitle: form.jobTitle,
        company: form.company,
        experience: form.experience,
        interests: parseList(form.interests),
        bio: form.bio,
      });
      setIsEditing(false);
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Images must be 2 MB or smaller.');
      return;
    }
    setIsUploading(true);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'png';
      const path = `${user.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      await updateProfile({ avatar: data.publicUrl });
      toast.success('Profile photo updated.');
    } catch (err) {
      console.error('Avatar upload failed:', err);
      toast.error('Could not upload your photo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const savePreference = async (key: ToggleKey, value: boolean) => {
    if (key === 'pushNotifications' && value) {
      if (!('Notification' in window)) {
        toast.error('This browser does not support notifications.');
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('Notifications are blocked. Allow them in your browser settings to turn this on.');
        return;
      }
    }
    try {
      await updateProfile({ preferences: { ...preferences, [key]: value } });
      toast.success('Preferences saved.');
    } catch {
      toast.error('Could not save your preferences. Please try again.');
    }
  };

  const subtitle = [user.role !== 'User' ? user.role : null, user.company].filter(Boolean).join(' at ');

  return (
    <div className="min-h-screen">
      <Navigation />

      <div className="pt-20">
        <div className="container mx-auto px-6 py-8">
          {/* Profile Header */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-8">
            <Card className="glass-card relative overflow-hidden rounded-2xl">
              <div className="h-24 bg-gradient-primary opacity-70 sm:h-28" aria-hidden />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-grid opacity-40" aria-hidden />
              <SkillGlobe size={78} showTags={false} className="pointer-events-none absolute right-10 top-3 hidden sm:block" />
              <CardContent className="relative p-6 sm:p-8">
                <div className="flex flex-col lg:flex-row items-start lg:items-center space-y-6 lg:space-y-0 lg:space-x-8">
                  {/* Avatar Section */}
                  <div className="-mt-20 flex flex-col items-center space-y-4 self-center sm:-mt-24 lg:self-start">
                    <div className="relative">
                      <Avatar className="w-28 h-28 sm:w-32 sm:h-32 border-4 border-card shadow-glow">
                        <AvatarImage src={user.avatar} alt={user.name} />
                        <AvatarFallback className="bg-card bg-gradient-to-br from-primary/20 to-card text-primary font-bold text-3xl">{initials}</AvatarFallback>
                      </Avatar>
                      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleAvatarChange} />
                      <Button
                        size="sm"
                        className="absolute -bottom-2 -right-2 rounded-full w-10 h-10 p-0"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        aria-label="Change profile photo"
                      >
                        {isUploading ? <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> : <Camera className="w-4 h-4" />}
                      </Button>
                    </div>
                    <div className="text-center">
                      <h1 className="text-2xl font-poppins font-bold text-foreground">{user.name}</h1>
                      {user.username && <p className="text-sm text-muted-foreground">@{user.username}</p>}
                      {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
                    </div>
                  </div>

                  {/* Quick Info */}
                  <div className="flex-1 space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="flex items-center space-x-3">
                        <Mail className="w-4 h-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-all text-sm">{user.email}</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Briefcase className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm">{user.role !== 'User' ? user.role : 'No job title yet'}</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Building className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm">{user.company || 'No company yet'}</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm">{user.experience ? `${experienceLabel(user.experience)} experience` : 'Experience not set'}</span>
                      </div>
                    </div>

                    {user.interests && user.interests.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {user.interests.map(interest => (
                          <Badge key={interest} variant="outline" className="text-xs">{interest}</Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsEditing(!isEditing);
                        setActiveTab('profile');
                      }}
                      className="bg-card/60"
                      disabled={isSaving}
                    >
                      {isEditing ? <X className="w-4 h-4 mr-2" /> : <Edit className="w-4 h-4 mr-2" />}
                      {isEditing ? 'Cancel' : 'Edit Profile'}
                    </Button>
                    {isEditing && (
                      <Button className="btn-primary" onClick={handleSave} disabled={isSaving}>
                        <Save className="w-4 h-4 mr-2" />
                        {isSaving ? 'Saving...' : 'Save Changes'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Profile Tabs */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList className="flex-wrap h-auto">
                <TabsTrigger value="profile" className="flex items-center space-x-2"><User className="w-4 h-4" /><span>Profile</span></TabsTrigger>
                <TabsTrigger value="settings" className="flex items-center space-x-2"><Settings className="w-4 h-4" /><span>Settings</span></TabsTrigger>
                <TabsTrigger value="notifications" className="flex items-center space-x-2"><Bell className="w-4 h-4" /><span>Notifications</span></TabsTrigger>
                <TabsTrigger value="security" className="flex items-center space-x-2"><Shield className="w-4 h-4" /><span>Security</span></TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Personal Information */}
                  <Card className="glass-card rounded-2xl">
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2"><User className="w-5 h-5" /><span>Personal Information</span></CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="firstName">First Name</Label>
                          <Input id="firstName" value={form.firstName} onChange={field('firstName')} disabled={!isEditing} maxLength={100} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="lastName">Last Name</Label>
                          <Input id="lastName" value={form.lastName} onChange={field('lastName')} disabled={!isEditing} maxLength={100} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="username">Username</Label>
                        <Input id="username" value={form.username} onChange={field('username')} disabled={!isEditing} maxLength={30} placeholder="e.g. jane_doe" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" type="email" value={user.email} disabled />
                        <p className="text-xs text-muted-foreground">
                          To change your email, go to the{' '}
                          <button type="button" className="text-primary hover:underline" onClick={() => setActiveTab('security')}>Security tab</button>.
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Professional Information */}
                  <Card className="glass-card rounded-2xl">
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2"><Building className="w-5 h-5" /><span>Professional Information</span></CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="jobTitle">Job Title</Label>
                        <Input id="jobTitle" value={form.jobTitle} onChange={field('jobTitle')} disabled={!isEditing} maxLength={100} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="company">Company</Label>
                        <Input id="company" value={form.company} onChange={field('company')} disabled={!isEditing} maxLength={200} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="experience">Years of Experience</Label>
                        <Select value={form.experience} onValueChange={(value) => setForm(prev => ({ ...prev, experience: value }))} disabled={!isEditing}>
                          <SelectTrigger id="experience"><SelectValue placeholder="Select experience level" /></SelectTrigger>
                          <SelectContent>
                            {EXPERIENCE_OPTIONS.map(option => (
                              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="interests">Skills &amp; Interests</Label>
                        <Input id="interests" value={form.interests} onChange={field('interests')} disabled={!isEditing} placeholder="React, TypeScript, Data Science" />
                        <p className="text-xs text-muted-foreground">Separate items with commas.</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Bio */}
                <Card className="glass-card rounded-2xl">
                  <CardHeader><CardTitle>About</CardTitle></CardHeader>
                  <CardContent>
                    <Label htmlFor="bio" className="sr-only">About you</Label>
                    <Textarea id="bio" value={form.bio} onChange={field('bio')} rows={4} disabled={!isEditing} maxLength={1000} placeholder="Tell us about yourself..." />
                    {isEditing && <p className="text-xs text-muted-foreground mt-1">{form.bio.length}/1000</p>}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="settings" className="space-y-6">
                <Card className="glass-card rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2"><Settings className="w-5 h-5" /><span>Account Settings</span></CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label htmlFor="pref-email" className="font-semibold text-foreground">Email Notifications</Label>
                        <p className="text-sm text-muted-foreground">Receive email updates about your account</p>
                      </div>
                      <Switch id="pref-email" checked={preferences.emailNotifications} onCheckedChange={(v) => savePreference('emailNotifications', v)} />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label htmlFor="pref-push" className="font-semibold text-foreground">Push Notifications</Label>
                        <p className="text-sm text-muted-foreground">Receive notifications in this browser</p>
                      </div>
                      <Switch id="pref-push" checked={preferences.pushNotifications} onCheckedChange={(v) => savePreference('pushNotifications', v)} />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="notifications" className="space-y-6">
                <Card className="glass-card rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2"><Bell className="w-5 h-5" /><span>Notification Preferences</span></CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {NOTIFICATION_TOPICS.map(topic => (
                      <div key={topic.key} className="flex items-center justify-between gap-4">
                        <div>
                          <Label htmlFor={`pref-${topic.key}`} className="font-semibold text-foreground">{topic.title}</Label>
                          <p className="text-sm text-muted-foreground">{topic.description}</p>
                        </div>
                        <Switch id={`pref-${topic.key}`} checked={preferences[topic.key]} onCheckedChange={(v) => savePreference(topic.key, v)} />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="security" className="space-y-6">
                <Card className="glass-card rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2"><Shield className="w-5 h-5" /><span>Security Settings</span></CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-8 max-w-xl">
                    <PasswordCard />
                    <div className="pt-6 border-t border-glass-border/20"><EmailCard /></div>
                    <div className="pt-6 border-t border-glass-border/20"><TwoFactorCard /></div>
                  </CardContent>
                </Card>
                <Card className="glass-card rounded-2xl border-destructive/30">
                  <CardContent className="max-w-xl p-6">
                    <DeleteAccountCard />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Profile;

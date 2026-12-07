import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Mic, MicOff, Camera, CameraOff, Share, MessageSquare, Settings, Video, Send } from 'lucide-react';

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  at: Date;
  mine?: boolean;
}

const stopStream = (stream: MediaStream | null) => stream?.getTracks().forEach(track => track.stop());

const mediaErrorMessage = (err: unknown, device: string) => {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return `Access to your ${device} was blocked. Allow it in your browser settings.`;
  if (name === 'NotFoundError') return `No ${device} was found.`;
  return `Could not start your ${device}.`;
};

interface SessionMediaProps {
  // The session chat is stored in Supabase by the parent and arrives live.
  messages: ChatMessage[];
  onSend: (text: string) => Promise<boolean>;
  chatDisabledReason?: string | null;
}

// Local camera, microphone, screen sharing and chat for a live session.
// Streams to other participants need a media server, which isn't connected,
// so the video area is a preview that only the current user sees.
export const SessionMedia = ({ messages, onSend, chatDisabledReason }: SessionMediaProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [microphone, setMicrophone] = useState<MediaStream | null>(null);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [draft, setDraft] = useState('');

  // Keep the latest streams in a ref so they can be stopped on unmount.
  const streams = useRef<MediaStream[]>([]);
  useEffect(() => {
    streams.current = [camera, microphone, screen].filter((s): s is MediaStream => !!s);
  }, [camera, microphone, screen]);
  useEffect(() => () => streams.current.forEach(s => stopStream(s)), []);

  // Show the shared screen if there is one, otherwise the camera.
  const visible = screen ?? camera;
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = visible;
  }, [visible]);

  const canUseMedia = typeof navigator !== 'undefined' && !!navigator.mediaDevices;

  const toggleCamera = async () => {
    if (camera) {
      stopStream(camera);
      setCamera(null);
      return;
    }
    try {
      setCamera(await navigator.mediaDevices.getUserMedia({ video: true }));
    } catch (err) {
      toast.error(mediaErrorMessage(err, 'camera'));
    }
  };

  const toggleMicrophone = async () => {
    if (microphone) {
      stopStream(microphone);
      setMicrophone(null);
      return;
    }
    try {
      setMicrophone(await navigator.mediaDevices.getUserMedia({ audio: true }));
    } catch (err) {
      toast.error(mediaErrorMessage(err, 'microphone'));
    }
  };

  const toggleScreen = async () => {
    if (screen) {
      stopStream(screen);
      setScreen(null);
      return;
    }
    if (!navigator.mediaDevices.getDisplayMedia) {
      toast.error('Screen sharing is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      // The browser's own "Stop sharing" button ends the track.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => setScreen(null));
      setScreen(stream);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') return; // user cancelled the picker
      toast.error(mediaErrorMessage(err, 'screen share'));
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    setIsSending(true);
    try {
      if (await onSend(text)) setDraft('');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <Card className="glass-card">
        <CardContent className="p-6 space-y-2">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center overflow-hidden relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-contain ${visible ? '' : 'hidden'}`}
              aria-label={screen ? 'Your shared screen' : 'Your camera'}
            />
            {!visible && (
              <div className="text-center px-4">
                <Video className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">Turn on your camera or share your screen to preview it here.</p>
              </div>
            )}
            {visible && (
              <span className="absolute top-2 left-2 text-xs bg-black/60 text-white rounded px-2 py-1">
                {screen ? 'Sharing your screen' : 'Camera'} · preview, only you can see this
              </span>
            )}
          </div>
          {!canUseMedia && (
            <p className="text-sm text-muted-foreground">This browser doesn't allow camera or microphone access on this page.</p>
          )}
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Settings className="w-5 h-5" />
            <span>Session Controls</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            <Button variant={microphone ? 'default' : 'outline'} size="sm" onClick={toggleMicrophone} disabled={!canUseMedia} aria-pressed={!!microphone}>
              {microphone ? <Mic className="w-4 h-4 mr-2" /> : <MicOff className="w-4 h-4 mr-2" />}
              {microphone ? 'Mute' : 'Unmute'}
            </Button>
            <Button variant={camera ? 'default' : 'outline'} size="sm" onClick={toggleCamera} disabled={!canUseMedia} aria-pressed={!!camera}>
              {camera ? <Camera className="w-4 h-4 mr-2" /> : <CameraOff className="w-4 h-4 mr-2" />}
              {camera ? 'Stop Video' : 'Start Video'}
            </Button>
            <Button variant={screen ? 'default' : 'outline'} size="sm" onClick={toggleScreen} disabled={!canUseMedia} aria-pressed={!!screen}>
              <Share className="w-4 h-4 mr-2" />
              {screen ? 'Stop Sharing' : 'Share Screen'}
            </Button>
            <Button variant={isChatOpen ? 'default' : 'outline'} size="sm" onClick={() => setIsChatOpen(open => !open)} aria-pressed={isChatOpen}>
              <MessageSquare className="w-4 h-4 mr-2" />
              Chat{messages.length > 0 ? ` (${messages.length})` : ''}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isChatOpen && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <MessageSquare className="w-5 h-5" />
              <span>Session Chat</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="max-h-60 overflow-y-auto space-y-2" aria-live="polite">
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
              ) : (
                messages.map(message => (
                  <div key={message.id} className="text-sm">
                    <span className="font-semibold">{message.mine ? 'You' : message.author}</span>{' '}
                    <span className="text-xs text-muted-foreground">{message.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <p className="break-words">{message.text}</p>
                  </div>
                ))
              )}
            </div>
            {chatDisabledReason ? (
              <p className="text-sm text-muted-foreground">{chatDisabledReason}</p>
            ) : (
              <form onSubmit={sendMessage} className="flex gap-2">
                <Input
                  placeholder="Type a message..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1000}
                  aria-label="Chat message"
                />
                <Button type="submit" size="sm" disabled={!draft.trim() || isSending} aria-label="Send message">
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
};

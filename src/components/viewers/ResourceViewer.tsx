import { useStore } from '@/context/store';
import LessonViewer from './LessonViewer';
import SlidesViewer from './SlidesViewer';
import VideoViewer from './VideoViewer';
import QuizViewer from './QuizViewer';
import GameViewer from './GameViewer';

export default function ResourceViewer() {
  const { active, open } = useStore();
  if (!active) return null;
  const close = () => open(null);
  const props = { r: active, onClose: close };
  switch (active.type) {
    case 'lesson': return <LessonViewer key={active.id} {...props} />;
    case 'slides': return <SlidesViewer key={active.id} {...props} />;
    case 'video': return <VideoViewer key={active.id} {...props} />;
    case 'quiz': return <QuizViewer key={active.id} {...props} />;
    case 'game': return <GameViewer key={active.id} {...props} />;
  }
}

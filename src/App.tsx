import { useState, useCallback } from 'react';
import CameraView from './components/Camera/CameraView';
import Darkroom   from './components/ritual/Darkroom';
import ResultView from './components/result/ResultView';
import OnboardingOverlay from './components/Onboarding/OnboardingOverlay';
import { analyzePet } from './lib/zhipu';
import type { PetAnalysisResult } from './lib/zhipu';

type AppState = 'CAMERA' | 'ANALYZING' | 'RESULT';

// Checked once at module init — synchronous localStorage read, no flash
const hasOnboarded = localStorage.getItem('petmind_onboarded') === 'true';

export default function App() {
  const [appState,  setAppState ] = useState<AppState>('CAMERA');
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [petData,   setPetData  ] = useState<PetAnalysisResult | null>(null);

  // Camera is locked until onboarding completes (or already onboarded on reload)
  const [cameraActive, setCameraActive] = useState<boolean>(hasOnboarded);

  const handleCapture = useCallback((imageSrc: string) => {
    console.log('[App] 截帧完成');
    setPhotoData(imageSrc);
    setPetData(null);
    setAppState('ANALYZING');

    analyzePet(imageSrc)
      .then(result => {
        console.log('[App] AI 分析完成：', result.subject_tag, '→', result.monologue);
        setPetData(result);
      })
      .catch(() => {
        setPetData({ subject_tag: '宠物失语', monologue: '这种破图连 AI 都看不明白，重拍！' });
      });
  }, []);

  const handleAnalysisComplete = useCallback(() => {
    console.log('[App] 扫描仪式结束 → RESULT');
    setAppState('RESULT');
  }, []);

  const handleReset = useCallback(() => {
    setPhotoData(null);
    setPetData(null);
    setAppState('CAMERA');
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0A0A1A' }}>

      {/* Main app screens — only mount AFTER onboarding to prevent premature camera permission */}
      {cameraActive && appState === 'CAMERA' && (
        <CameraView onCapture={handleCapture} />
      )}

      {cameraActive && appState === 'ANALYZING' && photoData && (
        <Darkroom
          imageSrc={photoData}
          onAnalysisComplete={handleAnalysisComplete}
        />
      )}

      {cameraActive && appState === 'RESULT' && photoData && (
        <ResultView
          imageSrc={photoData}
          monologue={petData?.monologue ?? null}
          subject_tag={petData?.subject_tag ?? null}
          onRetake={handleReset}
        />
      )}

      {/* Onboarding overlay — first visit only; persists as transparent logo after completion */}
      {!hasOnboarded && (
        <OnboardingOverlay onComplete={() => setCameraActive(true)} />
      )}

    </div>
  );
}
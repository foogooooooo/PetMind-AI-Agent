/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_COZE_API_KEY: string
  readonly VITE_ZHIPU_API_KEY: string
  readonly VITE_VISION_API_KEY: string
  readonly VITE_VISION_API_BASE_URL: string
  readonly VITE_VISION_MODEL: string
  readonly VITE_LLM_API_KEY: string
  readonly VITE_LLM_MODEL: string
  readonly VITE_VISION_TIMEOUT_MS: string
  readonly VITE_LLM_TIMEOUT_MS: string
  readonly VITE_MONOLOGUE_CANDIDATES: string
  readonly VITE_CONFIDENCE_THRESHOLD: string
  readonly VITE_SNAPSHOT_COOLDOWN_MS: string
  readonly VITE_MAX_IMAGE_LONG_EDGE_PX: string
  readonly VITE_MAX_IMAGE_SIZE_KB: string
  readonly VITE_LOCAL_CONFIDENCE_THRESHOLD: string
  readonly VITE_LOCAL_INFERENCE_INTERVAL_MS: string
  readonly VITE_MIN_PET_AREA_RATIO: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}